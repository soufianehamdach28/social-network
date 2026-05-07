import { Injectable, NotFoundException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class FollowsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    @InjectQueue('feed-updates') private feedQueue: Queue,
  ) {}

  /**
   * POST /follows/:id — follow a user
   * If public → direct follow. If private → creates a follow_request.
   */
  async followUser(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      throw new ConflictException('You cannot follow yourself');
    }

    const targetUser = await this.prisma.users.findUnique({
      where: { id: targetUserId },
      select: { id: true, is_private: true },
    });

    if (!targetUser) throw new NotFoundException('User not found');

    // Check if blocked
    const blocked = await this.prisma.blocked_users.findUnique({
      where: {
        blocker_id_blocked_id: {
          blocker_id: targetUserId,
          blocked_id: currentUserId,
        },
      },
    });
    if (blocked) throw new ForbiddenException('You cannot follow this user');

    // Check if already following
    const existingFollow = await this.prisma.follows.findUnique({
      where: {
        follower_id_following_id: {
          follower_id: currentUserId,
          following_id: targetUserId,
        },
      },
    });
    if (existingFollow) throw new ConflictException('Already following this user');

    // If private account → route to follow request
    if (targetUser.is_private) {
      // Check for existing pending request
      const existingRequest = await this.prisma.follow_requests.findFirst({
        where: {
          follower_id: currentUserId,
          following_id: targetUserId,
          status: 'pending',
        },
      });
      if (existingRequest) throw new ConflictException('Follow request already pending');

      await this.prisma.follow_requests.create({
        data: {
          follower_id: currentUserId,
          following_id: targetUserId,
          status: 'pending',
        },
      });

      // 🔔 Notify target user of follow request
      await this.notifications.send(targetUserId, 'follow_request', currentUserId, currentUserId);

      return { message: 'Follow request sent', status: 'pending' };
    }

    // Public account → direct follow
    await this.prisma.follows.create({
      data: {
        follower_id: currentUserId,
        following_id: targetUserId,
      },
    });

    // 🔔 Notify target user of new follower
    await this.notifications.send(targetUserId, 'follow', currentUserId, currentUserId);

    await this.feedQueue.add('feed-update', {
      userId: currentUserId,
      action: 'follow',
    });

    return { message: 'User followed', status: 'following' };
  }

  /**
   * DELETE /follows/:id — unfollow a user
   */
  async unfollowUser(currentUserId: string, targetUserId: string) {
    try {
      await this.prisma.follows.delete({
        where: {
          follower_id_following_id: {
            follower_id: currentUserId,
            following_id: targetUserId,
          },
        },
      });

      await this.feedQueue.add('feed-update', {
        userId: currentUserId,
        action: 'unfollow',
      });
    } catch {
      throw new NotFoundException('You are not following this user');
    }

    return { message: 'User unfollowed' };
  }

  /**
   * GET /follows/status/:id — check follow status with a user
   */
  async getFollowStatus(currentUserId: string, targetUserId: string) {
    // Check if following
    const follow = await this.prisma.follows.findUnique({
      where: {
        follower_id_following_id: {
          follower_id: currentUserId,
          following_id: targetUserId,
        },
      },
    });

    if (follow) return { status: 'following' };

    // Check for pending request
    const request = await this.prisma.follow_requests.findFirst({
      where: {
        follower_id: currentUserId,
        following_id: targetUserId,
        status: 'pending',
      },
    });

    if (request) return { status: 'pending' };

    return { status: 'none' };
  }
}
