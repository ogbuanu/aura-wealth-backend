import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { NotificationModule } from '../notification/notification.module';
import { ActivityModule } from '../activity/activity.module';
import { DashboardService } from './services/dashboard.service';
import { DashboardController } from './controllers/dashboard.controller';
import UserProvider from '../user/providers/user.provider';
import KycProvider from '../kyc/providers/kyc.provider';
import FinanceProviders from '../finance/providers/finance.provider';
import InvestmentProvider from '../investment/providers/investment.provider';

@Module({
  imports: [DatabaseModule, NotificationModule, ActivityModule],
  providers: [DashboardService, UserProvider, KycProvider, ...FinanceProviders, InvestmentProvider],
  controllers: [DashboardController],
})
export class DashboardModule {}
