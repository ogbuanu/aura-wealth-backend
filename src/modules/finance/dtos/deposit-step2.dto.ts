import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class DepositStep2Dto {
  @ApiProperty()
  @IsUUID()
  depositId: string;

  @ApiProperty({ description: 'Blockchain transaction hash' })
  @IsString()
  @IsNotEmpty()
  txHash: string;
}
