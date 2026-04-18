import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma.module';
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
  imports: [PrismaModule, AuthModule, ActivitiesModule, BlockedUsersModule, ChatModule, CommentsModule, ConversationsModule, EventResponsesModule, EventsModule, FeedModule, FollowRequestsModule, FollowsModule, GroupMembersModule, GroupPostsModule, GroupsModule, LikesModule, MessagesModule, NotificationsModule, PostsModule, SavedPostsModule, SearchModule, SessionsModule, UsersModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
