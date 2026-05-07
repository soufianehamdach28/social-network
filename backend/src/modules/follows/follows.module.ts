import { Module } from '@nestjs/common';
import { FollowsController } from './follows.controller';
import { FollowsService } from './follows.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { JobsModule } from '../jobs/jobs.module';

@Module({
  imports: [NotificationsModule, JobsModule],
  controllers: [FollowsController],
  providers: [FollowsService],
})
export class FollowsModule {}
