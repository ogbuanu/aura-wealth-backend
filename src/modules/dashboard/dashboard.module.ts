import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { DashboardService } from './services/dashboard.service';
import { DashboardController } from './controllers/dashboard.controller';
import UserProvider from '../user/providers/user.provider';
import FinanceProviders from '../finance/providers/finance.provider';
import InvestmentProvider from '../investment/providers/investment.provider';

@Module({
  imports: [DatabaseModule],
  providers: [DashboardService, UserProvider, ...FinanceProviders, InvestmentProvider],
  controllers: [DashboardController],
})
export class DashboardModule {}
