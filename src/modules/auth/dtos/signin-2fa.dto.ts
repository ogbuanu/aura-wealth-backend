import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

/**
 * Body for POST /api/auth/2fa/signin-verify.
 *
 * After a 2FA-enabled user passes the password check, the backend issues a
 * short-lived tempToken and sends an OTP to their email.  The client then
 * submits this DTO to exchange the tempToken + OTP for a full session JWT.
 */
export class Signin2faDto {
  /** Short-lived JWT issued by the signin endpoint when 2FA is required. */
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Temp token is required' })
  tempToken: string;

  /** 6-digit OTP delivered to the user's registered email address. */
  @ApiProperty({ example: '482931' })
  @IsString()
  @IsNotEmpty({ message: 'OTP is required' })
  @Length(6, 6, { message: 'OTP must be exactly 6 digits' })
  otp: string;
}
