import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { KycService } from './services/kyc.service';
import { KycController } from './controllers/kyc.controller';
import KycProvider from './providers/kyc.provider';
import UserProvider from '../user/providers/user.provider';

@Module({
  imports: [DatabaseModule],
  providers: [KycService, KycProvider, UserProvider],
  controllers: [KycController],
  exports: [KycService],
})
export class KycModule {}
