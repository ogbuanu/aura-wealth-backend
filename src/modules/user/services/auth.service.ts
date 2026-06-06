import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcrypt";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { authenticator } = require("otplib");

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
    private readonly configService: ConfigService,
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

  // ── Two-Factor Authentication ───────────────────────────────────────────────

  /**
   * Generates a TOTP secret for the user and returns the otpauthUrl.
   * The secret is saved immediately so verify2fa can reference it.
   * The client should render otpauthUrl as a QR code (e.g., via qrcode.react).
   */
  async generate2fa(userId: string): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user) {
        return errorResponse(null, "User not found");
      }

      const secret = authenticator.generateSecret();
      const otpauthUrl = authenticator.keyuri(user.email, "AuraWealth", secret);

      await this.userRepository.updateByField(
        { id: userId },
        { twoFactorSecret: secret },
      );

      return successResponse(
        { secret, otpauthUrl },
        "2FA secret generated. Render otpauthUrl as a QR code for the user to scan.",
      );
    } catch (error: any) {
      this.logger.error(`generate2fa error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || "2FA generation failed");
    }
  }

  /**
   * Verifies a 6-digit TOTP code against the stored secret and, on success,
   * marks the account as 2FA-enabled.
   */
  async verify2fa(userId: string, dto: Verify2faDto): Promise<IResponse<any>> {
    try {
      const user = await this.userRepository.fetchByField({ id: userId });
      if (!user || !user.twoFactorSecret) {
        return errorResponse(
          null,
          "No 2FA secret found. Call generate-2fa first.",
        );
      }

      const isValid = authenticator.verify({
        token: dto.code,
        secret: user.twoFactorSecret,
      });
      if (!isValid) {
        return errorResponse(null, "Invalid 2FA code. Please try again.");
      }

      await this.userRepository.updateByField(
        { id: userId },
        { is2FAEnabled: true },
      );

      this.auditLogService.log(userId, AuditAction.TWO_FA_ENABLED, 'Two-factor authentication enabled').catch(() => {});
      this.notificationService.create(userId, NotificationType.SECURITY, '2FA Enabled', 'Two-factor authentication has been enabled on your account.').catch(() => {});

      return successResponse(
        { is2FAEnabled: true },
        "2FA enabled successfully",
      );
    } catch (error: any) {
      this.logger.error(`verify2fa error: ${error.message}`, error.stack);
      return errorResponse(error, error.message || "2FA verification failed");
    }
  }
}
