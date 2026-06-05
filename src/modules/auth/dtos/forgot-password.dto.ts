import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty } from 'class-validator';

/**
 * Payload for the forgot-password endpoint.
 * Only the email is required; the backend sends a 6-digit OTP to that address.
 */
export class ForgotPasswordDto {
  @ApiProperty({ example: 'user@example.com', description: 'Email address linked to the account' })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  email: string;
}
