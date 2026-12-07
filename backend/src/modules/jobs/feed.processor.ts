import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CacheService } from '../cache/cache.service';

export interface FeedUpdateJobData {
  userId: string;
  action: 'new_post' | 'delete_post' | 'reaction' | 'follow' | 'unfollow';
}

@Processor('feed-updates')
export class FeedProcessor extends WorkerHost {
  private readonly logger = new Logger(FeedProcessor.name);

  constructor(private cache: CacheService) {
    super();
  }

  async process(job: Job<FeedUpdateJobData>): Promise<void> {
    const { userId, action } = job.data;

    try {
      switch (action) {
        case 'new_post':
        case 'delete_post': {
          await this.cache.invalidateMany([
            'feed:*',
            'discover:*',
            `user-posts:${userId}:*`,
            `profile:${userId}:*`,
          ]);
          this.logger.debug(`Invalidated feed/profile caches for ${action} by ${userId}`);
          break;
        }
        case 'reaction': {
          await this.cache.invalidateMany([`feed:${userId}:*`, `discover:${userId}:*`]);
          break;
        }
        case 'follow':
        case 'unfollow': {
          await this.cache.invalidateMany([
            `feed:${userId}:*`,
            `discover:${userId}:*`,
            `search:suggest:${userId}:*`,
          ]);
          break;
        }
      }
    } catch (error) {
      this.logger.error(`Failed to process feed update job ${job.id}`, error);
      throw error;
    }
  }
}
