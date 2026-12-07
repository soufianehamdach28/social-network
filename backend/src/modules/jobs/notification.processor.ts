import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, Inject, Optional, forwardRef } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { PushService } from '../notifications/push.service';

export interface NotificationJobData {
  userId: string;
  actorId?: string;
  type: string;
  referenceId?: string;
}

const PREF_KEY_MAP: Record<
  string,
  'likes' | 'comments' | 'follows' | 'messages' | 'group_activity'
> = {
  like: 'likes',
  reaction: 'likes',
  repost: 'likes',
  comment: 'comments',
  follow: 'follows',
  follow_request: 'follows',
  follow_accepted: 'follows',
  message: 'messages',
  group_invite: 'group_activity',
  event: 'group_activity',
};

@Processor('notifications')
export class NotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => NotificationsGateway))
    private gateway: NotificationsGateway,
    @Optional()
    @Inject(forwardRef(() => PushService))
    private pushService?: PushService,
  ) {
    super();
  }

  private buildPushCopy(
    type: string,
    actorName: string,
    referenceId?: string | null,
    actorAvatar?: string | null,
  ) {
    const icon = actorAvatar?.trim() || '/icon-192.png';
    const badge = '/badge-96.png';

    switch (type) {
      case 'follow':
        return {
          title: 'New follower',
          body: `${actorName} started following you`,
          url: referenceId ? `/profile/${referenceId}` : '/notifications',
          tag: `follow-${referenceId || 'new'}`,
          icon,
          badge,
        };
      case 'follow_request':
        return {
          title: 'Follow request',
          body: `${actorName} requested to follow you`,
          url: '/notifications',
          tag: `follow-request-${referenceId || 'new'}`,
          icon,
          badge,
        };
      case 'follow_accepted':
        return {
          title: 'Follow accepted',
          body: `${actorName} accepted your follow request`,
          url: referenceId ? `/profile/${referenceId}` : '/notifications',
          tag: `follow-accepted-${referenceId || 'new'}`,
          icon,
          badge,
        };
      case 'comment':
        return {
          title: 'New reply',
          body: `${actorName} replied to your post`,
          url: referenceId ? `/post/${referenceId}` : '/notifications',
          tag: `comment-${referenceId || 'new'}`,
          icon,
          badge,
        };
      case 'repost':
        return {
          title: 'Repost',
          body: `${actorName} reposted your post`,
          url: referenceId ? `/post/${referenceId}` : '/notifications',
          tag: `repost-${referenceId || 'new'}`,
          icon,
          badge,
        };
      case 'like':
      case 'reaction':
        return {
          title: 'New like',
          body: `${actorName} liked your post`,
          url: referenceId ? `/post/${referenceId}` : '/notifications',
          tag: `like-${referenceId || 'new'}`,
          icon,
          badge,
        };
      default:
        return {
          title: 'New activity',
          body: `${actorName} interacted with you`,
          url: '/notifications',
          tag: `notif-${type}`,
          icon,
          badge,
        };
    }
  }

  async process(job: Job<NotificationJobData>): Promise<void> {
    const { userId, actorId, type, referenceId } = job.data;

    try {
      // 1. Skip if recipient muted or blocked the actor (or vice versa)
      if (actorId) {
        const [muted, blocked] = await Promise.all([
          this.prisma.muted_users.findUnique({
            where: { user_id_muted_id: { user_id: userId, muted_id: actorId } },
          }),
          this.prisma.blocked_users.findFirst({
            where: {
              OR: [
                { blocker_id: userId, blocked_id: actorId },
                { blocker_id: actorId, blocked_id: userId },
              ],
            },
          }),
        ]);

        if (muted || blocked) {
          this.logger.debug(`Skipping notification: user ${userId} muted/blocked actor ${actorId}`);
          return;
        }
      }

      // 2. Check notification preferences using canonical singular→plural map
      const prefs = await this.prisma.notification_preferences.findUnique({
        where: { user_id: userId },
      });

      if (prefs) {
        const prefKey = PREF_KEY_MAP[type];
        if (prefKey && prefs[prefKey] === false) {
          this.logger.debug(`Skipping notification: user ${userId} disabled ${prefKey} (${type})`);
          return;
        }
      }

      // 3. Save notification to database (with actor info for real-time WS push)
      const notification = await this.prisma.notifications.create({
        data: {
          user_id: userId,
          actor_id: actorId || null,
          type,
          reference_id: referenceId || null,
          is_read: false,
        },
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

      this.logger.log(`Notification sent: ${type} → user ${userId}`);
      this.gateway.sendToUser(userId, notification);

      if (this.pushService && type !== 'message') {
        const actorName = notification.actor?.first_last_name || 'Someone';
        const actorAvatar = notification.actor?.avatar_url || null;
        const pushCopy = this.buildPushCopy(type, actorName, referenceId, actorAvatar);
        void this.pushService.sendToUser(userId, pushCopy);
      }
    } catch (error) {
      this.logger.error(`Failed to process notification job ${job.id}`, error);
      throw error;
    }
  }
}
