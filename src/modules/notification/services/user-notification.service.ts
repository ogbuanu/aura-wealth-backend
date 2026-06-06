import { Inject, Injectable, Logger } from '@nestjs/common';
import { REPOSITORY_KEYS, NotificationType } from '../../../commons/constants';
import { IResponse } from '../../../commons/interfaces';
import { successResponse, errorResponse } from '../../../commons/utils/helper';
import { UserNotificationRepository } from '../repositories/user-notification.repository';

/**
 * UserNotificationService manages all in-app notifications.
 *
 * Used by other services (AuthService, FinanceService, etc.) to push
 * notifications when significant account events occur.  Users consume
 * notifications through the REST endpoints in UserNotificationController.
 *
 * Trigger points (non-exhaustive):
 *  - signup              → ACCOUNT  "Welcome to AURA Wealth!"
 *  - email verified      → ACCOUNT  "Email verified"
 *  - password changed    → SECURITY "Password changed"
 *  - password reset      → SECURITY "Password reset"
 *  - deposit initiated   → DEPOSIT  "Deposit initiated"
 *  - deposit confirmed   → DEPOSIT  "Deposit confirmed"
 *  - withdrawal request  → WITHDRAWAL "Withdrawal submitted"
 *  - investment created  → INVESTMENT "Investment allocated"
 */
@Injectable()
export class UserNotificationService {
  private readonly logger = new Logger(UserNotificationService.name);

  constructor(
    @Inject(REPOSITORY_KEYS.USER_NOTIFICATION_REPOSITORY)
    private readonly repo: UserNotificationRepository,
  ) {}

  /**
   * Creates and persists a single in-app notification.
   * Fire-and-forget — callers should not await this in critical paths.
   *
   * @param userId  Recipient user ID
   * @param type    Notification category (drives icon/colour on the client)
   * @param title   Short headline (≤ 120 chars)
   * @param message Full notification body
   */
  async create(userId: string, type: NotificationType, title: string, message: string): Promise<void> {
    try {
      await this.repo.createNotification({ userId, type, title, message });
    } catch (err: any) {
      this.logger.error(`Failed to create notification for user ${userId}: ${err.message}`);
    }
  }

  /**
   * Returns a paginated list of the authenticated user's notifications,
   * newest first, along with total count and unread count.
   *
   * @param userId  Authenticated user
   * @param page    1-based page (default 1)
   * @param limit   Results per page (default 20, max 50)
   */
  async getUserNotifications(userId: string, page = 1, limit = 20): Promise<IResponse<any>> {
    try {
      const result = await this.repo.fetchPaginatedByUserId(userId, page, limit);
      return successResponse(result, 'Notifications fetched');
    } catch (err: any) {
      this.logger.error(err.message);
      return errorResponse(err, 'Failed to fetch notifications');
    }
  }

  /**
   * Marks a single notification as read.
   * Returns an error if the notification does not belong to the user.
   *
   * @param id      Notification UUID
   * @param userId  Authenticated user (ownership check)
   */
  async markAsRead(id: string, userId: string): Promise<IResponse<any>> {
    try {
      const updated = await this.repo.markOneAsRead(id, userId);
      if (!updated) {
        return errorResponse(null, 'Notification not found');
      }
      return successResponse(null, 'Notification marked as read');
    } catch (err: any) {
      this.logger.error(err.message);
      return errorResponse(err, 'Failed to mark notification as read');
    }
  }

  /**
   * Marks every unread notification for the user as read in a single query.
   */
  async markAllAsRead(userId: string): Promise<IResponse<any>> {
    try {
      await this.repo.markAllAsRead(userId);
      return successResponse(null, 'All notifications marked as read');
    } catch (err: any) {
      this.logger.error(err.message);
      return errorResponse(err, 'Failed to mark notifications as read');
    }
  }
}
