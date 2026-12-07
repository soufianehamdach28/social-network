import { Injectable, NotFoundException, ForbiddenException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CacheService } from '../cache/cache.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    @Optional() private cache?: CacheService,
  ) {}

  // Public profile fields (never expose password_hash or email to other users)
  private readonly publicSelect = {
    id: true,
    first_last_name: true,
    bio: true,
    avatar_url: true,
    is_private: true,
    is_online: true,
    last_seen: true,
    created_at: true,
  };

  // Authenticated self fields (includes email)
  private readonly selfSelect = {
    ...this.publicSelect,
    email: true,
  };

  private async isBlockedBetween(userA: string, userB: string): Promise<boolean> {
    if (userA === userB) return false;
    const block = await this.prisma.blocked_users.findFirst({
      where: {
        OR: [
          { blocker_id: userA, blocked_id: userB },
          { blocker_id: userB, blocked_id: userA },
        ],
      },
      select: { blocker_id: true },
    });
    return !!block;
  }

  private async getBlockedIds(userId: string): Promise<string[]> {
    const blocked = await this.prisma.blocked_users.findMany({
      where: {
        OR: [{ blocker_id: userId }, { blocked_id: userId }],
      },
      select: { blocker_id: true, blocked_id: true },
    });
    return Array.from(
      new Set(
        blocked.flatMap((b) => [b.blocker_id, b.blocked_id]).filter((id) => id !== userId),
      ),
    );
  }

  /**
   * GET /users/me — return currently authenticated user
   */
  async getMe(userId: string) {
    const user = await this.prisma.users.findFirst({
      where: { id: userId, deleted_at: null },
      select: this.selfSelect,
    });

    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /**
   * GET /users/:id — public profile view (respects blocks, soft-delete, and is_private)
   */
  async getProfile(targetId: string, currentUserId?: string) {
    const cacheKey = `profile:${targetId}:v:${currentUserId || 'anon'}`;

    const compute = async () => {
    if (currentUserId && (await this.isBlockedBetween(currentUserId, targetId))) {
      throw new NotFoundException('User not found');
    }

    const isSelf = currentUserId === targetId;

    const user = await this.prisma.users.findFirst({
      where: { id: targetId, deleted_at: null },
      select: {
        ...(isSelf ? this.selfSelect : this.publicSelect),
        _count: {
          select: {
            posts: true,
            follows_follows_follower_idTousers: true,
            follows_follows_following_idTousers: true,
          },
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');

    let isFollowing = false;
    let followStatus: 'none' | 'following' | 'pending' = 'none';
    let followRequestId: string | null = null;

    if (currentUserId && !isSelf) {
      const [follow, pendingReq] = await Promise.all([
        this.prisma.follows.findUnique({
          where: {
            follower_id_following_id: {
              follower_id: currentUserId,
              following_id: targetId,
            },
          },
        }),
        this.prisma.follow_requests.findFirst({
          where: {
            follower_id: currentUserId,
            following_id: targetId,
            status: 'pending',
          },
          select: { id: true },
        }),
      ]);

      if (follow) {
        isFollowing = true;
        followStatus = 'following';
      } else if (pendingReq) {
        followStatus = 'pending';
        followRequestId = pendingReq.id;
      }
    }

    const visibleOriginalPostsWhere: any = {
      user_id: targetId,
      repost_of_id: null,
    };
    if (!isSelf) {
      visibleOriginalPostsWhere.OR = isFollowing
        ? [{ privacy: 'public' }, { privacy: 'friends' }]
        : [{ privacy: 'public' }];
    }

    const [originalPostsCount, repostsCount, savedCount] = await Promise.all([
      this.prisma.posts.count({
        where: visibleOriginalPostsWhere,
      }),
      this.prisma.posts.count({
        where: { user_id: targetId, repost_of_id: { not: null } },
      }),
      isSelf
        ? this.prisma.saved_posts.count({
            where: { user_id: targetId },
          })
        : Promise.resolve(0),
    ]);

    return {
      ...user,
      posts_count: originalPostsCount,
      reposts_count: repostsCount,
      saved_count: isSelf ? savedCount : undefined,
      following_count: user._count.follows_follows_follower_idTousers,
      followers_count: user._count.follows_follows_following_idTousers,
      is_following: isFollowing,
      follow_status: followStatus,
      follow_request_id: followRequestId,
      _count: undefined,
    };
    };

    return this.cache ? this.cache.getOrSet(cacheKey, 60, compute) : compute();
  }

  /**
   * PATCH /users/me — update own profile
   */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const data: Record<string, any> = { ...dto };
    if (data.avatar_url === '') {
      data.avatar_url = null;
    }
    const updated = await this.prisma.users.update({
      where: { id: userId },
      data,
      select: this.selfSelect,
    });
    await this.cache?.invalidateMany([
      `profile:${userId}:*`,
      `user-posts:${userId}:*`,
      'feed:*',
      'discover:*',
      'search:suggest:*',
    ]);
    return updated;
  }

  /**
   * POST /users/me/deactivate — temporarily disable account (auto-reactivated on next login)
   */
  async deactivateAccount(userId: string) {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.sessions.deleteMany({ where: { user_id: userId } }),
      this.prisma.users.update({
        where: { id: userId },
        data: { deleted_at: now, deactivated_at: now, is_online: false },
      }),
    ]);

    await this.cache?.invalidateMany([
      `profile:${userId}:*`,
      `user-posts:${userId}:*`,
      'feed:*',
      'discover:*',
      'search:suggest:*',
    ]);

    return { message: 'Account temporarily disabled. Sign in again anytime to reactivate.' };
  }

  /**
   * DELETE /users/me — permanently delete own account & revoke all active sessions
   */
  async deleteAccount(userId: string) {
    await this.prisma.$transaction([
      this.prisma.sessions.deleteMany({ where: { user_id: userId } }),
      this.prisma.users.update({
        where: { id: userId },
        data: { deleted_at: new Date(), deactivated_at: null, is_online: false },
      }),
    ]);

    await this.cache?.invalidateMany([
      `profile:${userId}:*`,
      `user-posts:${userId}:*`,
      'feed:*',
      'discover:*',
      'search:suggest:*',
    ]);

    return { message: 'Account deleted successfully' };
  }

  /**
   * GET /users/:id/posts — fetch user posts (respecting blocks, privacy, and is_liked)
   */
  async getUserPosts(targetId: string, currentUserId: string) {
    const cacheKey = `user-posts:${targetId}:v:${currentUserId}`;
    const compute = async () => {
    if (await this.isBlockedBetween(currentUserId, targetId)) {
      throw new NotFoundException('User not found');
    }

    const user = await this.prisma.users.findFirst({
      where: { id: targetId, deleted_at: null },
      select: { id: true, is_private: true },
    });

    if (!user) throw new NotFoundException('User not found');

    const isSelf = currentUserId === targetId;
    let isFollowing = false;

    if (!isSelf) {
      const follow = await this.prisma.follows.findUnique({
        where: {
          follower_id_following_id: {
            follower_id: currentUserId,
            following_id: targetId,
          },
        },
      });
      isFollowing = !!follow;

      if (user.is_private && !isFollowing) {
        throw new ForbiddenException('This account is private');
      }
    }

    const whereClause: any = { user_id: targetId };
    if (!isSelf) {
      whereClause.OR = isFollowing
        ? [{ privacy: 'public' }, { privacy: 'friends' }]
        : [{ privacy: 'public' }];
    }

    const posts = await this.prisma.posts.findMany({
      where: whereClause,
      orderBy: { created_at: 'desc' },
      take: 50,
      include: {
        users: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
          },
        },
        repost_of: {
          select: {
            id: true,
            user_id: true,
            content: true,
            image_url: true,
            privacy: true,
            created_at: true,
            users: {
              select: {
                id: true,
                first_last_name: true,
                avatar_url: true,
              },
            },
          },
        },
        _count: {
          select: { comments: true, likes: true, reposts: true, post_views: true, saved_posts: true },
        },
      },
    });

    const postIds = posts.map((p) => p.id);
    const [likedPosts, savedPosts, repostedPosts] =
      postIds.length > 0
        ? await Promise.all([
            this.prisma.likes.findMany({
              where: { user_id: currentUserId, post_id: { in: postIds } },
              select: { post_id: true },
            }),
            this.prisma.saved_posts.findMany({
              where: { user_id: currentUserId, post_id: { in: postIds } },
              select: { post_id: true },
            }),
            this.prisma.posts.findMany({
              where: { user_id: currentUserId, repost_of_id: { in: postIds } },
              select: { repost_of_id: true },
            }),
          ])
        : [[], [], []];
    const likedSet = new Set(likedPosts.map((l) => l.post_id));
    const savedSet = new Set(savedPosts.map((s) => s.post_id));
    const repostedSet = new Set(
      repostedPosts.map((r) => r.repost_of_id).filter((id): id is string => Boolean(id)),
    );

    return posts.map((p) => ({
      ...p,
      is_liked: likedSet.has(p.id),
      is_saved: savedSet.has(p.id),
      is_reposted: repostedSet.has(p.id),
    }));
    };

    return this.cache ? this.cache.getOrSet(cacheKey, 45, compute) : compute();
  }

  /**
   * GET /users/:id/followers — list followers
   */
  async getFollowers(targetId: string, currentUserId: string) {
    if (await this.isBlockedBetween(currentUserId, targetId)) {
      throw new NotFoundException('User not found');
    }

    const user = await this.prisma.users.findFirst({
      where: { id: targetId, deleted_at: null },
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

    const [blockedIds, followingRows, pendingRequests] = await Promise.all([
      this.getBlockedIds(currentUserId),
      this.prisma.follows.findMany({
        where: { follower_id: currentUserId },
        select: { following_id: true },
      }),
      this.prisma.follow_requests.findMany({
        where: { follower_id: currentUserId, status: 'pending' },
        select: { id: true, following_id: true },
      }),
    ]);

    const followingSet = new Set(followingRows.map((f) => f.following_id));
    const pendingMap = new Map(pendingRequests.map((r) => [r.following_id, r.id]));

    const follows = await this.prisma.follows.findMany({
      where: {
        following_id: targetId,
        follower_id: { notIn: blockedIds },
        users_follows_follower_idTousers: { deleted_at: null },
      },
      take: 100,
      include: {
        users_follows_follower_idTousers: {
          select: {
            id: true,
            first_last_name: true,
            bio: true,
            avatar_url: true,
            is_private: true,
            is_online: true,
          },
        },
      },
    });

    return follows.map((f) => {
      const u = f.users_follows_follower_idTousers;
      const follow_status =
        u.id === currentUserId
          ? 'self'
          : followingSet.has(u.id)
            ? 'following'
            : pendingMap.has(u.id)
              ? 'pending'
              : 'none';
      return {
        ...u,
        follow_status,
        follow_request_id: pendingMap.get(u.id) || null,
      };
    });
  }

  /**
   * GET /users/:id/following — list who user is following
   */
  async getFollowing(targetId: string, currentUserId: string) {
    if (await this.isBlockedBetween(currentUserId, targetId)) {
      throw new NotFoundException('User not found');
    }

    const user = await this.prisma.users.findFirst({
      where: { id: targetId, deleted_at: null },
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

    const [blockedIds, followingRows, pendingRequests] = await Promise.all([
      this.getBlockedIds(currentUserId),
      this.prisma.follows.findMany({
        where: { follower_id: currentUserId },
        select: { following_id: true },
      }),
      this.prisma.follow_requests.findMany({
        where: { follower_id: currentUserId, status: 'pending' },
        select: { id: true, following_id: true },
      }),
    ]);

    const followingSet = new Set(followingRows.map((f) => f.following_id));
    const pendingMap = new Map(pendingRequests.map((r) => [r.following_id, r.id]));

    const follows = await this.prisma.follows.findMany({
      where: {
        follower_id: targetId,
        following_id: { notIn: blockedIds },
        users_follows_following_idTousers: { deleted_at: null },
      },
      take: 100,
      include: {
        users_follows_following_idTousers: {
          select: {
            id: true,
            first_last_name: true,
            bio: true,
            avatar_url: true,
            is_private: true,
            is_online: true,
          },
        },
      },
    });

    return follows.map((f) => {
      const u = f.users_follows_following_idTousers;
      const follow_status =
        u.id === currentUserId
          ? 'self'
          : followingSet.has(u.id)
            ? 'following'
            : pendingMap.has(u.id)
              ? 'pending'
              : 'none';
      return {
        ...u,
        follow_status,
        follow_request_id: pendingMap.get(u.id) || null,
      };
    });
  }

  /**
   * GET /users — list active non-blocked users with current follow status
   */
  async findAll(currentUserId: string) {
    const [blockedIds, following, pendingRequests] = await Promise.all([
      this.getBlockedIds(currentUserId),
      this.prisma.follows.findMany({
        where: { follower_id: currentUserId },
        select: { following_id: true },
      }),
      this.prisma.follow_requests.findMany({
        where: { follower_id: currentUserId, status: 'pending' },
        select: { id: true, following_id: true },
      }),
    ]);

    const followingSet = new Set(following.map((f) => f.following_id));
    const pendingMap = new Map(pendingRequests.map((r) => [r.following_id, r.id]));

    const users = await this.prisma.users.findMany({
      where: {
        deleted_at: null,
        id: { notIn: blockedIds },
      },
      select: this.publicSelect,
      orderBy: { created_at: 'desc' },
      take: 50,
    });

    return users.map((u) => {
      const follow_status = followingSet.has(u.id)
        ? 'following'
        : pendingMap.has(u.id)
          ? 'pending'
          : 'none';
      return {
        ...u,
        follow_status,
        follow_request_id: pendingMap.get(u.id) || null,
      };
    });
  }
}
