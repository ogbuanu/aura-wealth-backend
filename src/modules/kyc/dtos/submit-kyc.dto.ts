import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { KycDocumentType } from '../../../commons/constants';

export class SubmitKycDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  lastName: string;

  @ApiProperty({ example: '1990-01-01' })
  @IsDateString()
  @IsNotEmpty()
  dob: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  country: string;

  @ApiProperty({ enum: KycDocumentType })
  @IsEnum(KycDocumentType)
  documentType: KycDocumentType;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  documentUrl: string;
}
