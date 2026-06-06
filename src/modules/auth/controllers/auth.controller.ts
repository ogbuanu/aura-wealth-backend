import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from '../../user/services/auth.service';
import { SignupDto } from '../dtos/signup.dto';
import { SigninDto } from '../dtos/signin.dto';
import { Verify2faDto } from '../dtos/verify-2fa.dto';
import { VerifyEmailDto } from '../dtos/verify-email.dto';
import { ForgotPasswordDto } from '../dtos/forgot-password.dto';
import { ResetPasswordDto } from '../dtos/reset-password.dto';
import { ChangePasswordConfirmDto } from '../dtos/change-password-confirm.dto';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

/**
 * AuthController maps HTTP routes to AuthService methods.
 *
 * Public routes (no JWT required):
 *   POST /api/auth/signup
 *   POST /api/auth/signin
 *   POST /api/auth/forgot-password
 *   POST /api/auth/reset-password
 *
 * Private routes (JWT required — enforced by AuthMiddleware):
 *   POST /api/auth/2fa/generate
 *   POST /api/auth/2fa/verify
 *   POST /api/auth/change-password/request
 *   POST /api/auth/change-password/confirm
 */
@ApiTags('Auth')
@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ── Public endpoints ────────────────────────────────────────────────────────

  /**
   * Registers a new account.
   * Body: { email, password, referralCode? }
   * Returns a JWT so the client is immediately authenticated.
   * A 6-digit verification OTP is also queued to the supplied email.
   */
  @Post(route.auth.POSTsignup.path)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new account' })
  async signup(@Body() body: SignupDto) {
    return this.authService.signup(body);
  }

  /**
   * Authenticates with email + password and returns a JWT.
   * Body: { email, password }
   */
  @Post(route.auth.POSTsignin.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with email and password' })
  async signin(@Body() body: SigninDto) {
    return this.authService.signin(body);
  }

  /**
   * Sends a 6-digit OTP to the email if it is registered.
   * Always returns 200 regardless of whether the email exists
   * to prevent user-enumeration attacks.
   * Body: { email }
   */
  @Post(route.auth.POSTforgotPassword.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a password-reset OTP via email' })
  async forgotPassword(@Body() body: ForgotPasswordDto) {
    return this.authService.forgotPassword(body);
  }

  /**
   * Verifies the post-registration email OTP and marks the account verified.
   * Body: { email, otp }
   */
  @Post(route.auth.POSTverifyEmail.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email address using the OTP sent after registration' })
  async verifyEmail(@Body() body: VerifyEmailDto) {
    return this.authService.verifyEmail(body);
  }

  /**
   * Verifies the forgot-password OTP and sets a new password.
   * Body: { email, otp, newPassword }
   */
  @Post(route.auth.POSTresetPassword.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using the OTP received by email' })
  async resetPassword(@Body() body: ResetPasswordDto) {
    return this.authService.resetPassword(body);
  }

  // ── Authenticated endpoints (JWT required) ──────────────────────────────────

  /**
   * Generates a TOTP secret and returns the otpauthUrl for QR rendering.
   * Requires a valid JWT. The secret is saved immediately on the user record.
   */
  @Post(route.auth.POST2faGenerate.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Generate a TOTP secret and return the QR URI (requires auth)' })
  async generate2fa(@GetUser() user: any) {
    return this.authService.generate2fa(user.id);
  }

  /**
   * Verifies a 6-digit TOTP code and enables 2FA on the account.
   * Requires a valid JWT.
   * Body: { code }
   */
  @Post(route.auth.POST2faVerify.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify TOTP code and enable 2FA (requires auth)' })
  async verify2fa(@GetUser() user: any, @Body() body: Verify2faDto) {
    return this.authService.verify2fa(user.id, body);
  }

  /**
   * Sends a 6-digit OTP to the authenticated user's email to initiate a
   * password change. No request body required — email is derived from JWT.
   */
  @Post(route.auth.POSTchangePasswordRequest.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Request a change-password OTP (requires auth)' })
  async changePasswordRequest(@GetUser() user: any) {
    return this.authService.changePasswordRequest(user.id);
  }

  /**
   * Verifies the change-password OTP and sets the new password.
   * Requires a valid JWT.
   * Body: { otp, newPassword }
   */
  @Post(route.auth.POSTchangePasswordConfirm.path)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm password change with OTP (requires auth)' })
  async changePasswordConfirm(@GetUser() user: any, @Body() body: ChangePasswordConfirmDto) {
    return this.authService.changePasswordConfirm(user.id, body);
  }
}
