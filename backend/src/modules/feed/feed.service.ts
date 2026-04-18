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
    // 1. Get list of users I follow
    const following = await this.prisma.follows.findMany({
      where: { follower_id: userId },
      select: { following_id: true },
    });
    const followingIds = following.map((f) => f.following_id);

    // Include own posts in the feed
    const feedUserIds = [...followingIds, userId];

    // 2. Get blocked user IDs (both directions)
    const blocked = await this.prisma.blocked_users.findMany({
      where: {
        OR: [{ blocker_id: userId }, { blocked_id: userId }],
      },
      select: { blocker_id: true, blocked_id: true },
    });
    const blockedIds = new Set(
      blocked.flatMap((b) => [b.blocker_id, b.blocked_id]).filter((id) => id !== userId),
    );

    // Remove blocked users from feed sources
    const safeUserIds = feedUserIds.filter((id) => !blockedIds.has(id));

    // 3. Fetch posts with privacy filtering
    const posts = await this.prisma.posts.findMany({
      where: {
        user_id: { in: safeUserIds },
        OR: [
          { privacy: 'public' },
          { privacy: 'friends', user_id: { in: followingIds } },
          { privacy: 'private', user_id: userId }, // Only own private posts
        ],
      },
      orderBy: { created_at: 'desc' },
      take: limit + 10, // Fetch extra for ranking buffer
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

    // 4. Check which posts the current user has liked
    const postIds = posts.map((p) => p.id);
    const likedPosts = await this.prisma.likes.findMany({
      where: { user_id: userId, post_id: { in: postIds } },
      select: { post_id: true },
    });
    const likedSet = new Set(likedPosts.map((l) => l.post_id));

    // 5. Check which posts the current user has saved
    const savedPosts = await this.prisma.saved_posts.findMany({
      where: { user_id: userId, post_id: { in: postIds } },
      select: { post_id: true },
    });
    const savedSet = new Set(savedPosts.map((s) => s.post_id));

    // 6. Rank by engagement score
    const now = Date.now();
    const rankedPosts = posts
      .map((post) => {
        const ageHours = Math.max(1, (now - new Date(post.created_at!).getTime()) / 3600000);
        const engagementScore =
          ((post._count.likes * 2 + post._count.comments * 3) / Math.sqrt(ageHours));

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
      has_more: posts.length > limit,
      next_cursor: rankedPosts.length > 0 ? rankedPosts[rankedPosts.length - 1].id : null,
    };
  }

  /**
   * GET /feed/discover — Discover new content from non-followed users
   * Shows trending public posts from users you DON'T follow.
   */
  async getDiscover(userId: string, limit = 20) {
    // Get users I follow
    const following = await this.prisma.follows.findMany({
      where: { follower_id: userId },
      select: { following_id: true },
    });
    const followingIds = following.map((f) => f.following_id);

    // Get blocked users
    const blocked = await this.prisma.blocked_users.findMany({
      where: {
        OR: [{ blocker_id: userId }, { blocked_id: userId }],
      },
      select: { blocker_id: true, blocked_id: true },
    });
    const blockedIds = blocked
      .flatMap((b) => [b.blocker_id, b.blocked_id])
      .filter((id) => id !== userId);

    // Exclude: me, people I follow, blocked users
    const excludeIds = [...followingIds, userId, ...blockedIds];

    // Get trending public posts from users NOT in my circle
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

    // Check like/save status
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
