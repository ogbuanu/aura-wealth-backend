import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsUUID } from 'class-validator';
import { ClaimOption } from '../../../commons/constants';

export class ClaimOptionsDto {
  @ApiProperty()
  @IsUUID()
  investmentId: string;

  @ApiProperty({ enum: ClaimOption })
  @IsEnum(ClaimOption)
  @IsNotEmpty()
  option: ClaimOption;
}
