import { Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { UserNotificationService } from '../services/user-notification.service';
import { GetUser } from '../../../commons/decorators/get-user.decorator';
import { route } from '../../../commons/routes';

/**
 * REST endpoints for the authenticated user's in-app notification feed.
 *
 * All routes require a valid JWT (enforced by AuthMiddleware via getPrivateRoutes).
 *
 * Endpoints:
 *   GET  /api/notifications               — paginated list with unread count
 *   PATCH /api/notifications/read-all     — mark every notification as read
 *   PATCH /api/notifications/:id/read     — mark one notification as read
 */
@ApiTags('Notifications')
@ApiBearerAuth()
@Controller()
export class NotificationController {
  constructor(private readonly notificationService: UserNotificationService) {}

  /**
   * Returns the user's notification feed, newest first.
   * Includes `total` (all-time count) and `unread` (badge count).
   *
   * @query page  1-based page number (default 1)
   * @query limit Results per page, max 50 (default 20)
   */
  @Get(route.notifications.GETall.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get paginated notification feed' })
  @ApiQuery({ name: 'page',  required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getAll(
    @GetUser() user: any,
    @Query('page')  page  = 1,
    @Query('limit') limit = 20,
  ) {
    return this.notificationService.getUserNotifications(user.id, Number(page), Number(limit));
  }

  /**
   * Marks every unread notification for the user as read in one operation.
   * Useful for a "Mark all read" button on the frontend.
   */
  @Patch(route.notifications.PATCHreadAll.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark all notifications as read' })
  async readAll(@GetUser() user: any) {
    return this.notificationService.markAllAsRead(user.id);
  }

  /**
   * Marks a single notification as read.
   * Returns 400 if the notification does not exist or belongs to another user.
   */
  @Patch(route.notifications.PATCHreadOne.path)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark one notification as read' })
  async readOne(@GetUser() user: any, @Param('id') id: string) {
    return this.notificationService.markAsRead(id, user.id);
  }
}
