import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { AuditAction } from '../../../commons/constants';
import { User } from '../../user/entities/user.entity';

/**
 * Immutable record of a security- or account-relevant action performed by or
 * on behalf of a user.
 *
 * Rows are insert-only — updates are never applied.  The table provides an
 * admin-level audit trail and is not exposed directly to end-users.
 *
 * Indexed on userId + createdAt to support efficient per-user timeline queries.
 */
@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  @Index()
  userId: string;

  /** Discriminator value — see AuditAction enum for the full list. */
  @Column({ type: 'varchar', enum: Object.values(AuditAction) })
  action: AuditAction;

  /** Human-readable description stored for admin review panels. */
  @Column({ type: 'text' })
  description: string;

  /** Originating IP address (may be null for background / system actions). */
  @Column({ type: 'varchar', nullable: true })
  ipAddress: string | null;

  /** Raw User-Agent header (may be null for background / system actions). */
  @Column({ type: 'text', nullable: true })
  userAgent: string | null;

  @CreateDateColumn({ type: 'timestamp' })
  @Index()
  createdAt: Date;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;
}
