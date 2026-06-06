import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { UserNotification } from '../entities/user-notification.entity';
import { NotificationType } from '../../../commons/constants';

/** Data-access layer for the user_notifications table. */
@Injectable()
export class UserNotificationRepository extends Repository<UserNotification> {
  constructor(dataSource: DataSource) {
    super(UserNotification, dataSource.createEntityManager());
  }

  /**
   * Creates and persists a single notification.
   * Called by UserNotificationService.create() — callers don't instantiate entities directly.
   */
  async createNotification(data: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
  }): Promise<UserNotification> {
    const entity = this.create(data);
    return this.save(entity);
  }

  /**
   * Returns paginated notifications for a user, newest first.
   * @param page  1-based page number
   * @param limit Results per page (max 50)
   */
  async fetchPaginatedByUserId(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ notifications: UserNotification[]; total: number; unread: number }> {
    const take = Math.min(limit, 50);
    const skip = (page - 1) * take;

    const [notifications, total] = await this.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      take,
      skip,
    });

    const unread = await this.count({ where: { userId, isRead: false } });

    return { notifications, total, unread };
  }

  /** Marks a single notification as read; returns false if it doesn't belong to the user. */
  async markOneAsRead(id: string, userId: string): Promise<boolean> {
    const result = await this.update({ id, userId }, { isRead: true });
    return (result.affected ?? 0) > 0;
  }

  /** Marks all unread notifications for a user as read. */
  async markAllAsRead(userId: string): Promise<void> {
    await this.update({ userId, isRead: false }, { isRead: true });
  }
}
