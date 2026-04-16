import { Module } from '@nestjs/common';
import { FollowRequestsController } from './follow-requests.controller';
import { FollowRequestsService } from './follow-requests.service';

@Module({
  controllers: [FollowRequestsController],
  providers: [FollowRequestsService]
})
export class FollowRequestsModule {}
