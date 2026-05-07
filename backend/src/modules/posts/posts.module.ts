import { Module } from '@nestjs/common';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { JobsModule } from '../jobs/jobs.module';

@Module({
  imports: [NotificationsModule, JobsModule],
  controllers: [PostsController],
  providers: [PostsService],
})
export class PostsModule {}
