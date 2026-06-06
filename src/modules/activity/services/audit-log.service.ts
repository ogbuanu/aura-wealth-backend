import { Inject, Injectable, Logger } from '@nestjs/common';
import { Request } from 'express';
import { REPOSITORY_KEYS, AuditAction } from '../../../commons/constants';
import { AuditLogRepository } from '../repositories/audit-log.repository';

/**
 * AuditLogService provides a single `log()` method that any other service
 * can call to write an immutable audit record.
 *
 * Design decisions:
 *  - Always fire-and-forget (no await at call sites) — audit logging must
 *    never block a response or cause a transaction to fail.
 *  - ipAddress and userAgent are optional; supply them when a Request object
 *    is available (controllers), omit them for background/system actions.
 *  - No delete or update methods — audit logs are append-only.
 *
 * Logged by:
 *  AuthService    — signup, signin, email verified, password events, 2FA
 *  FinanceService — deposit initiated/confirmed, withdrawal requested
 *  InvestmentService — investment allocated / claimed
 *  DashboardService  — profile updated
 */
@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(
    @Inject(REPOSITORY_KEYS.AUDIT_LOG_REPOSITORY)
    private readonly repo: AuditLogRepository,
  ) {}

  /**
   * Writes an audit log entry.
   *
   * @param userId      User the action belongs to
   * @param action      Discriminator from the AuditAction enum
   * @param description Human-readable detail for admin review
   * @param options     Optional ipAddress / userAgent extracted from the HTTP request
   */
  async log(
    userId: string,
    action: AuditAction,
    description: string,
    options?: { ipAddress?: string | null; userAgent?: string | null },
  ): Promise<void> {
    try {
      await this.repo.insertLog({
        userId,
        action,
        description,
        ipAddress: options?.ipAddress ?? null,
        userAgent: options?.userAgent ?? null,
      });
    } catch (err: any) {
      // Log errors internally but never throw — audit failures must be silent.
      this.logger.error(`Failed to write audit log [${action}] for user ${userId}: ${err.message}`);
    }
  }

  /**
   * Convenience helper that extracts IP and User-Agent from an Express Request.
   * Use when the controller has access to the request object.
   *
   * @param userId  User the action belongs to
   * @param action  Discriminator from the AuditAction enum
   * @param description Human-readable detail
   * @param req     Express Request — IP and User-Agent are read automatically
   */
  async logFromRequest(
    userId: string,
    action: AuditAction,
    description: string,
    req: Request,
  ): Promise<void> {
    const ipAddress = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
      ?? req.socket?.remoteAddress
      ?? null;
    const userAgent = (req.headers['user-agent'] as string) ?? null;

    return this.log(userId, action, description, { ipAddress, userAgent });
  }
}
