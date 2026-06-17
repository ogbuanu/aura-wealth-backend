import { Inject, Injectable, Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";

import {
  REPOSITORY_KEYS,
  UserStatus,
  OtpPurpose,
  AuditAction,
  NotificationType,
} from "../../../commons/constants";
import { IResponse } from "../../../commons/interfaces";
import { successResponse, errorResponse } from "../../../commons/utils/helper";
import { Utils } from "../../../commons/utils";
import { EmailService } from "../../notification/services/email.service";
import { UserNotificationService } from "../../notification/services/user-notification.service";
import { AuditLogService } from "../../activity/services/audit-log.service";
import { UserRepository } from "../repositories/user.repository";
import { ReferralProgressRepository } from "../../referral/repositories/referral-progress.repository";
import { SignupDto } from "../../auth/dtos/signup.dto";
import { SigninDto } from "../../auth/dtos/signin.dto";
import { Verify2faDto } from "../../auth/dtos/verify-2fa.dto";
import { Signin2faDto } from "../../auth/dtos/signin-2fa.dto";
import { ForgotPasswordDto } from "../../auth/dtos/forgot-password.dto";
import { ResetPasswordDto } from "../../auth/dtos/reset-password.dto";
import { VerifyEmailDto } from "../../auth/dtos/verify-email.dto";
import { ChangePasswordConfirmDto } from "../../auth/dtos/change-password-confirm.dto";

/** TTL for every OTP: 10 minutes in milliseconds. */
const OTP_TTL_MS = 10 * 60 * 1000;

/**
 * AuthService centralises all authentication and account-security logic.
 *
 * Flows handled:
 *  - signup        — registers the user, generates a username, sends a
 *                    verification OTP, and returns a JWT so the user is
 *                    immediately logged in without a separate step.
 *  - signin        — validates credentials and returns a JWT.
 *  - forgotPassword — sends a 6-digit OTP to the supplied email address.
 *  - resetPassword  — verifies the OTP and replaces the password hash.
 *  - changePasswordRequest — sends an OTP to the authenticated user's email.
 *  - changePasswordConfirm — verifies the OTP and replaces the password hash.
 *  - generate2fa   — creates a TOTP secret and returns the otpauthUrl for QR.
 *  - verify2fa     — validates a TOTP code and enables 2FA on the account.
 *
 * OTP design:
 *  A single set of OTP columns on the User record (otpCode / otpExpiry /
 *  otpPurpose) is reused across all flows. Only one OTP is live per user at
 *  a time. The purpose field prevents an OTP issued for one flow from being
 *  accepted by another.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly notificationService: UserNotificationService,
    private readonly auditLogService: AuditLogService,
    @Inject(REPOSITORY_KEYS.USER_REPOSITORY)
    private readonly userRepository: UserRepository,
    @Inject(REPOSITORY_KEYS.REFERRAL_PROGRESS_REPOSITORY)
    private readonly referralProgressRepository: ReferralProgressRepository,
  ) {}

  // ── Registration ────────────────────────────────────────────────────────────

  /**
   * Creates a new user account.
   *
   * Steps:
   *  1. Rejects duplicate emails.
   *  2. Resolves the optional referral code.
   *  3. Hashes the password with bcrypt (cost 12).
   *  4. Generates a unique username from the email local-part.
   *  5. Generates a unique referral code for the new user.
   *  6. Persists the user and bootstraps their referral-progress record.
   *  7. Issues a JWT so the client is immediately authenticated.
   *  8. Queues a welcome + email-verification OTP (fire-and-forget).
   */
  async signup(dto: SignupDto): Promise<IResponse<any>> {
    try {
      // 1. Duplicate email check
      const existing = await this.userRepository.fetchByField({
        email: dto.email,
      });
      if (existing) {
        return errorResponse(null, "Email already registered");
      }

      // 2. Resolve optional referral code
      let referredById: string | null = null;
      if (dto.referralCode) {
        const referrer = await this.userRepository.fetchByField({
          referralCode: dto.referralCode,
        });
        if (referrer) {
          referredById = referrer.id;
          await this.referralProgressRepository.incrementTotalInvited(
            referrer.id,
          );
        }
      }

      // 3. Hash password
      const passwordHash = await bcrypt.hash(dto.password, 12);

      // 4 & 5. Generate unique identifiers
      const username = Utils.generateUsername(dto.email);
      const referralCode = Utils.generateReferralCode();

      // 6. Generate registration OTP (stored on the user record)
      const otp = Utils.generateOtp();
      const otpExpiry = new Date(Date.now() + OTP_TTL_MS);

      // 7. Persist user
      const user = await this.userRepository.createUser({
        email: dto.email,
        firstName: dto.firstName,
        lastName: dto.lastName,
        passwordHash,
        username,
        referralCode,
        referredById,
        status: UserStatus.ACTIVE,
        otpCode: otp,
        otpExpiry,
        otpPurpose: OtpPurpose.EMAIL_VERIFICATION,
      });

      // Bootstrap referral-progress row (0 invited, 0 qualified)
      await this.referralProgressRepository.createReferralProgress({
        userId: user.id,
        totalInvited: 0,
        qualifiedInvested: 0,
        rewardClaimed: false,
      });

      // 8. Issue JWT — user is logged in immediately
      const token = this.jwtService.sign({ id: user.id, email: user.email });

      // 9. Queue welcome OTP email (non-blocking — do not await)
      this.emailService
        .queueRegistrationOtp(user.email, otp, user.firstName || user.username)
        .catch((err) =>
          this.logger.error(`Failed to queue registration OTP: ${err.message}`),
        );

      // Audit + in-app notification (fire-and-forget)
      this.auditLogService.log(user.id, AuditAction.SIGNUP, `New account registered: ${user.email}`).catch(() => {});
      this.notificationService.create(user.id, NotificationType.ACCOUNT, 'Welcome to AURA Wealth!', 'Your account has been created. Please verify your email to get started.').catch(() => {});

      return successResponse(
        {
          token,
          userId: user.id,
          email: user.email,
          username: user.username,
          firstName: user.firstName,
          lastName: user.lastName,
          referralCode: user.referralCode,
        },
        "Account created successfully. A verification code has been sent to your email.",
      );
    } catch (error: any) {
      this.logger.error(`signup error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || "Signup failed");
    }
  }

  // ── Sign-in ─────────────────────────────────────────────────────────────────

  /**
   * Authenticates a user with email + password and returns a JWT.
   *
   * Returns `is2FAEnabled` so the client can prompt for a TOTP code
   * before granting full dashboard access if 2FA is active.
   */
  async signin(dto: SigninDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ email: dto.email });
      if (!user) {
        // Deliberately vague to prevent user-enumeration attacks
        return errorResponse(null, "Invalid credentials");
      }

      if (user.status === UserStatus.FROZEN) {
        return errorResponse(
          null,
          "Account is frozen. Please contact support.",
        );
      }

      const passwordMatch = await bcrypt.compare(
        dto.password,
        user.passwordHash,
      );
      if (!passwordMatch) {
        return errorResponse(null, "Invalid credentials");
      }

      // ── 2FA challenge ───────────────────────────────────────────────────────
      // When the account has 2FA enabled we do NOT issue a full session JWT.
      // Instead we:
      //   1. Generate a short-lived OTP and store it with purpose TWO_FA_SIGNIN.
      //   2. Queue the OTP to the user's email.
      //   3. Return a short-lived tempToken (5-min expiry) that the client
      //      must include when calling POST /api/auth/2fa/signin-verify.
      // This prevents issuing a session before the second factor is proven.
      if (user.is2FAEnabled) {
        const otp       = Utils.generateOtp();
        const otpExpiry = new Date(Date.now() + OTP_TTL_MS);

        await this.userRepository.updateByField(
          { id: user.id },
          { otpCode: otp, otpExpiry, otpPurpose: OtpPurpose.TWO_FA_SIGNIN },
        );

        // Fire-and-forget — a failed email should not block the response
        this.emailService
          .queueChangePasswordOtp(user.email, otp, user.firstName || user.username)
          .catch((err) => this.logger.error(`Failed to queue 2FA signin OTP: ${err.message}`));

        // Short-lived token used only to correlate the OTP with this signin attempt
        const tempToken = this.jwtService.sign(
          { id: user.id, email: user.email, purpose: OtpPurpose.TWO_FA_SIGNIN },
          { expiresIn: '5m' },
        );

        return successResponse(
          { requiresTwoFactor: true, tempToken },
          'A verification code has been sent to your email address.',
        );
      }

      // ── Normal signin (no 2FA) ───────────────────────────────────────────────
      const token = this.jwtService.sign({ id: user.id, email: user.email });

      this.auditLogService.log(user.id, AuditAction.SIGNIN, `User signed in: ${user.email}`).catch(() => {});

      return successResponse(
        {
          token,
          userId: user.id,
          email: user.email,
          username: user.username,
          firstName: user.firstName,
          lastName: user.lastName,
          isEmailVerified: user.isEmailVerified,
          is2FAEnabled: user.is2FAEnabled,
        },
        "Signed in successfully",
      );
    } catch (error: any) {
      this.logger.error(`signin error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || "Signin failed");
    }
  }

  // ── Forgot password (unauthenticated OTP flow) ───────────────────────────────

  /**
   * Generates a forgot-password OTP and queues a delivery email.
   *
   * Always returns a success message regardless of whether the email exists
   * to prevent user-enumeration. The OTP is stored on the user record with a
   * 10-minute expiry and purpose=FORGOT_PASSWORD.
   */
  async forgotPassword(dto: ForgotPasswordDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ email: dto.email });

      if (!user) {
        // Deliberately vague
        return successResponse(
          null,
          "If that email is registered, a reset code has been sent.",
        );
      }

      const otp = Utils.generateOtp();
      const otpExpiry = new Date(Date.now() + OTP_TTL_MS);

      await this.userRepository.updateByField(
        { id: user.id },
        { otpCode: otp, otpExpiry, otpPurpose: OtpPurpose.FORGOT_PASSWORD },
      );

      this.emailService
        .queueForgotPasswordOtp(user.email, otp, user.firstName)
        .catch((err) =>
          this.logger.error(
            `Failed to queue forgot-password OTP: ${err.message}`,
          ),
        );

      return successResponse(
        null,
        "If that email is registered, a reset code has been sent.",
      );
    } catch (error: any) {
      this.logger.error(`forgotPassword error: ${error.message}`, error.stack);
      return errorResponse(
        error,
        error.message || "Forgot password request failed",
      );
    }
  }

  // ── Reset password (unauthenticated OTP verify) ──────────────────────────────

  /**
   * Verifies the forgot-password OTP and sets a new password.
   *
   * Validation sequence:
   *  1. Look up user by email.
   *  2. Check the stored OTP matches and the purpose is FORGOT_PASSWORD.
   *  3. Check the OTP has not expired.
   *  4. Hash and save the new password.
   *  5. Clear the OTP fields to prevent replay.
   */
  async resetPassword(dto: ResetPasswordDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ email: dto.email });

      if (
        !user ||
        user.otpCode !== dto.otp ||
        user.otpPurpose !== OtpPurpose.FORGOT_PASSWORD
      ) {
        return errorResponse(null, "Invalid or expired reset code");
      }

      if (!user.otpExpiry || new Date() > user.otpExpiry) {
        return errorResponse(
          null,
          "Reset code has expired. Please request a new one.",
        );
      }

      const passwordHash = await bcrypt.hash(dto.newPassword, 12);

      await this.userRepository.updateByField(
        { id: user.id },
        { passwordHash, otpCode: null, otpExpiry: null, otpPurpose: null },
      );

      this.auditLogService.log(user.id, AuditAction.PASSWORD_RESET, `Password reset via OTP: ${user.email}`).catch(() => {});
      this.notificationService.create(user.id, NotificationType.SECURITY, 'Password Reset', 'Your password has been reset successfully. If you did not do this, contact support immediately.').catch(() => {});

      return successResponse(
        null,
        "Password reset successfully. You can now sign in with your new password.",
      );
    } catch (error: any) {
      this.logger.error(`resetPassword error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || "Password reset failed");
    }
  }

  // ── Email verification (unauthenticated OTP verify) ─────────────────────────

  /**
   * Verifies the post-registration email OTP and marks the account as verified.
   *
   * Validation sequence:
   *  1. Look up user by email.
   *  2. Check the stored OTP matches and the purpose is EMAIL_VERIFICATION.
   *  3. Check the OTP has not expired.
   *  4. Set isEmailVerified = true and clear the OTP fields.
   */
  async verifyEmail(dto: VerifyEmailDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ email: dto.email });
      console.log({ user, dto });
      if (
        !user ||
        user.otpCode !== dto.otp ||
        user.otpPurpose !== OtpPurpose.EMAIL_VERIFICATION
      ) {
        return errorResponse(null, "Invalid or expired verification code");
      }

      if (!user.otpExpiry || new Date() > user.otpExpiry) {
        return errorResponse(
          null,
          "Verification code has expired. Please request a new one.",
        );
      }

      await this.userRepository.updateByField(
        { id: user.id },
        {
          isEmailVerified: true,
          otpCode: null,
          otpExpiry: null,
          otpPurpose: null,
        },
      );

      this.auditLogService.log(user.id, AuditAction.EMAIL_VERIFIED, `Email verified: ${user.email}`).catch(() => {});
      this.notificationService.create(user.id, NotificationType.ACCOUNT, 'Email Verified', 'Your email address has been verified. Your account is fully active.').catch(() => {});

      return successResponse(
        null,
        "Email verified successfully. You can now access your account.",
      );
    } catch (error: any) {
      this.logger.error(`verifyEmail error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || "Email verification failed");
    }
  }

  // ── Resend email verification OTP (unauthenticated) ─────────────────────────

  /**
   * Generates a fresh email-verification OTP and queues a delivery email.
   *
   * Always returns 200 regardless of whether the email exists to prevent
   * user-enumeration. Overwrites any existing OTP with a new one and resets
   * the 10-minute TTL.
   *
   * Guards: only resends if the account is not already verified — silently
   * succeeds (no error exposed to caller) if isEmailVerified is already true.
   */
  async resendVerification(email: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ email });

      if (!user || user.isEmailVerified) {
        // Deliberately vague — don't reveal account existence or state
        return successResponse(null, 'If that email is registered and unverified, a new code has been sent.');
      }

      const otp = Utils.generateOtp();
      const otpExpiry = new Date(Date.now() + OTP_TTL_MS);

      await this.userRepository.updateByField(
        { id: user.id },
        { otpCode: otp, otpExpiry, otpPurpose: OtpPurpose.EMAIL_VERIFICATION },
      );

      this.emailService
        .queueRegistrationOtp(user.email, otp, user.firstName || user.username)
        .catch((err) => this.logger.error(`Failed to queue resend OTP: ${err.message}`));

      return successResponse(null, 'If that email is registered and unverified, a new code has been sent.');
    } catch (error: any) {
      this.logger.error(`resendVerification error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || 'Failed to resend verification code');
    }
  }

  // ── Change password — step 1: request OTP (authenticated) ───────────────────

  /**
   * Sends a change-password OTP to the authenticated user's email.
   * The userId comes from the decoded JWT via the @GetUser decorator.
   */
  async changePasswordRequest(userId: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user) {
        return errorResponse(null, "User not found");
      }

      const otp = Utils.generateOtp();
      const otpExpiry = new Date(Date.now() + OTP_TTL_MS);

      await this.userRepository.updateByField(
        { id: userId },
        { otpCode: otp, otpExpiry, otpPurpose: OtpPurpose.CHANGE_PASSWORD },
      );

      this.emailService
        .queueChangePasswordOtp(user.email, otp, user.firstName)
        .catch((err) =>
          this.logger.error(
            `Failed to queue change-password OTP: ${err.message}`,
          ),
        );

      return successResponse(
        null,
        "A verification code has been sent to your email address.",
      );
    } catch (error: any) {
      this.logger.error(
        `changePasswordRequest error: ${error.message}`,
        error.stack,
      );
      return errorResponse(
        error,
        error.message || "Could not initiate password change",
      );
    }
  }

  // ── Change password — step 2: confirm OTP + new password (authenticated) ─────

  /**
   * Verifies the change-password OTP and updates the password.
   *
   * Validation sequence mirrors resetPassword but checks for
   * OtpPurpose.CHANGE_PASSWORD to prevent cross-flow OTP replay.
   */
  async changePasswordConfirm(
    userId: string,
    dto: ChangePasswordConfirmDto,
  ): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });

      if (
        !user ||
        user.otpCode !== dto.otp ||
        user.otpPurpose !== OtpPurpose.CHANGE_PASSWORD
      ) {
        return errorResponse(null, "Invalid or expired verification code");
      }

      if (!user.otpExpiry || new Date() > user.otpExpiry) {
        return errorResponse(
          null,
          "Verification code has expired. Please request a new one.",
        );
      }

      const passwordHash = await bcrypt.hash(dto.newPassword, 12);

      await this.userRepository.updateByField(
        { id: userId },
        { passwordHash, otpCode: null, otpExpiry: null, otpPurpose: null },
      );

      this.auditLogService.log(userId, AuditAction.PASSWORD_CHANGED, 'Password changed by authenticated user').catch(() => {});
      this.notificationService.create(userId, NotificationType.SECURITY, 'Password Changed', 'Your account password has been changed. If you did not do this, contact support immediately.').catch(() => {});

      return successResponse(null, "Password changed successfully.");
    } catch (error: any) {
      this.logger.error(
        `changePasswordConfirm error: ${error.message}`,
        error.stack,
      );
      return errorResponse(error, error.message || "Password change failed");
    }
  }

  // ── Two-Factor Authentication (email OTP) ──────────────────────────────────
  //
  // All 2FA flows use the same OTP columns on the User record that are shared
  // across verify-email, forgot-password, and change-password.  The purpose
  // field disambiguates each flow so an OTP from one flow cannot be replayed
  // against another.
  //
  //  Setup flow (authenticated):
  //    1. POST /api/auth/2fa/generate  → sends OTP to email (TWO_FA_SETUP)
  //    2. POST /api/auth/2fa/verify    → verifies OTP, sets is2FAEnabled = true
  //
  //  Disable flow (authenticated):
  //    POST /api/auth/2fa/disable → immediately sets is2FAEnabled = false
  //
  //  Signin flow when 2FA is enabled (public):
  //    signin returns { requiresTwoFactor: true, tempToken }
  //    POST /api/auth/2fa/signin-verify → verifies OTP, returns full JWT

  /**
   * Sends a 6-digit OTP to the user's email to initiate 2FA setup.
   * Requires a valid JWT (user must be authenticated).
   *
   * The OTP is stored with purpose TWO_FA_SETUP to prevent it being
   * accepted by other OTP flows (e.g., forgot-password).
   */
  async generate2fa(userId: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user) return errorResponse(null, 'User not found');

      if (user.is2FAEnabled) {
        return errorResponse(null, '2FA is already enabled on this account.');
      }

      const otp       = Utils.generateOtp();
      const otpExpiry = new Date(Date.now() + OTP_TTL_MS);

      await this.userRepository.updateByField(
        { id: userId },
        { otpCode: otp, otpExpiry, otpPurpose: OtpPurpose.TWO_FA_SETUP },
      );

      // Reuse the change-password email template — same "here is your code" pattern
      this.emailService
        .queueChangePasswordOtp(user.email, otp, user.firstName || user.username)
        .catch((err) => this.logger.error(`Failed to queue 2FA setup OTP: ${err.message}`));

      return successResponse(
        null,
        'A 6-digit verification code has been sent to your email address.',
      );
    } catch (error: any) {
      this.logger.error(`generate2fa error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || '2FA setup initiation failed');
    }
  }

  /**
   * Verifies the TWO_FA_SETUP OTP and enables 2FA on the account.
   * Requires a valid JWT.
   *
   * @param dto.code  The 6-digit OTP the user received by email.
   */
  async verify2fa(userId: string, dto: Verify2faDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });

      // Validate: user exists, OTP matches, and purpose is correct
      if (
        !user ||
        user.otpCode     !== dto.code ||
        user.otpPurpose  !== OtpPurpose.TWO_FA_SETUP
      ) {
        return errorResponse(null, 'Invalid or expired verification code.');
      }

      if (!user.otpExpiry || new Date() > user.otpExpiry) {
        return errorResponse(null, 'Verification code has expired. Please request a new one.');
      }

      // Enable 2FA and clear the OTP so it cannot be replayed
      await this.userRepository.updateByField(
        { id: userId },
        { is2FAEnabled: true, otpCode: null, otpExpiry: null, otpPurpose: null },
      );

      this.auditLogService
        .log(userId, AuditAction.TWO_FA_ENABLED, 'Two-factor authentication enabled')
        .catch(() => {});
      this.notificationService
        .create(userId, NotificationType.SECURITY, '2FA Enabled', 'Two-factor authentication has been enabled on your account.')
        .catch(() => {});

      return successResponse({ is2FAEnabled: true }, '2FA enabled successfully.');
    } catch (error: any) {
      this.logger.error(`verify2fa error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || '2FA verification failed');
    }
  }

  /**
   * Disables 2FA on the authenticated user's account.
   * No OTP confirmation is required — the user is already authenticated via JWT.
   */
  async disable2fa(userId: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user) return errorResponse(null, 'User not found');

      if (!user.is2FAEnabled) {
        return errorResponse(null, '2FA is not currently enabled on this account.');
      }

      await this.userRepository.updateByField({ id: userId }, { is2FAEnabled: false });

      this.auditLogService
        .log(userId, AuditAction.TWO_FA_ENABLED, 'Two-factor authentication disabled')
        .catch(() => {});
      this.notificationService
        .create(userId, NotificationType.SECURITY, '2FA Disabled', 'Two-factor authentication has been disabled on your account.')
        .catch(() => {});

      return successResponse({ is2FAEnabled: false }, '2FA disabled successfully.');
    } catch (error: any) {
      this.logger.error(`disable2fa error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || '2FA disable failed');
    }
  }

  /**
   * Completes the 2FA signin challenge.
   *
   * The user calls this after /api/auth/signin returns { requiresTwoFactor: true }.
   * On success, returns the same payload as a normal signin so the frontend
   * can establish a session without a second password round-trip.
   *
   * Security notes:
   *  - tempToken is a short-lived (5 min) JWT signed with the standard secret.
   *  - OTP purpose must be TWO_FA_SIGNIN — prevents using a setup OTP to log in.
   *  - OTP is cleared after use to prevent replay.
   *
   * @param dto.tempToken  The short-lived challenge token from /api/auth/signin.
   * @param dto.otp        The 6-digit code the user received by email.
   */
  async signinVerify2fa(dto: Signin2faDto): Promise<IResponse<any>> {
    try {
      // Decode and validate the temp token
      let payload: { id: string; purpose: string };
      try {
        payload = this.jwtService.verify(dto.tempToken);
      } catch {
        return errorResponse(null, 'Session expired. Please sign in again.');
      }

      if (payload.purpose !== OtpPurpose.TWO_FA_SIGNIN) {
        return errorResponse(null, 'Invalid challenge token.');
      }

      const user = await this.userRepository.fetchByField({ id: payload.id });

      // Validate OTP
      if (
        !user ||
        user.otpCode    !== dto.otp ||
        user.otpPurpose !== OtpPurpose.TWO_FA_SIGNIN
      ) {
        return errorResponse(null, 'Invalid or expired verification code.');
      }

      if (!user.otpExpiry || new Date() > user.otpExpiry) {
        return errorResponse(null, 'Verification code has expired. Please sign in again.');
      }

      // Clear the OTP — it has been used and must not be replayable
      await this.userRepository.updateByField(
        { id: user.id },
        { otpCode: null, otpExpiry: null, otpPurpose: null },
      );

      // Issue the full session JWT
      const token = this.jwtService.sign({ id: user.id, email: user.email });

      this.auditLogService
        .log(user.id, AuditAction.SIGNIN, `2FA signin completed: ${user.email}`)
        .catch(() => {});

      return successResponse(
        {
          token,
          userId:          user.id,
          email:           user.email,
          username:        user.username,
          firstName:       user.firstName,
          lastName:        user.lastName,
          isEmailVerified: user.isEmailVerified,
          is2FAEnabled:    user.is2FAEnabled,
        },
        'Signed in successfully.',
      );
    } catch (error: any) {
      this.logger.error(`signinVerify2fa error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || '2FA signin verification failed');
    }
  }
}
