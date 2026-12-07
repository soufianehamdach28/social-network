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
    const notifications = await this.prisma.notifications.findMany({
      where: { user_id: userId, type: { not: 'message' } },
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

    const postTypes = new Set(['like', 'reaction', 'comment', 'repost']);
    const postIds = Array.from(
      new Set(
        notifications
          .filter((n) => postTypes.has(n.type) && n.reference_id)
          .map((n) => n.reference_id as string),
      ),
    );

    const followTypes = new Set(['follow', 'follow_accepted']);
    const followActorIds = Array.from(
      new Set(
        notifications
          .filter((n) => followTypes.has(n.type) && n.actor_id && n.actor_id !== userId)
          .map((n) => n.actor_id as string),
      ),
    );

    const [posts, followingRows, pendingRows] = await Promise.all([
      postIds.length > 0
        ? this.prisma.posts.findMany({
            where: { id: { in: postIds } },
            select: { id: true, content: true, image_url: true },
          })
        : Promise.resolve([] as Array<{ id: string; content: string | null; image_url: string | null }>),
      followActorIds.length > 0
        ? this.prisma.follows.findMany({
            where: { follower_id: userId, following_id: { in: followActorIds } },
            select: { following_id: true },
          })
        : Promise.resolve([] as Array<{ following_id: string }>),
      followActorIds.length > 0
        ? this.prisma.follow_requests.findMany({
            where: {
              follower_id: userId,
              following_id: { in: followActorIds },
              status: 'pending',
            },
            select: { id: true, following_id: true },
          })
        : Promise.resolve([] as Array<{ id: string; following_id: string | null }>),
    ]);

    const postMap = new Map<
      string,
      { id: string; excerpt: string; image_url: string | null }
    >(
      posts.map((p) => [
        p.id,
        {
          id: p.id,
          excerpt: (p.content || '').trim().slice(0, 120),
          image_url: p.image_url || null,
        },
      ] as [string, { id: string; excerpt: string; image_url: string | null }]),
    );
    const followingSet = new Set<string>(followingRows.map((f) => f.following_id));
    const pendingMap = new Map<string, string>(
      pendingRows
        .filter((r) => Boolean(r.following_id))
        .map((r) => [r.following_id as string, r.id] as [string, string]),
    );

    return notifications.map((n) => {
      const post_preview =
        postTypes.has(n.type) && n.reference_id ? postMap.get(n.reference_id) || null : null;
      const actor_follow_status =
        followTypes.has(n.type) && n.actor_id && n.actor_id !== userId
          ? followingSet.has(n.actor_id)
            ? 'following'
            : pendingMap.has(n.actor_id)
              ? 'pending'
              : 'none'
          : undefined;
      return {
        ...n,
        post_preview,
        actor_follow_status,
        actor_follow_request_id:
          actor_follow_status === 'pending' && n.actor_id
            ? pendingMap.get(n.actor_id) || null
            : null,
      };
    });
  }

  async getUnreadCount(userId: string) {
    const count = await this.prisma.notifications.count({
      where: { user_id: userId, is_read: false, type: { not: 'message' } },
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
      where: { user_id: userId, is_read: false, type: { not: 'message' } },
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

  async getPreferences(userId: string) {
    const existing = await this.prisma.notification_preferences.findUnique({
      where: { user_id: userId },
    });

    return {
      likes: existing?.likes ?? true,
      comments: existing?.comments ?? true,
      follows: existing?.follows ?? true,
      messages: existing?.messages ?? true,
      group_activity: existing?.group_activity ?? true,
      email_enabled: existing?.email_enabled ?? false,
    };
  }

  async updatePreferences(
    userId: string,
    dto: {
      likes?: boolean;
      comments?: boolean;
      follows?: boolean;
      messages?: boolean;
      group_activity?: boolean;
      email_enabled?: boolean;
    },
  ) {
    const updated = await this.prisma.notification_preferences.upsert({
      where: { user_id: userId },
      create: {
        user_id: userId,
        likes: dto.likes ?? true,
        comments: dto.comments ?? true,
        follows: dto.follows ?? true,
        messages: dto.messages ?? true,
        group_activity: dto.group_activity ?? true,
        email_enabled: dto.email_enabled ?? false,
      },
      update: {
        ...dto,
        updated_at: new Date(),
      },
    });

    return {
      likes: updated.likes ?? true,
      comments: updated.comments ?? true,
      follows: updated.follows ?? true,
      messages: updated.messages ?? true,
      group_activity: updated.group_activity ?? true,
      email_enabled: updated.email_enabled ?? false,
    };
  }
}
