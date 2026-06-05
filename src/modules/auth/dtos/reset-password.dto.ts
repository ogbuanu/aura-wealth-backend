import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, Length, MinLength } from 'class-validator';

/**
 * Payload for the reset-password endpoint (unauthenticated).
 * The user supplies the email they submitted to forgot-password,
 * the OTP received by email, and their desired new password.
 */
export class ResetPasswordDto {
  @ApiProperty({ example: 'user@example.com', description: 'The email address that requested a reset' })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @ApiProperty({ example: '482931', description: '6-digit OTP received via email' })
  @IsString()
  @IsNotEmpty({ message: 'OTP is required' })
  @Length(6, 6, { message: 'OTP must be exactly 6 digits' })
  otp: string;

  @ApiProperty({ example: 'NewStr0ng!Pass', description: 'New password — minimum 8 characters' })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' })
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  newPassword: string;
}
