import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class FeedService {
  constructor(private prisma: PrismaService) {}

  /**
   * GET /feed — Smart personalized feed
   *
   * Algorithm:
   * 1. Fetch posts from users you follow + your own posts
   * 2. Filter out posts from blocked users (both directions)
   * 3. Respect privacy: exclude 'private' posts (unless yours),
   *    exclude 'friends' posts unless you follow the author
   * 4. Rank by engagement score:  (likes * 2 + comments * 3) / age_in_hours
   * 5. Cursor-based pagination
   */
  async getFeed(userId: string, limit = 20, cursor?: string) {
    // 1. Fetch social graph data in parallel — these are independent queries.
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

    // 2. Fetch posts with privacy filtering.
    // Fetch limit + 10 extra so the in-process ranking has a buffer to work with.
    const rawPosts = await this.prisma.posts.findMany({
      where: {
        user_id: { in: safeUserIds },
        OR: [
          { privacy: 'public' },
          { privacy: 'friends', user_id: { in: followingIds } },
          { privacy: 'private', user_id: userId },
        ],
      },
      orderBy: { created_at: 'desc' },
      take: limit + 10,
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
        _count: {
          select: { comments: true, likes: true },
        },
      },
    });

    const rawCount = rawPosts.length; // record count BEFORE ranking discards posts

    // 3. Check liked + saved status in parallel — independent queries on separate tables.
    const postIds = rawPosts.map((p) => p.id);
    const [likedPosts, savedPosts] = await Promise.all([
      this.prisma.likes.findMany({
        where: { user_id: userId, post_id: { in: postIds } },
        select: { post_id: true },
      }),
      this.prisma.saved_posts.findMany({
        where: { user_id: userId, post_id: { in: postIds } },
        select: { post_id: true },
      }),
    ]);

    const likedSet = new Set(likedPosts.map((l) => l.post_id));
    const savedSet = new Set(savedPosts.map((s) => s.post_id));

    // 4. Rank by engagement score: (likes × 2 + comments × 3) / √age_hours
    const now = Date.now();
    const rankedPosts = rawPosts
      .map((post) => {
        const ageHours = Math.max(1, (now - new Date(post.created_at!).getTime()) / 3600000);
        const engagementScore =
          (post._count.likes * 2 + post._count.comments * 3) / Math.sqrt(ageHours);

        return {
          id: post.id,
          user_id: post.user_id,
          content: post.content,
          image_url: post.image_url,
          privacy: post.privacy,
          likes_count: post.likes_count,
          comments_count: post.comments_count,
          created_at: post.created_at,
          author: post.users,
          engagement: {
            likes: post._count.likes,
            comments: post._count.comments,
            score: Math.round(engagementScore * 100) / 100,
          },
          is_liked: likedSet.has(post.id),
          is_saved: savedSet.has(post.id),
          is_own: post.user_id === userId,
        };
      })
      .sort((a, b) => b.engagement.score - a.engagement.score)
      .slice(0, limit);

    return {
      posts: rankedPosts,
      // has_more is based on the raw (pre-ranking) count relative to limit.
      // If the DB returned more than `limit` rows before we sliced, there are more pages.
      has_more: rawCount > limit,
      next_cursor: rankedPosts.length > 0 ? rankedPosts[rankedPosts.length - 1].id : null,
    };
  }


  /**
   * GET /feed/discover — Discover new content from non-followed users
   * Shows trending public posts from users you DON'T follow.
   */
  async getDiscover(userId: string, limit = 20) {
    // Fetch social graph data in parallel.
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

    // Exclude: me, people I follow, blocked users
    const excludeIds = [...followingIds, userId, ...blockedIds];

    // Get trending public posts from users NOT in my circle.
    // Sorting by denormalized counts is done in the DB — no in-process sort needed.
    const posts = await this.prisma.posts.findMany({
      where: {
        privacy: 'public',
        user_id: { notIn: excludeIds },
      },
      orderBy: [
        { likes_count: 'desc' },
        { comments_count: 'desc' },
        { created_at: 'desc' },
      ],
      take: limit,
      include: {
        users: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            is_online: true,
          },
        },
        _count: {
          select: { comments: true, likes: true },
        },
      },
    });

    // Check like status (single query, no saved-status needed for discover).
    const postIds = posts.map((p) => p.id);
    const likedPosts = await this.prisma.likes.findMany({
      where: { user_id: userId, post_id: { in: postIds } },
      select: { post_id: true },
    });
    const likedSet = new Set(likedPosts.map((l) => l.post_id));

    return posts.map((post) => ({
      id: post.id,
      user_id: post.user_id,
      content: post.content,
      image_url: post.image_url,
      privacy: post.privacy,
      likes_count: post.likes_count,
      comments_count: post.comments_count,
      created_at: post.created_at,
      author: post.users,
      engagement: {
        likes: post._count.likes,
        comments: post._count.comments,
      },
      is_liked: likedSet.has(post.id),
      is_own: false,
    }));
  }
}
