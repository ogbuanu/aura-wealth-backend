import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { FinanceService } from './services/finance.service';
import { FinanceController } from './controllers/finance.controller';
import FinanceProviders from './providers/finance.provider';

@Module({
  imports: [DatabaseModule],
  providers: [FinanceService, ...FinanceProviders],
  controllers: [FinanceController],
  exports: [FinanceService, ...FinanceProviders],
})
export class FinanceModule {}
