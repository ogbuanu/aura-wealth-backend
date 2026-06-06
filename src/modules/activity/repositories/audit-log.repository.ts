import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';
import { AuditAction } from '../../../commons/constants';

/** Data-access layer for the audit_logs table. Insert-only by convention. */
@Injectable()
export class AuditLogRepository extends Repository<AuditLog> {
  constructor(dataSource: DataSource) {
    super(AuditLog, dataSource.createEntityManager());
  }

  /** Persists a new audit-log row. Never updates existing rows. */
  async insertLog(data: {
    userId: string;
    action: AuditAction;
    description: string;
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<void> {
    const entity = this.create({
      userId:     data.userId,
      action:     data.action,
      description: data.description,
      ipAddress:  data.ipAddress ?? null,
      userAgent:  data.userAgent ?? null,
    });
    await this.save(entity);
  }
}
