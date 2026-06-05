import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsNumber, IsPositive, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class AllocateInvestmentDto {
  @ApiProperty({ example: 'Alpha Arbitrage 4W' })
  @IsString()
  @IsNotEmpty()
  packageName: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiProperty({ description: 'Target ROI percentage (max 20)', example: 15 })
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  targetRoi: number;
}
