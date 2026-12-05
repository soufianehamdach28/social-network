import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma.module';

// Infrastructure modules
import { CacheModule } from './modules/cache/cache.module';
import { JobsModule } from './modules/jobs/jobs.module';

// Feature modules (consolidated & guarded)
import { AuthModule } from './modules/auth/auth.module';
import { BlockedUsersModule } from './modules/blocked-users/blocked-users.module';
import { ChatModule } from './modules/chat/chat.module';
import { FeedModule } from './modules/feed/feed.module';
import { FollowRequestsModule } from './modules/follow-requests/follow-requests.module';
import { FollowsModule } from './modules/follows/follows.module';
import { GroupsModule } from './modules/groups/groups.module';
import { MediaModule } from './modules/media/media.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PostsModule } from './modules/posts/posts.module';
import { SearchModule } from './modules/search/search.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    // ─── Config (must be first so env vars are available to all other modules) ─
    ConfigModule.forRoot({ isGlobal: true }),

    // ─── Infrastructure ──────────────────────────────────
    PrismaModule,
    CacheModule,
    JobsModule,

    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'short', ttl: 1000, limit: 10 },   // 10 req/sec
        { name: 'medium', ttl: 10000, limit: 40 }, // 40 req/10sec
        { name: 'long', ttl: 60000, limit: 120 },  // 120 req/min
      ],
    }),

    // ─── Feature Modules ─────────────────────────────────
    AuthModule,
    BlockedUsersModule,
    ChatModule,
    FeedModule,
    FollowRequestsModule,
    FollowsModule,
    GroupsModule,
    MediaModule,
    NotificationsModule,
    PostsModule,
    SearchModule,
    UsersModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
