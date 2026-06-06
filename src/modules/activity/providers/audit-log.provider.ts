import { DataSource } from 'typeorm';
import { REPOSITORY_KEYS } from '../../../commons/constants';
import { AuditLogRepository } from '../repositories/audit-log.repository';

const AuditLogProvider = {
  provide: REPOSITORY_KEYS.AUDIT_LOG_REPOSITORY,
  useFactory: (dataSource: DataSource) => new AuditLogRepository(dataSource),
  inject: [REPOSITORY_KEYS.DATA_SOURCE],
};

export default AuditLogProvider;
