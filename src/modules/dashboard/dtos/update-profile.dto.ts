import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

/**
 * Payload for PATCH /api/dashboard/profile.
 *
 * All fields are optional — only the supplied fields are updated.
 * profilePicture should be the Cloudinary secure_url returned after a
 * direct browser upload using the credentials from /api/dashboard/cloudinary/prepare.
 */
export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'John' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  lastName?: string;

  @ApiPropertyOptional({ description: 'Cloudinary secure_url from a direct browser upload' })
  @IsOptional()
  @IsString()
  @IsUrl({}, { message: 'profilePicture must be a valid URL' })
  profilePicture?: string;
}
