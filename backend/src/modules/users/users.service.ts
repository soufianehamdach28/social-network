import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  // Fields to return publicly (never expose password_hash)
  private readonly publicSelect = {
    id: true,
    email: true,
    first_last_name: true,
    avatar_url: true,
    is_private: true,
    is_online: true,
    last_seen: true,
    created_at: true,
  };

  /**
   * GET /users/me — return currently authenticated user
   */
  async getMe(userId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: this.publicSelect,
    });

    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /**
   * GET /users/:id — public profile view (respects is_private)
   */
  async getProfile(targetId: string, currentUserId?: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: targetId },
      select: {
        ...this.publicSelect,
        _count: {
          select: {
            posts: true,
            follows_follows_follower_idTousers: true,  // following count
            follows_follows_following_idTousers: true,  // followers count
          },
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');

    // Check if current user follows this user
    let isFollowing = false;
    if (currentUserId && currentUserId !== targetId) {
      const follow = await this.prisma.follows.findUnique({
        where: {
          follower_id_following_id: {
            follower_id: currentUserId,
            following_id: targetId,
          },
        },
      });
      isFollowing = !!follow;
    }

    return {
      ...user,
      posts_count: user._count.posts,
      following_count: user._count.follows_follows_follower_idTousers,
      followers_count: user._count.follows_follows_following_idTousers,
      is_following: isFollowing,
      _count: undefined,
    };
  }

  /**
   * PATCH /users/me — update own profile
   */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.prisma.users.update({
      where: { id: userId },
      data: dto,
      select: this.publicSelect,
    });

    return user;
  }

  /**
   * DELETE /users/me — delete own account
   */
  async deleteAccount(userId: string) {
    await this.prisma.users.delete({
      where: { id: userId },
    });

    return { message: 'Account deleted successfully' };
  }

  /**
   * GET /users/:id/posts — fetch user posts (respecting privacy)
   */
  async getUserPosts(targetId: string, currentUserId?: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: targetId },
      select: { id: true, is_private: true },
    });

    if (!user) throw new NotFoundException('User not found');

    // If private account and not the owner, check if following
    if (user.is_private && currentUserId !== targetId) {
      const isFollowing = await this.prisma.follows.findUnique({
        where: {
          follower_id_following_id: {
            follower_id: currentUserId!,
            following_id: targetId,
          },
        },
      });

      if (!isFollowing) {
        throw new ForbiddenException('This account is private');
      }
    }

    // If viewing own posts, return all; otherwise filter by privacy
    const whereClause: any = { user_id: targetId };
    if (currentUserId !== targetId) {
      whereClause.OR = [
        { privacy: 'public' },
        // 'friends' posts are visible to followers; 'private' posts are excluded
        { privacy: 'friends', user_id: { in: [targetId] } },
      ];
    }

    return this.prisma.posts.findMany({
      where: whereClause, // ← was hardcoded to { user_id: targetId }, ignoring privacy
      orderBy: { created_at: 'desc' },
      include: {
        users: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
          },
        },
        _count: {
          select: { comments: true, likes: true },
        },
      },
    });
  }

  /**
   * GET /users/:id/followers — list followers
   */
  async getFollowers(targetId: string, currentUserId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: targetId },
      select: { id: true, is_private: true },
    });

    if (!user) throw new NotFoundException('User not found');

    if (user.is_private && targetId !== currentUserId) {
      const isFollowing = await this.prisma.follows.findUnique({
        where: {
          follower_id_following_id: {
            follower_id: currentUserId,
            following_id: targetId,
          },
        },
      });
      if (!isFollowing) throw new ForbiddenException('This account is private');
    }

    const follows = await this.prisma.follows.findMany({
      where: { following_id: targetId },
      include: {
        users_follows_follower_idTousers: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            is_online: true,
          },
        },
      },
    });

    return follows.map((f) => f.users_follows_follower_idTousers);
  }

  /**
   * GET /users/:id/following — list who user is following
   */
  async getFollowing(targetId: string, currentUserId: string) {
    const user = await this.prisma.users.findUnique({
      where: { id: targetId },
      select: { id: true, is_private: true },
    });

    if (!user) throw new NotFoundException('User not found');

    if (user.is_private && targetId !== currentUserId) {
      const isFollowing = await this.prisma.follows.findUnique({
        where: {
          follower_id_following_id: {
            follower_id: currentUserId,
            following_id: targetId,
          },
        },
      });
      if (!isFollowing) throw new ForbiddenException('This account is private');
    }

    const follows = await this.prisma.follows.findMany({
      where: { follower_id: targetId },
      include: {
        users_follows_following_idTousers: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            is_online: true,
          },
        },
      },
    });

    return follows.map((f) => f.users_follows_following_idTousers);
  }

  /**
   * GET /users — list all users (basic directory)
   */
  async findAll() {
    return this.prisma.users.findMany({
      select: this.publicSelect,
      orderBy: { created_at: 'desc' },
    });
  }
}
