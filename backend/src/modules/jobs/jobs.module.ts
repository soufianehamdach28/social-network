import { Module, forwardRef } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { NotificationProcessor } from './notification.processor';
import { FeedProcessor } from './feed.processor';
import { StoryProcessor } from './story.processor';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
      },
    }),
    BullModule.registerQueue(
      { name: 'notifications' },
      { name: 'feed-updates' },
      { name: 'story-cleanup' },
      { name: 'media-process' },
    ),
    forwardRef(() => NotificationsModule),
  ],
  providers: [NotificationProcessor, FeedProcessor, StoryProcessor],
  exports: [BullModule],
})
export class JobsModule {}
