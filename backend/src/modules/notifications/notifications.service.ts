import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    private gateway: NotificationsGateway,
  ) {}

  /**
   * Reusable helper — fires a notification to a user.
   * 1. Saves to database
   * 2. Pushes via WebSocket in real-time
   *
   * Types: 'follow', 'follow_request', 'like', 'comment', 'group_invite', 'event'
   */
  async send(userId: string, type: string, referenceId?: string) {
    const notification = await this.prisma.notifications.create({
      data: {
        user_id: userId,
        type,
        reference_id: referenceId || null,
        is_read: false,
      },
    });

    // 🚀 Push real-time via WebSocket
    this.gateway.sendToUser(userId, notification);

    return notification;
  }

  /**
   * GET /notifications — list all notifications for the current user
   */
  async getAll(userId: string) {
    return this.prisma.notifications.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
    });
  }

  /**
   * GET /notifications/unread-count — get count of unread notifications
   */
  async getUnreadCount(userId: string) {
    const count = await this.prisma.notifications.count({
      where: { user_id: userId, is_read: false },
    });
    return { unread_count: count };
  }

  /**
   * PATCH /notifications/:id/read — mark a single notification as read
   */
  async markAsRead(notificationId: string, userId: string) {
    const notification = await this.prisma.notifications.findUnique({
      where: { id: notificationId },
    });

    if (!notification) throw new NotFoundException('Notification not found');
    if (notification.user_id !== userId) throw new NotFoundException('Notification not found');

    await this.prisma.notifications.update({
      where: { id: notificationId },
      data: { is_read: true },
    });

    return { message: 'Notification marked as read' };
  }

  /**
   * PATCH /notifications/read-all — mark ALL notifications as read
   */
  async markAllAsRead(userId: string) {
    const result = await this.prisma.notifications.updateMany({
      where: { user_id: userId, is_read: false },
      data: { is_read: true },
    });

    return { message: `${result.count} notifications marked as read` };
  }

  /**
   * DELETE /notifications/:id — delete a notification
   */
  async remove(notificationId: string, userId: string) {
    const notification = await this.prisma.notifications.findUnique({
      where: { id: notificationId },
    });

    if (!notification) throw new NotFoundException('Notification not found');
    if (notification.user_id !== userId) throw new NotFoundException('Notification not found');

    await this.prisma.notifications.delete({ where: { id: notificationId } });
    return { message: 'Notification deleted' };
  }
}
