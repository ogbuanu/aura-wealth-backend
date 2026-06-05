import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsNumber, IsPositive, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { DepositAsset } from '../../../commons/constants';

export class DepositStep1Dto {
  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({ enum: DepositAsset })
  @IsEnum(DepositAsset)
  asset: DepositAsset;

  @ApiProperty({ description: 'Your sending wallet address' })
  @IsString()
  @IsNotEmpty()
  userOriginWallet: string;
}
