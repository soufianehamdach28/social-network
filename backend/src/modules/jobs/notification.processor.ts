import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger, Inject, forwardRef } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';

export interface NotificationJobData {
  userId: string;
  actorId?: string;
  type: string;
  referenceId?: string;
}

@Processor('notifications')
export class NotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationProcessor.name);

  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => NotificationsGateway))
    private gateway: NotificationsGateway,
  ) {
    super();
  }

  async process(job: Job<NotificationJobData>): Promise<void> {
    const { userId, actorId, type, referenceId } = job.data;

    try {
      // 1. Check if user has muted the actor
      if (actorId) {
        const muted = await this.prisma.muted_users.findUnique({
          where: { user_id_muted_id: { user_id: userId, muted_id: actorId } },
        });
        if (muted) {
          this.logger.debug(`Skipping notification: user ${userId} muted actor ${actorId}`);
          return;
        }
      }

      // 2. Check notification preferences
      const prefs = await this.prisma.notification_preferences.findUnique({
        where: { user_id: userId },
      });

      if (prefs) {
        const typeKey = type === 'reaction' ? 'likes' : type as keyof typeof prefs;
        if (typeKey in prefs && prefs[typeKey as keyof typeof prefs] === false) {
          this.logger.debug(`Skipping notification: user ${userId} disabled type ${type}`);
          return;
        }
      }

      // 3. Save notification to database
      const notification = await this.prisma.notifications.create({
        data: {
          user_id: userId,
          actor_id: actorId || null,
          type,
          reference_id: referenceId || null,
          is_read: false,
        },
      });

      this.logger.log(`Notification sent: ${type} → user ${userId}`);

      // WebSocket push handled via NotificationsGateway
      this.gateway.sendToUser(userId, notification);
    } catch (error) {
      this.logger.error(`Failed to process notification job ${job.id}`, error);
      throw error; // BullMQ will retry
    }
  }
}
