import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma.service';

@Processor('story-cleanup')
export class StoryProcessor extends WorkerHost {
  private readonly logger = new Logger(StoryProcessor.name);

  constructor(private prisma: PrismaService) {
    super();
  }

  async process(job: Job): Promise<void> {
    try {
      // Delete expired stories (older than 48 hours past expiration for safety)
      const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);

      const result = await this.prisma.stories.deleteMany({
        where: {
          expires_at: { lt: cutoff },
        },
      });

      if (result.count > 0) {
        this.logger.log(`Cleaned up ${result.count} expired stories`);
      }
    } catch (error) {
      this.logger.error(`Failed to process story cleanup job ${job.id}`, error);
      throw error;
    }
  }
}
