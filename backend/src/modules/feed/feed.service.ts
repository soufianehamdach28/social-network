import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CacheService } from '../cache/cache.service';

@Injectable()
export class FeedService {
  constructor(
    private prisma: PrismaService,
    @Optional() private cache?: CacheService,
  ) {}

  private clampLimit(limit: number, fallback = 20, max = 50): number {
    if (!Number.isFinite(limit) || limit < 1) return fallback;
    return Math.min(Math.trunc(limit), max);
  }

  /**
   * GET /feed — Smart personalized feed
   */
  async getFeed(userId: string, limit = 20, cursor?: string) {
    const safeLimit = this.clampLimit(limit, 20, 50);
    const cacheKey = `feed:${userId}:${safeLimit}:${cursor || 'first'}`;

    const compute = async () => {

    const [following, blocked] = await Promise.all([
      this.prisma.follows.findMany({
        where: { follower_id: userId },
        select: { following_id: true },
      }),
      this.prisma.blocked_users.findMany({
        where: {
          OR: [{ blocker_id: userId }, { blocked_id: userId }],
        },
        select: { blocker_id: true, blocked_id: true },
      }),
    ]);

    const followingIds = following.map((f) => f.following_id);
    const feedUserIds = [...followingIds, userId];

    const blockedIds = new Set(
      blocked.flatMap((b) => [b.blocker_id, b.blocked_id]).filter((id) => id !== userId),
    );
    const safeUserIds = feedUserIds.filter((id) => !blockedIds.has(id));

    // Fetch exact page + 1 sentinel row ordered chronologically for stable cursor pagination
    const rawPosts = await this.prisma.posts.findMany({
      where: {
        user_id: { in: safeUserIds },
        users: {
          deleted_at: null,
          OR: [{ id: userId }, { is_shadow_banned: false }],
        },
        OR: [
          { privacy: 'public' },
          { privacy: 'friends', user_id: { in: [...followingIds, userId] } },
          { privacy: 'private', user_id: userId },
        ],
      },
      orderBy: { created_at: 'desc' },
      take: safeLimit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        users: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            is_online: true,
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

    const hasMore = rawPosts.length > safeLimit;
    const pagePosts = hasMore ? rawPosts.slice(0, safeLimit) : rawPosts;
    // Cursor is derived from chronological order BEFORE engagement re-ranking so pages never duplicate/skip
    const nextCursor = pagePosts.length > 0 ? pagePosts[pagePosts.length - 1].id : null;

    const postIds = pagePosts.map((p) => p.id);
    const [likedPosts, savedPosts, repostedPosts] =
      postIds.length > 0
        ? await Promise.all([
            this.prisma.likes.findMany({
              where: { user_id: userId, post_id: { in: postIds } },
              select: { post_id: true },
            }),
            this.prisma.saved_posts.findMany({
              where: { user_id: userId, post_id: { in: postIds } },
              select: { post_id: true },
            }),
            this.prisma.posts.findMany({
              where: { user_id: userId, repost_of_id: { in: postIds } },
              select: { repost_of_id: true },
            }),
          ])
        : [[], [], []];

    const likedSet = new Set(likedPosts.map((l) => l.post_id));
    const savedSet = new Set(savedPosts.map((s) => s.post_id));
    const repostedSet = new Set(
      repostedPosts.map((r) => r.repost_of_id).filter((id): id is string => Boolean(id)),
    );

    // Rank this chronological window by engagement score: (likes × 2 + comments × 3) / √age_hours
    const now = Date.now();
    const rankedPosts = pagePosts
      .map((post) => {
        const ageHours = Math.max(1, (now - new Date(post.created_at!).getTime()) / 3600000);
        const engagementScore =
          (post._count.likes * 2 + post._count.comments * 3 + post._count.reposts * 2) /
          Math.sqrt(ageHours);

        return {
          id: post.id,
          user_id: post.user_id,
          content: post.content,
          image_url: post.image_url,
          privacy: post.privacy,
          repost_of_id: post.repost_of_id,
          repost_of: post.repost_of,
          likes_count: post.likes_count,
          comments_count: post.comments_count,
          created_at: post.created_at,
          author: post.users,
          users: post.users,
          engagement: {
            likes: post._count.likes,
            comments: post._count.comments,
            reposts: post._count.reposts,
            saves: post._count.saved_posts,
            views: post._count.post_views,
            score: Math.round(engagementScore * 100) / 100,
          },
          views_count: post._count.post_views,
          saves_count: post._count.saved_posts,
          is_liked: likedSet.has(post.id),
          is_saved: savedSet.has(post.id),
          is_reposted: repostedSet.has(post.id),
          is_own: post.user_id === userId,
        };
      })
      .sort((a, b) => b.engagement.score - a.engagement.score);

    return {
      posts: rankedPosts,
      has_more: hasMore,
      next_cursor: nextCursor,
    };
    };

    return this.cache ? this.cache.getOrSet(cacheKey, 45, compute) : compute();
  }

  /**
   * GET /feed/discover — Trending public posts from public, non-shadow-banned users you don't follow
   */
  async getDiscover(userId: string, limit = 20) {
    const safeLimit = this.clampLimit(limit, 20, 50);
    const cacheKey = `discover:${userId}:${safeLimit}`;

    const compute = async () => {

    const [following, blocked] = await Promise.all([
      this.prisma.follows.findMany({
        where: { follower_id: userId },
        select: { following_id: true },
      }),
      this.prisma.blocked_users.findMany({
        where: {
          OR: [{ blocker_id: userId }, { blocked_id: userId }],
        },
        select: { blocker_id: true, blocked_id: true },
      }),
    ]);

    const followingIds = following.map((f) => f.following_id);
    const blockedIds = blocked
      .flatMap((b) => [b.blocker_id, b.blocked_id])
      .filter((id) => id !== userId);

    const excludeIds = [...followingIds, userId, ...blockedIds];

    const posts = await this.prisma.posts.findMany({
      where: {
        privacy: 'public',
        user_id: { notIn: excludeIds },
        users: {
          is_private: false,
          is_shadow_banned: false,
          deleted_at: null,
        },
      },
      orderBy: [
        { likes_count: 'desc' },
        { comments_count: 'desc' },
        { created_at: 'desc' },
      ],
      take: safeLimit,
      include: {
        users: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            is_online: true,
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
              where: { user_id: userId, post_id: { in: postIds } },
              select: { post_id: true },
            }),
            this.prisma.saved_posts.findMany({
              where: { user_id: userId, post_id: { in: postIds } },
              select: { post_id: true },
            }),
            this.prisma.posts.findMany({
              where: { user_id: userId, repost_of_id: { in: postIds } },
              select: { repost_of_id: true },
            }),
          ])
        : [[], [], []];
    const likedSet = new Set(likedPosts.map((l) => l.post_id));
    const savedSet = new Set(savedPosts.map((s) => s.post_id));
    const repostedSet = new Set(
      repostedPosts.map((r) => r.repost_of_id).filter((id): id is string => Boolean(id)),
    );

    return posts.map((post) => ({
      id: post.id,
      user_id: post.user_id,
      content: post.content,
      image_url: post.image_url,
      privacy: post.privacy,
      repost_of_id: post.repost_of_id,
      repost_of: post.repost_of,
      likes_count: post.likes_count,
      comments_count: post.comments_count,
      created_at: post.created_at,
      author: post.users,
      users: post.users,
      engagement: {
        likes: post._count.likes,
        comments: post._count.comments,
        reposts: post._count.reposts,
        saves: post._count.saved_posts,
        views: post._count.post_views,
      },
      views_count: post._count.post_views,
      saves_count: post._count.saved_posts,
      is_liked: likedSet.has(post.id),
      is_saved: savedSet.has(post.id),
      is_reposted: repostedSet.has(post.id),
      is_own: false,
    }));
    };

    return this.cache ? this.cache.getOrSet(cacheKey, 60, compute) : compute();
  }
}
