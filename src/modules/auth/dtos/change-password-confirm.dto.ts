import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length, MinLength } from 'class-validator';

/**
 * Payload for the change-password/confirm endpoint (authenticated).
 * The user provides the OTP sent to their email and the new password they want.
 * No current-password field is required because the OTP itself proves intent.
 */
export class ChangePasswordConfirmDto {
  @ApiProperty({ example: '719402', description: '6-digit OTP received via email' })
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
