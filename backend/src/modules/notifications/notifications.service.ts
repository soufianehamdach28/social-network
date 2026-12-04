import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    @InjectQueue('notifications') private notificationsQueue: Queue,
  ) {}

  async send(userId: string, type: string, referenceId?: string, actorId?: string) {
    const job = await this.notificationsQueue.add('send-notification', {
      userId,
      type,
      referenceId,
      actorId,
    });
    return { jobId: job.id, status: 'queued' };
  }

  async getAll(userId: string) {
    return this.prisma.notifications.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: {
        actor: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
          },
        },
      },
    });
  }

  async getUnreadCount(userId: string) {
    const count = await this.prisma.notifications.count({
      where: { user_id: userId, is_read: false },
    });
    return { unread_count: count };
  }

  async markAsRead(notificationId: string, userId: string) {
    const notification = await this.prisma.notifications.findUnique({
      where: { id: notificationId },
    });

    if (!notification || notification.user_id !== userId) {
      throw new NotFoundException('Notification not found');
    }

    await this.prisma.notifications.update({
      where: { id: notificationId },
      data: { is_read: true },
    });

    return { message: 'Notification marked as read' };
  }

  async markAllAsRead(userId: string) {
    const result = await this.prisma.notifications.updateMany({
      where: { user_id: userId, is_read: false },
      data: { is_read: true },
    });

    return { message: `${result.count} notifications marked as read` };
  }

  async remove(notificationId: string, userId: string) {
    const notification = await this.prisma.notifications.findUnique({
      where: { id: notificationId },
    });

    if (!notification || notification.user_id !== userId) {
      throw new NotFoundException('Notification not found');
    }

    await this.prisma.notifications.delete({ where: { id: notificationId } });
    return { message: 'Notification deleted' };
  }
}
