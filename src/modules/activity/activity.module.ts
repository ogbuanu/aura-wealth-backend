import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuditLogService } from './services/audit-log.service';
import AuditLogProvider from './providers/audit-log.provider';

/**
 * ActivityModule owns audit-log persistence.
 *
 * Import this module anywhere that needs to write audit records.
 * AuditLogService is exported so importing modules can inject it.
 *
 * Current consumers: UserModule, FinanceModule, InvestmentModule, DashboardModule.
 */
@Module({
  imports: [DatabaseModule],
  providers: [AuditLogService, AuditLogProvider],
  exports: [AuditLogService],
})
export class ActivityModule {}
