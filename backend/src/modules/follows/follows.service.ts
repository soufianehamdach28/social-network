import { Injectable, NotFoundException, ConflictException, ForbiddenException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CacheService } from '../cache/cache.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class FollowsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    @InjectQueue('feed-updates') private feedQueue: Queue,
    @Optional() private cache?: CacheService,
  ) {}

  async followUser(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      throw new ConflictException('You cannot follow yourself');
    }

    const targetUser = await this.prisma.users.findFirst({
      where: { id: targetUserId, deleted_at: null },
      select: { id: true, is_private: true },
    });

    if (!targetUser) throw new NotFoundException('User not found');

    // Check bidirectional block
    const blocked = await this.prisma.blocked_users.findFirst({
      where: {
        OR: [
          { blocker_id: targetUserId, blocked_id: currentUserId },
          { blocker_id: currentUserId, blocked_id: targetUserId },
        ],
      },
    });
    if (blocked) throw new ForbiddenException('You cannot follow this user');

    const existingFollow = await this.prisma.follows.findUnique({
      where: {
        follower_id_following_id: {
          follower_id: currentUserId,
          following_id: targetUserId,
        },
      },
    });
    if (existingFollow) throw new ConflictException('Already following this user');

    if (targetUser.is_private) {
      const existingRequest = await this.prisma.follow_requests.findFirst({
        where: {
          follower_id: currentUserId,
          following_id: targetUserId,
          status: 'pending',
        },
      });
      if (existingRequest) {
        return {
          message: 'Follow request already pending',
          status: 'pending',
          request_id: existingRequest.id,
        };
      }

      const created = await this.prisma.follow_requests.create({
        data: {
          follower_id: currentUserId,
          following_id: targetUserId,
          status: 'pending',
        },
      });

      await this.notifications.send(targetUserId, 'follow_request', currentUserId, currentUserId);
      await this.cache?.invalidateMany([`profile:${targetUserId}:v:${currentUserId}`]);

      return { message: 'Follow request sent', status: 'pending', request_id: created.id };
    }

    await this.prisma.follows.create({
      data: {
        follower_id: currentUserId,
        following_id: targetUserId,
      },
    });

    await this.notifications.send(targetUserId, 'follow', currentUserId, currentUserId);

    await this.cache?.invalidateMany([
      `feed:${currentUserId}:*`,
      `discover:${currentUserId}:*`,
      `profile:${currentUserId}:*`,
      `profile:${targetUserId}:*`,
      `user-posts:${targetUserId}:v:${currentUserId}`,
      `search:suggest:${currentUserId}:*`,
    ]);

    await this.feedQueue.add('feed-update', {
      userId: currentUserId,
      action: 'follow',
    });

    return { message: 'User followed', status: 'following' };
  }

  /**
   * DELETE /follows/:id — unfollow a user OR cancel a pending outgoing follow request
   */
  async unfollowUser(currentUserId: string, targetUserId: string) {
    const deletedFollow = await this.prisma.follows.deleteMany({
      where: {
        follower_id: currentUserId,
        following_id: targetUserId,
      },
    });

    if (deletedFollow.count > 0) {
      await this.cache?.invalidateMany([
        `feed:${currentUserId}:*`,
        `discover:${currentUserId}:*`,
        `profile:${currentUserId}:*`,
        `profile:${targetUserId}:*`,
        `user-posts:${targetUserId}:v:${currentUserId}`,
        `search:suggest:${currentUserId}:*`,
      ]);
      await this.feedQueue.add('feed-update', {
        userId: currentUserId,
        action: 'unfollow',
      });
      return { message: 'User unfollowed', status: 'none' };
    }

    // Fallback: cancel pending follow request to this user if one exists
    const cancelledRequest = await this.prisma.follow_requests.deleteMany({
      where: {
        follower_id: currentUserId,
        following_id: targetUserId,
        status: 'pending',
      },
    });

    if (cancelledRequest.count > 0) {
      await this.cache?.invalidateMany([`profile:${targetUserId}:v:${currentUserId}`]);
      return { message: 'Follow request cancelled', status: 'none' };
    }

    throw new NotFoundException('You are not following this user');
  }

  async getFollowStatus(currentUserId: string, targetUserId: string) {
    const follow = await this.prisma.follows.findUnique({
      where: {
        follower_id_following_id: {
          follower_id: currentUserId,
          following_id: targetUserId,
        },
      },
    });

    if (follow) return { status: 'following', request_id: null };

    const request = await this.prisma.follow_requests.findFirst({
      where: {
        follower_id: currentUserId,
        following_id: targetUserId,
        status: 'pending',
      },
      select: { id: true },
    });

    if (request) return { status: 'pending', request_id: request.id };

    return { status: 'none', request_id: null };
  }
}
