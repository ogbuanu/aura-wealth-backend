import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvestmentService } from './services/investment.service';
import { InvestmentController } from './controllers/investment.controller';
import InvestmentProvider from './providers/investment.provider';
import UserProvider from '../user/providers/user.provider';
import ReferralProvider from '../referral/providers/referral.provider';
import FinanceProviders from '../finance/providers/finance.provider';

@Module({
  imports: [DatabaseModule],
  providers: [InvestmentService, InvestmentProvider, UserProvider, ReferralProvider, ...FinanceProviders],
  controllers: [InvestmentController],
  exports: [InvestmentService],
})
export class InvestmentModule {}
