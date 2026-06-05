import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { ReferralService } from './services/referral.service';
import { ReferralController } from './controllers/referral.controller';
import ReferralProvider from './providers/referral.provider';
import UserProvider from '../user/providers/user.provider';
import FinanceProviders from '../finance/providers/finance.provider';

@Module({
  imports: [DatabaseModule],
  providers: [ReferralService, ReferralProvider, UserProvider, ...FinanceProviders],
  controllers: [ReferralController],
  exports: [ReferralService],
})
export class ReferralModule {}
