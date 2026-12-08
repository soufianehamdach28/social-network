import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CacheService } from '../cache/cache.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { RepostPostDto } from './dto/repost-post.dto';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class PostsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    @InjectQueue('feed-updates') private feedQueue: Queue,
    @Optional() private cache?: CacheService,
  ) {}

  private readonly postInclude = {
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
  };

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
   * Shared visibility & authorization check for any post read or interaction.
   */
  private async assertCanViewPost(postId: string, viewerId: string) {
    const post = await this.prisma.posts.findUnique({
      where: { id: postId },
      include: {
        ...this.postInclude,
        users: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            is_private: true,
            deleted_at: true,
          },
        },
      },
    });

    if (!post || !post.users || post.users.deleted_at) {
      throw new NotFoundException('Post not found');
    }

    if (post.user_id === viewerId) {
      return post;
    }

    // Check bidirectional block
    const blocked = await this.prisma.blocked_users.findFirst({
      where: {
        OR: [
          { blocker_id: viewerId, blocked_id: post.user_id! },
          { blocker_id: post.user_id!, blocked_id: viewerId },
        ],
      },
      select: { blocker_id: true },
    });
    if (blocked) {
      throw new NotFoundException('Post not found');
    }

    if (post.privacy === 'private') {
      throw new ForbiddenException('This post is private');
    }

    const needsFollow = post.privacy === 'friends' || !!post.users.is_private;
    if (needsFollow) {
      const isFollowing = await this.prisma.follows.findUnique({
        where: {
          follower_id_following_id: {
            follower_id: viewerId,
            following_id: post.user_id!,
          },
        },
      });
      if (!isFollowing) {
        throw new ForbiddenException(
          post.users.is_private
            ? 'This account is private'
            : 'This post is only visible to friends',
        );
      }
    }

    return post;
  }

  // ─── POSTS CRUD ───────────────────────────────────────

  async create(userId: string, dto: CreatePostDto) {
    const trimmedContent = (dto.content || '').trim();
    const imageUrl = dto.image_url?.trim() || null;

    if (!trimmedContent && !imageUrl) {
      throw new BadRequestException('Post must include text or media');
    }

    const post = await this.prisma.posts.create({
      data: {
        user_id: userId,
        content: trimmedContent,
        image_url: imageUrl,
        privacy: dto.privacy || 'public',
      },
      include: this.postInclude,
    });

    await this.cache?.invalidateMany([
      'feed:*',
      'discover:*',
      `user-posts:${userId}:*`,
      `profile:${userId}:*`,
    ]);

    await this.feedQueue.add('feed-update', {
      userId,
      action: 'new_post',
    });

    return { ...post, is_liked: false };
  }

  async findAll(currentUserId: string) {
    const blockedIds = await this.getBlockedIds(currentUserId);

    const posts = await this.prisma.posts.findMany({
      where: {
        privacy: 'public',
        user_id: { notIn: blockedIds },
        users: {
          is_private: false,
          is_shadow_banned: false,
          deleted_at: null,
        },
      },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: this.postInclude,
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
  }

  async findOne(postId: string, currentUserId: string) {
    const post = await this.assertCanViewPost(postId, currentUserId);

    const [liked, saved, reposted] = await Promise.all([
      this.prisma.likes.findUnique({
        where: {
          user_id_post_id: {
            user_id: currentUserId,
            post_id: postId,
          },
        },
      }),
      this.prisma.saved_posts.findUnique({
        where: {
          user_id_post_id: {
            user_id: currentUserId,
            post_id: postId,
          },
        },
      }),
      this.prisma.posts.findFirst({
        where: {
          user_id: currentUserId,
          repost_of_id: postId,
        },
        select: { id: true },
      }),
    ]);

    const { is_private: _priv, deleted_at: _del, ...safeUser } = post.users!;
    return {
      ...post,
      users: safeUser,
      is_liked: !!liked,
      is_saved: !!saved,
      is_reposted: !!reposted,
    };
  }

  /**
   * GET /posts/:id/public — unauthenticated public post preview (for shared links & Open Graph metadata)
   */
  async findOnePublic(postId: string) {
    const cacheKey = `public-post:${postId}`;

    const compute = async () => {
      const post = await this.prisma.posts.findUnique({
        where: { id: postId },
        include: {
          users: {
            select: {
              id: true,
              first_last_name: true,
              avatar_url: true,
              bio: true,
              is_private: true,
              is_shadow_banned: true,
              deleted_at: true,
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
                  is_private: true,
                  is_shadow_banned: true,
                  deleted_at: true,
                },
              },
            },
          },
          _count: {
            select: {
              comments: true,
              likes: true,
              reposts: true,
              post_views: true,
              saved_posts: true,
            },
          },
        },
      });

      if (!post || !post.users || post.users.deleted_at || post.users.is_shadow_banned) {
        throw new NotFoundException('Post not found');
      }

      if (post.privacy !== 'public' || post.users.is_private) {
        throw new ForbiddenException('Log in to view this post');
      }

      const safeRepostOf =
        post.repost_of &&
        post.repost_of.privacy === 'public' &&
        post.repost_of.users &&
        !post.repost_of.users.deleted_at &&
        !post.repost_of.users.is_private &&
        !post.repost_of.users.is_shadow_banned
          ? {
              id: post.repost_of.id,
              user_id: post.repost_of.user_id,
              content: post.repost_of.content,
              image_url: post.repost_of.image_url,
              privacy: post.repost_of.privacy,
              created_at: post.repost_of.created_at,
              users: {
                id: post.repost_of.users.id,
                first_last_name: post.repost_of.users.first_last_name,
                avatar_url: post.repost_of.users.avatar_url,
              },
            }
          : null;

      const commentsPreview = await this.prisma.comments.findMany({
        where: {
          post_id: postId,
          parent_id: null,
          users: {
            deleted_at: null,
            is_shadow_banned: false,
          },
        },
        orderBy: { created_at: 'asc' },
        take: 3,
        include: {
          users: {
            select: {
              id: true,
              first_last_name: true,
              avatar_url: true,
            },
          },
        },
      });

      const totalComments = post._count.comments;

      return {
        id: post.id,
        user_id: post.user_id,
        content: post.content || '',
        image_url: post.image_url || null,
        privacy: post.privacy,
        created_at: post.created_at,
        repost_of_id: safeRepostOf ? safeRepostOf.id : null,
        repost_of: safeRepostOf,
        author: {
          id: post.users.id,
          first_last_name: post.users.first_last_name,
          avatar_url: post.users.avatar_url,
          bio: post.users.bio,
        },
        counts: {
          likes: post._count.likes,
          comments: totalComments,
          reposts: post._count.reposts,
          saves: post._count.saved_posts,
          views: post._count.post_views,
        },
        comments_preview: commentsPreview.map((c) => ({
          id: c.id,
          content: c.content,
          created_at: c.created_at,
          author: c.users
            ? {
                id: c.users.id,
                first_last_name: c.users.first_last_name,
                avatar_url: c.users.avatar_url,
              }
            : null,
        })),
        has_more_comments: totalComments > commentsPreview.length,
      };
    };

    return this.cache ? this.cache.getOrSet(cacheKey, 60, compute) : compute();
  }

  /**
   * POST /posts/:id/repost — Repost or quote-repost any visible post (own, friend's, or public)
   */
  async repost(postId: string, userId: string, dto: RepostPostDto) {
    const target = await this.assertCanViewPost(postId, userId);

    // If reposting a plain captionless repost, unwrap cleanly to its root original post
    let originalId = target.id;
    let originalAuthorId = target.user_id;
    if (target.repost_of_id && !target.content?.trim()) {
      const root = await this.prisma.posts.findUnique({
        where: { id: target.repost_of_id },
        select: { id: true, user_id: true },
      });
      if (root) {
        originalId = root.id;
        originalAuthorId = root.user_id;
      }
    }

    const customCaption = (dto.content || '').trim();
    const privacy = dto.privacy || 'public';

    const created = await this.prisma.posts.create({
      data: {
        user_id: userId,
        content: customCaption,
        privacy,
        repost_of_id: originalId,
      },
      include: this.postInclude,
    });

    if (originalAuthorId && originalAuthorId !== userId) {
      await this.notifications.send(originalAuthorId, 'repost', originalId, userId);
    }

    await this.cache?.invalidateMany([
      'feed:*',
      'discover:*',
      `user-posts:${userId}:*`,
      `profile:${userId}:*`,
      ...(originalAuthorId ? [`user-posts:${originalAuthorId}:*`] : []),
    ]);

    await this.feedQueue.add('feed-update', {
      userId,
      action: 'new_post',
    });

    return {
      ...created,
      is_liked: false,
      is_saved: false,
      is_reposted: false,
    };
  }

  /**
   * POST /posts/:id/view — record 1 unique view per (user, post)
   */
  async recordView(postId: string, userId: string) {
    await this.assertCanViewPost(postId, userId);

    await this.prisma.post_views.createMany({
      data: [{ user_id: userId, post_id: postId }],
      skipDuplicates: true,
    });

    const viewsCount = await this.prisma.post_views.count({
      where: { post_id: postId },
    });

    return {
      post_id: postId,
      views_count: viewsCount,
    };
  }

  /**
   * POST /posts/views — batch-record unique views (1 view per user per post)
   */
  async recordViews(postIds: string[], userId: string) {
    const uniqueIds = Array.from(new Set(postIds)).slice(0, 50);
    if (uniqueIds.length === 0) return { views: {} };

    const [blockedIds, following, candidatePosts] = await Promise.all([
      this.getBlockedIds(userId),
      this.prisma.follows.findMany({
        where: { follower_id: userId },
        select: { following_id: true },
      }),
      this.prisma.posts.findMany({
        where: { id: { in: uniqueIds } },
        select: {
          id: true,
          user_id: true,
          privacy: true,
          users: { select: { is_private: true, deleted_at: true } },
        },
      }),
    ]);

    const blockedSet = new Set(blockedIds);
    const followingSet = new Set(following.map((f) => f.following_id));

    const viewableIds = candidatePosts
      .filter((p) => {
        if (!p.users || p.users.deleted_at) return false;
        if (p.user_id === userId) return true;
        if (p.user_id && blockedSet.has(p.user_id)) return false;
        if (p.privacy === 'private') return false;
        if (
          (p.privacy === 'friends' || p.users.is_private) &&
          (!p.user_id || !followingSet.has(p.user_id))
        ) {
          return false;
        }
        return true;
      })
      .map((p) => p.id);

    if (viewableIds.length > 0) {
      await this.prisma.post_views.createMany({
        data: viewableIds.map((postId) => ({ user_id: userId, post_id: postId })),
        skipDuplicates: true,
      });
    }

    const grouped =
      viewableIds.length > 0
        ? await this.prisma.post_views.groupBy({
            by: ['post_id'],
            where: { post_id: { in: viewableIds } },
            _count: { user_id: true },
          })
        : [];

    const views: Record<string, number> = {};
    for (const row of grouped) {
      views[row.post_id] = row._count.user_id;
    }

    return { views };
  }

  async update(postId: string, currentUserId: string, dto: UpdatePostDto) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.user_id !== currentUserId) {
      throw new ForbiddenException('You can only edit your own posts');
    }

    const updated = await this.prisma.posts.update({
      where: { id: postId },
      data: dto,
      include: this.postInclude,
    });
    await this.cache?.invalidateMany([
      'feed:*',
      'discover:*',
      `user-posts:${currentUserId}:*`,
      `public-post:${postId}`,
    ]);
    return updated;
  }

  async remove(postId: string, currentUserId: string) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.user_id !== currentUserId) {
      throw new ForbiddenException('You can only delete your own posts');
    }

    await this.prisma.posts.delete({ where: { id: postId } });

    await this.cache?.invalidateMany([
      'feed:*',
      'discover:*',
      `user-posts:${currentUserId}:*`,
      `profile:${currentUserId}:*`,
      `public-post:${postId}`,
    ]);

    await this.feedQueue.add('feed-update', {
      userId: currentUserId,
      action: 'delete_post',
    });

    return { message: 'Post deleted successfully' };
  }

  // ─── LIKES ────────────────────────────────────────────

  async likePost(postId: string, userId: string) {
    const post = await this.assertCanViewPost(postId, userId);

    const existingLike = await this.prisma.likes.findUnique({
      where: { user_id_post_id: { user_id: userId, post_id: postId } },
    });

    if (existingLike) {
      return { message: 'Post already liked' };
    }

    await this.prisma.$transaction([
      this.prisma.likes.create({ data: { user_id: userId, post_id: postId } }),
      this.prisma.posts.update({
        where: { id: postId },
        data: { likes_count: { increment: 1 } },
      }),
    ]);

    if (post.user_id && post.user_id !== userId) {
      await this.notifications.send(post.user_id, 'like', postId, userId);
    }

    await this.cache?.invalidateMany([
      `feed:${userId}:*`,
      `discover:${userId}:*`,
      `public-post:${postId}`,
      ...(post.user_id ? [`user-posts:${post.user_id}:*`] : []),
    ]);

    await this.feedQueue.add('feed-update', {
      userId,
      action: 'reaction',
    });

    return { message: 'Post liked' };
  }

  async unlikePost(postId: string, userId: string) {
    const post = await this.assertCanViewPost(postId, userId);

    await this.prisma.$transaction(async (tx) => {
      const deleted = await tx.likes.deleteMany({
        where: { user_id: userId, post_id: postId },
      });

      if (deleted.count > 0) {
        await tx.$executeRaw`
          UPDATE posts
          SET likes_count = GREATEST(COALESCE(likes_count, 0) - 1, 0)
          WHERE id = ${postId}::uuid
        `;
      }
    });

    await this.cache?.invalidateMany([
      `feed:${userId}:*`,
      `discover:${userId}:*`,
      `public-post:${postId}`,
      ...(post.user_id ? [`user-posts:${post.user_id}:*`] : []),
    ]);

    return { message: 'Post unliked' };
  }

  // ─── COMMENTS ─────────────────────────────────────────

  async getComments(postId: string, currentUserId: string) {
    await this.assertCanViewPost(postId, currentUserId);
    const blockedIds = await this.getBlockedIds(currentUserId);

    return this.prisma.comments.findMany({
      where: {
        post_id: postId,
        parent_id: null,
        user_id: { notIn: blockedIds },
      },
      orderBy: { created_at: 'asc' },
      take: 100,
      include: {
        users: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
          },
        },
        other_comments: {
          where: { user_id: { notIn: blockedIds } },
          orderBy: { created_at: 'asc' },
          include: {
            users: {
              select: {
                id: true,
                first_last_name: true,
                avatar_url: true,
              },
            },
          },
        },
      },
    });
  }

  async addComment(postId: string, userId: string, dto: CreateCommentDto) {
    const post = await this.assertCanViewPost(postId, userId);

    if (dto.parent_id) {
      const parent = await this.prisma.comments.findUnique({
        where: { id: dto.parent_id },
        select: { id: true, post_id: true },
      });
      if (!parent || parent.post_id !== postId) {
        throw new BadRequestException('Parent comment does not belong to this post');
      }
    }

    const comment = await this.prisma.$transaction(async (tx) => {
      const created = await tx.comments.create({
        data: {
          post_id: postId,
          user_id: userId,
          content: dto.content.trim(),
          parent_id: dto.parent_id || null,
        },
        include: {
          users: {
            select: {
              id: true,
              first_last_name: true,
              avatar_url: true,
            },
          },
        },
      });

      await tx.posts.update({
        where: { id: postId },
        data: { comments_count: { increment: 1 } },
      });

      return created;
    });

    if (post.user_id && post.user_id !== userId) {
      await this.notifications.send(post.user_id, 'comment', postId, userId);
    }

    await this.cache?.invalidateMany([
      `feed:${userId}:*`,
      `discover:${userId}:*`,
      `public-post:${postId}`,
      ...(post.user_id ? [`user-posts:${post.user_id}:*`] : []),
    ]);

    return comment;
  }

  async removeComment(commentId: string, userId: string) {
    const comment = await this.prisma.comments.findUnique({ where: { id: commentId } });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.user_id !== userId) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    await this.prisma.$transaction(async (tx) => {
      // Delete comment (ON DELETE CASCADE removes nested replies)
      await tx.comments.delete({ where: { id: commentId } });

      if (comment.post_id) {
        // Recompute exact remaining comments count so cascaded reply deletions never drift
        const remaining = await tx.comments.count({
          where: { post_id: comment.post_id },
        });
        await tx.posts.update({
          where: { id: comment.post_id },
          data: { comments_count: remaining },
        });
      }
    });

    if (comment.post_id) {
      await this.cache?.invalidateMany([`public-post:${comment.post_id}`]);
    }

    return { message: 'Comment deleted' };
  }

  // ─── SAVED POSTS ──────────────────────────────────────

  async savePost(postId: string, userId: string) {
    await this.assertCanViewPost(postId, userId);

    await this.prisma.saved_posts.upsert({
      where: {
        user_id_post_id: { user_id: userId, post_id: postId },
      },
      create: { user_id: userId, post_id: postId },
      update: {},
    });

    await this.cache?.invalidateMany([
      `feed:${userId}:*`,
      `discover:${userId}:*`,
      `profile:${userId}:v:${userId}`,
      `user-posts:*:v:${userId}`,
    ]);

    return { message: 'Post saved' };
  }

  async unsavePost(postId: string, userId: string) {
    await this.prisma.saved_posts.deleteMany({
      where: { user_id: userId, post_id: postId },
    });

    await this.cache?.invalidateMany([
      `feed:${userId}:*`,
      `discover:${userId}:*`,
      `profile:${userId}:v:${userId}`,
      `user-posts:*:v:${userId}`,
    ]);

    return { message: 'Post unsaved' };
  }

  async getSavedPosts(userId: string) {
    const [blockedIds, following] = await Promise.all([
      this.getBlockedIds(userId),
      this.prisma.follows.findMany({
        where: { follower_id: userId },
        select: { following_id: true },
      }),
    ]);
    const blockedSet = new Set(blockedIds);
    const followingSet = new Set(following.map((f) => f.following_id));

    const savedPosts = await this.prisma.saved_posts.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: {
        posts: {
          include: {
            ...this.postInclude,
            users: {
              select: {
                id: true,
                first_last_name: true,
                avatar_url: true,
                is_private: true,
                deleted_at: true,
              },
            },
          },
        },
      },
    });

    const visibleSaved = savedPosts.filter((sp) => {
      const p = sp.posts;
      if (!p || !p.users || p.users.deleted_at) return false;
      if (p.user_id === userId) return true;
      if (blockedSet.has(p.user_id!)) return false;
      if (p.privacy === 'private') return false;
      if ((p.privacy === 'friends' || p.users.is_private) && !followingSet.has(p.user_id!)) {
        return false;
      }
      return true;
    });

    const visibleIds = visibleSaved.map((sp) => sp.posts.id);
    const [likedPosts, repostedPosts] =
      visibleIds.length > 0
        ? await Promise.all([
            this.prisma.likes.findMany({
              where: { user_id: userId, post_id: { in: visibleIds } },
              select: { post_id: true },
            }),
            this.prisma.posts.findMany({
              where: { user_id: userId, repost_of_id: { in: visibleIds } },
              select: { repost_of_id: true },
            }),
          ])
        : [[], []];
    const likedSet = new Set(likedPosts.map((l) => l.post_id));
    const repostedSet = new Set(
      repostedPosts.map((r) => r.repost_of_id).filter((id): id is string => Boolean(id)),
    );

    return visibleSaved.map((sp) => {
      const { is_private: _priv, deleted_at: _del, ...safeUser } = sp.posts.users!;
      return {
        saved_at: sp.created_at,
        ...sp.posts,
        users: safeUser,
        is_liked: likedSet.has(sp.posts.id),
        is_saved: true,
        is_reposted: repostedSet.has(sp.posts.id),
      };
    });
  }
}
