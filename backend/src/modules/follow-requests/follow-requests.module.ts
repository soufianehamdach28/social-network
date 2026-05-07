import { Module } from '@nestjs/common';
import { FollowRequestsController } from './follow-requests.controller';
import { FollowRequestsService } from './follow-requests.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { JobsModule } from '../jobs/jobs.module';

@Module({
  imports: [NotificationsModule, JobsModule],
  controllers: [FollowRequestsController],
  providers: [FollowRequestsService],
})
export class FollowRequestsModule {}
