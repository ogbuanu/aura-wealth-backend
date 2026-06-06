import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, Length } from 'class-validator';

/**
 * Payload for the verify-email endpoint.
 * The user supplies the email they registered with and the 6-digit OTP
 * that was sent to that address immediately after signup.
 */
export class VerifyEmailDto {
  @ApiProperty({ example: 'user@example.com', description: 'The email address used during registration' })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;

  @ApiProperty({ example: '482931', description: '6-digit OTP received via email after registration' })
  @IsString()
  @IsNotEmpty({ message: 'OTP is required' })
  @Length(6, 6, { message: 'OTP must be exactly 6 digits' })
  otp: string;
}
