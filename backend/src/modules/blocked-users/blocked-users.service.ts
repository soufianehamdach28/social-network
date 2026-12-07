import { Injectable, NotFoundException, ConflictException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CacheService } from '../cache/cache.service';

@Injectable()
export class BlockedUsersService {
  constructor(
    private prisma: PrismaService,
    @Optional() private cache?: CacheService,
  ) {}

  /**
   * POST /users/:id/block — block a user
   * Also removes any existing follow relationships in both directions.
   */
  async blockUser(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      throw new ConflictException('You cannot block yourself');
    }

    const targetUser = await this.prisma.users.findUnique({
      where: { id: targetUserId },
    });
    if (!targetUser) throw new NotFoundException('User not found');

    // Check if already blocked
    const existing = await this.prisma.blocked_users.findUnique({
      where: {
        blocker_id_blocked_id: {
          blocker_id: currentUserId,
          blocked_id: targetUserId,
        },
      },
    });
    if (existing) throw new ConflictException('User already blocked');

    // Block the user
    await this.prisma.blocked_users.create({
      data: {
        blocker_id: currentUserId,
        blocked_id: targetUserId,
      },
    });

    // Remove follow relationships in BOTH directions
    await this.prisma.follows.deleteMany({
      where: {
        OR: [
          { follower_id: currentUserId, following_id: targetUserId },
          { follower_id: targetUserId, following_id: currentUserId },
        ],
      },
    });

    // Remove any pending follow requests in both directions
    await this.prisma.follow_requests.deleteMany({
      where: {
        OR: [
          { follower_id: currentUserId, following_id: targetUserId },
          { follower_id: targetUserId, following_id: currentUserId },
        ],
      },
    });

    await this.cache?.invalidateMany([
      `feed:${currentUserId}:*`,
      `feed:${targetUserId}:*`,
      `discover:${currentUserId}:*`,
      `discover:${targetUserId}:*`,
      `profile:${currentUserId}:*`,
      `profile:${targetUserId}:*`,
      `user-posts:${currentUserId}:*`,
      `user-posts:${targetUserId}:*`,
      `search:suggest:${currentUserId}:*`,
      `search:suggest:${targetUserId}:*`,
    ]);

    return { message: 'User blocked' };
  }

  /**
   * DELETE /users/:id/block — unblock a user
   */
  async unblockUser(currentUserId: string, targetUserId: string) {
    try {
      await this.prisma.blocked_users.delete({
        where: {
          blocker_id_blocked_id: {
            blocker_id: currentUserId,
            blocked_id: targetUserId,
          },
        },
      });
    } catch {
      throw new NotFoundException('User is not blocked');
    }

    await this.cache?.invalidateMany([
      `feed:${currentUserId}:*`,
      `feed:${targetUserId}:*`,
      `discover:${currentUserId}:*`,
      `discover:${targetUserId}:*`,
      `profile:${currentUserId}:*`,
      `profile:${targetUserId}:*`,
      `user-posts:${currentUserId}:*`,
      `user-posts:${targetUserId}:*`,
      `search:suggest:${currentUserId}:*`,
      `search:suggest:${targetUserId}:*`,
    ]);

    return { message: 'User unblocked' };
  }

  /**
   * GET /users/me/blocked — list all blocked users
   */
  async getBlockedUsers(currentUserId: string) {
    const blocked = await this.prisma.blocked_users.findMany({
      where: { blocker_id: currentUserId },
      orderBy: { created_at: 'desc' },
      include: {
        users_blocked_users_blocked_idTousers: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
          },
        },
      },
    });

    return blocked.map((b) => ({
      blocked_at: b.created_at,
      user: b.users_blocked_users_blocked_idTousers,
    }));
  }

  async muteUser(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      throw new ConflictException('You cannot mute yourself');
    }

    const targetUser = await this.prisma.users.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });
    if (!targetUser) throw new NotFoundException('User not found');

    await this.prisma.muted_users.upsert({
      where: {
        user_id_muted_id: {
          user_id: currentUserId,
          muted_id: targetUserId,
        },
      },
      create: {
        user_id: currentUserId,
        muted_id: targetUserId,
      },
      update: {},
    });

    return { message: 'User muted' };
  }

  async unmuteUser(currentUserId: string, targetUserId: string) {
    await this.prisma.muted_users.deleteMany({
      where: {
        user_id: currentUserId,
        muted_id: targetUserId,
      },
    });
    return { message: 'User unmuted' };
  }

  async getMutedUsers(currentUserId: string) {
    const muted = await this.prisma.muted_users.findMany({
      where: { user_id: currentUserId },
      orderBy: { created_at: 'desc' },
      include: {
        users_muted_users_muted_idTousers: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
          },
        },
      },
    });

    return muted.map((m) => ({
      muted_at: m.created_at,
      user: m.users_muted_users_muted_idTousers,
    }));
  }
}
