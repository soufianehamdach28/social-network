import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class PostsService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    @InjectQueue('feed-updates') private feedQueue: Queue,
  ) {}

  private readonly postInclude = {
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
    const likedPosts =
      postIds.length > 0
        ? await this.prisma.likes.findMany({
            where: { user_id: currentUserId, post_id: { in: postIds } },
            select: { post_id: true },
          })
        : [];
    const likedSet = new Set(likedPosts.map((l) => l.post_id));

    return posts.map((p) => ({
      ...p,
      is_liked: likedSet.has(p.id),
    }));
  }

  async findOne(postId: string, currentUserId: string) {
    const post = await this.assertCanViewPost(postId, currentUserId);

    const liked = await this.prisma.likes.findUnique({
      where: {
        user_id_post_id: {
          user_id: currentUserId,
          post_id: postId,
        },
      },
    });

    const { is_private: _priv, deleted_at: _del, ...safeUser } = post.users!;
    return { ...post, users: safeUser, is_liked: !!liked };
  }

  async update(postId: string, currentUserId: string, dto: UpdatePostDto) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.user_id !== currentUserId) {
      throw new ForbiddenException('You can only edit your own posts');
    }

    return this.prisma.posts.update({
      where: { id: postId },
      data: dto,
      include: this.postInclude,
    });
  }

  async remove(postId: string, currentUserId: string) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.user_id !== currentUserId) {
      throw new ForbiddenException('You can only delete your own posts');
    }

    await this.prisma.posts.delete({ where: { id: postId } });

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

    await this.feedQueue.add('feed-update', {
      userId,
      action: 'reaction',
    });

    return { message: 'Post liked' };
  }

  async unlikePost(postId: string, userId: string) {
    await this.assertCanViewPost(postId, userId);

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

    return { message: 'Post saved' };
  }

  async unsavePost(postId: string, userId: string) {
    await this.prisma.saved_posts.deleteMany({
      where: { user_id: userId, post_id: postId },
    });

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

    return savedPosts
      .filter((sp) => {
        const p = sp.posts;
        if (!p || !p.users || p.users.deleted_at) return false;
        if (p.user_id === userId) return true;
        if (blockedSet.has(p.user_id!)) return false;
        if (p.privacy === 'private') return false;
        if ((p.privacy === 'friends' || p.users.is_private) && !followingSet.has(p.user_id!)) {
          return false;
        }
        return true;
      })
      .map((sp) => {
        const { is_private: _priv, deleted_at: _del, ...safeUser } = sp.posts.users!;
        return {
          saved_at: sp.created_at,
          ...sp.posts,
          users: safeUser,
        };
      });
  }
}
