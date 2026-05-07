import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CacheService } from '../cache/cache.service';

export interface FeedUpdateJobData {
  userId: string;
  action: 'new_post' | 'reaction' | 'follow' | 'unfollow';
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
      // Invalidate cached feeds for affected users
      switch (action) {
        case 'new_post': {
          // Invalidate the author's followers' feed caches
          const count = await this.cache.invalidate(`feed:*`);
          this.logger.debug(`Invalidated ${count} feed caches for new post by ${userId}`);
          break;
        }
        case 'reaction': {
          // Invalidate specific post cache
          await this.cache.invalidate(`feed:${userId}:*`);
          break;
        }
        case 'follow':
        case 'unfollow': {
          // Invalidate the follower's feed
          await this.cache.invalidate(`feed:${userId}:*`);
          break;
        }
      }
    } catch (error) {
      this.logger.error(`Failed to process feed update job ${job.id}`, error);
      throw error;
    }
  }
}
