import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from '../../user/services/auth.service';
import { SignupDto } from '../dtos/signup.dto';
import { SigninDto } from '../dtos/signin.dto';
import { Verify2faDto } from '../dtos/verify-2fa.dto';
import { Signin2faDto } from '../dtos/signin-2fa.dto';
import { VerifyEmailDto } from '../dtos/verify-email.dto';
import { ResendVerificationDto } from '../dtos/resend-verification.dto';
import { ForgotPasswordDto } from '../dtos/forgot-password.dto';
import { ResetPasswordDto } from '../dtos/reset-password.dto';
import { ChangePasswordConfirmDto } from '../dtos/change-password-confirm.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

/**
 * AuthController maps HTTP routes to AuthService methods.
 *
 * Public routes (no JWT):
 *   POST /api/auth/signup
 *   POST /api/auth/signin
 *   POST /api/auth/verify-email
 *   POST /api/auth/resend-verification
 *   POST /api/auth/forgot-password
 *   POST /api/auth/reset-password
 *   POST /api/auth/2fa/signin-verify   ← completes the 2FA login challenge
 *
 * Private routes (JWT required):
 *   POST /api/auth/2fa/generate        ← sends OTP to email for 2FA setup
 *   POST /api/auth/2fa/verify          ← verifies OTP and enables 2FA
 *   POST /api/auth/2fa/disable         ← disables 2FA (no OTP required)
 *   POST /api/auth/change-password/request
 *   POST /api/auth/change-password/confirm
 */
@ApiTags('Auth')
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ── Public endpoints ─────────────────────────────────────────────────────────

  @Post(route.auth.POSTsignup.path)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new account' })
  async signup(@Body() body: SignupDto) {
    return this.authService.signup(body);
  }

  /**
   * Sign in with email + password.
   *
   * If the account has 2FA enabled the response will be:
   *   { status: true, data: { requiresTwoFactor: true, tempToken: '...' } }
   *
   * The client should detect requiresTwoFactor and prompt the user to enter
   * the OTP that was sent to their email, then call POST /api/auth/2fa/signin-verify.
   */
  @Post(route.auth.POSTsignin.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in — returns JWT or 2FA challenge' })
  async signin(@Body() body: SigninDto) {
    return this.authService.signin(body);
  }

  /**
   * Complete the 2FA signin challenge.
   * Body: { tempToken, otp }
   * On success returns the same payload as a normal signin (full JWT + profile).
   */
  @Post(route.auth.POST2faSigninVerify.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify 2FA OTP to complete signin (public)' })
  async signinVerify2fa(@Body() body: Signin2faDto) {
    return this.authService.signinVerify2fa(body);
  }

  @Post(route.auth.POSTverifyEmail.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email address using the OTP sent after registration' })
  async verifyEmail(@Body() body: VerifyEmailDto) {
    return this.authService.verifyEmail(body);
  }

  @Post(route.auth.POSTresendVerification.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend the email-verification OTP' })
  async resendVerification(@Body() body: ResendVerificationDto) {
    return this.authService.resendVerification(body.email);
  }

  @Post(route.auth.POSTforgotPassword.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a password-reset OTP via email' })
  async forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body);
  }

  @Post(route.auth.POSTresetPassword.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using the OTP received by email' })
  async resetPassword(@Body() body: ResetPasswordDto) {
    return this.authService.resetPassword(body);
  }

  // ── Authenticated endpoints (JWT required) ───────────────────────────────────

  /**
   * Initiates 2FA setup by sending a 6-digit OTP to the user's email.
   * The user must then call POST /api/auth/2fa/verify with the OTP to
   * confirm and enable 2FA on their account.
   */
  @Post(route.auth.POST2faGenerate.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Send 2FA setup OTP to email (requires auth)' })
  async generate2fa(@GetUser() user: any) {
    return this.authService.generate2fa(user.id);
  }

  /**
   * Verifies the 2FA setup OTP (TWO_FA_SETUP purpose) and enables 2FA.
   * Body: { code } — the 6-digit OTP received by email.
   */
  @Post(route.auth.POST2faVerify.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify 2FA setup OTP and enable 2FA (requires auth)' })
  async verify2fa(@GetUser() user: any, @Body() body: Verify2faDto) {
    return this.authService.verify2fa(user.id, body);
  }

  /**
   * Disables 2FA on the account.  No OTP confirmation is needed — the user
   * is already authenticated via JWT.
   */
  @Post(route.auth.POST2faDisable.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Disable 2FA on the account (requires auth)' })
  async disable2fa(@GetUser() user: any) {
    return this.authService.disable2fa(user.id);
  }

  /** Sends a change-password OTP to the authenticated user's email. */
  @Post(route.auth.POSTchangePasswordRequest.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Request a change-password OTP (requires auth)' })
  async changePasswordRequest(@GetUser() user: any) {
    return this.authService.changePasswordRequest(user.id);
  }

  /** Confirms the password change using the OTP and new password. */
  @Post(route.auth.POSTchangePasswordConfirm.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm password change with OTP (requires auth)' })
  async changePasswordConfirm(@GetUser() user: any, @Body() body: ChangePasswordConfirmDto) {
    return this.authService.changePasswordConfirm(user.id, body);
  }
}
