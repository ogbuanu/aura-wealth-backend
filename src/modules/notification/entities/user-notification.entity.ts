import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { NotificationType } from '../../../commons/constants';
import { User } from '../../user/entities/user.entity';

/**
 * Persisted in-app notification delivered to a specific user.
 *
 * One notification is created per meaningful event (signup, deposit, password
 * change, etc.) and surfaced through the /api/notifications endpoints.
 * The `isRead` flag is toggled by the user and drives the unread badge count.
 */
@Entity('user_notifications')
export class UserNotification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Owner of the notification. */
  @Column({ type: 'uuid' })
  @Index()
  userId: string;

  /**
   * Categorises the notification so the frontend can apply the correct icon
   * and colour without parsing the message body.
   */
  @Column({ type: 'varchar', enum: Object.values(NotificationType) })
  type: NotificationType;

  /** Short headline rendered in notification lists (max ~80 chars). */
  @Column({ type: 'varchar', length: 120 })
  title: string;

  /** Full notification body — may include amounts, asset names, etc. */
  @Column({ type: 'text' })
  message: string;

  /** Set to true when the user opens or explicitly marks the notification. */
  @Column({ type: 'boolean', default: false })
  isRead: boolean;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt: Date;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;
}
