import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma.module';

// Infrastructure modules
import { CacheModule } from './modules/cache/cache.module';
import { JobsModule } from './modules/jobs/jobs.module';

// Feature modules (existing)
import { AuthModule } from './modules/auth/auth.module';
import { ActivitiesModule } from './modules/activities/activities.module';
import { BlockedUsersModule } from './modules/blocked-users/blocked-users.module';
import { ChatModule } from './modules/chat/chat.module';
import { CommentsModule } from './modules/comments/comments.module';
import { ConversationsModule } from './modules/conversations/conversations.module';
import { EventResponsesModule } from './modules/event-responses/event-responses.module';
import { EventsModule } from './modules/events/events.module';
import { FeedModule } from './modules/feed/feed.module';
import { FollowRequestsModule } from './modules/follow-requests/follow-requests.module';
import { FollowsModule } from './modules/follows/follows.module';
import { GroupMembersModule } from './modules/group-members/group-members.module';
import { GroupPostsModule } from './modules/group-posts/group-posts.module';
import { GroupsModule } from './modules/groups/groups.module';
import { LikesModule } from './modules/likes/likes.module';
import { MessagesModule } from './modules/messages/messages.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PostsModule } from './modules/posts/posts.module';
import { SavedPostsModule } from './modules/saved-posts/saved-posts.module';
import { SearchModule } from './modules/search/search.module';
import { SessionsModule } from './modules/sessions/sessions.module';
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
        { name: 'short', ttl: 1000, limit: 5 },    // 5 req/sec
        { name: 'medium', ttl: 10000, limit: 30 },  // 30 req/10sec
        { name: 'long', ttl: 60000, limit: 100 },   // 100 req/min
      ],
    }),

    // ─── Feature Modules ─────────────────────────────────
    // These will be consolidated in Phase 3 (22 → 14 modules).
    // For now, all existing modules are kept to avoid breaking changes.
    AuthModule,
    ActivitiesModule,
    BlockedUsersModule,
    ChatModule,
    CommentsModule,
    ConversationsModule,
    EventResponsesModule,
    EventsModule,
    FeedModule,
    FollowRequestsModule,
    FollowsModule,
    GroupMembersModule,
    GroupPostsModule,
    GroupsModule,
    LikesModule,
    MessagesModule,
    NotificationsModule,
    PostsModule,
    SavedPostsModule,
    SearchModule,
    SessionsModule,
    UsersModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
