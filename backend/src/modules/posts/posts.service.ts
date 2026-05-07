import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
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

  // Reusable include for post queries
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

  // ─── POSTS CRUD ───────────────────────────────────────

  /**
   * POST /posts — create a new post
   */
  async create(userId: string, dto: CreatePostDto) {
    const post = await this.prisma.posts.create({
      data: {
        user_id: userId,
        content: dto.content,
        image_url: dto.image_url || null,
        privacy: dto.privacy || 'public',
      },
      include: this.postInclude,
    });

    await this.feedQueue.add('feed-update', {
      userId,
      action: 'new_post',
    });

    return post;
  }

  /**
   * GET /posts — list all public posts (feed placeholder)
   */
  async findAll() {
    return this.prisma.posts.findMany({
      where: { privacy: 'public' },
      orderBy: { created_at: 'desc' },
      include: this.postInclude,
    });
  }

  /**
   * GET /posts/:id — get single post (respect privacy)
   */
  async findOne(postId: string, currentUserId: string) {
    const post = await this.prisma.posts.findUnique({
      where: { id: postId },
      include: this.postInclude,
    });

    if (!post) throw new NotFoundException('Post not found');

    // Check privacy: if private, only author can see
    if (post.privacy === 'private' && post.user_id !== currentUserId) {
      throw new ForbiddenException('This post is private');
    }

    // If friends-only, check if current user follows the author
    if (post.privacy === 'friends' && post.user_id !== currentUserId) {
      const isFollowing = await this.prisma.follows.findUnique({
        where: {
          follower_id_following_id: {
            follower_id: currentUserId,
            following_id: post.user_id!,
          },
        },
      });
      if (!isFollowing) throw new ForbiddenException('This post is only visible to friends');
    }

    // Check if current user liked this post
    const liked = await this.prisma.likes.findUnique({
      where: {
        user_id_post_id: {
          user_id: currentUserId,
          post_id: postId,
        },
      },
    });

    return { ...post, is_liked: !!liked };
  }

  /**
   * PATCH /posts/:id — edit own post
   */
  async update(postId: string, currentUserId: string, dto: UpdatePostDto) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.user_id !== currentUserId) throw new ForbiddenException('You can only edit your own posts');

    return this.prisma.posts.update({
      where: { id: postId },
      data: dto,
      include: this.postInclude,
    });
  }

  /**
   * DELETE /posts/:id — delete own post
   */
  async remove(postId: string, currentUserId: string) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.user_id !== currentUserId) throw new ForbiddenException('You can only delete your own posts');

    await this.prisma.posts.delete({ where: { id: postId } });
    return { message: 'Post deleted successfully' };
  }

  // ─── LIKES ────────────────────────────────────────────

  /**
   * POST /posts/:id/like — like a post
   */
  async likePost(postId: string, userId: string) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');

    // Check if the user has already liked this post BEFORE upserting.
    // The upsert itself is always a no-op on the update branch, so we cannot
    // rely on its return value to detect whether a new row was created.
    const existingLike = await this.prisma.likes.findUnique({
      where: { user_id_post_id: { user_id: userId, post_id: postId } },
    });

    if (existingLike) {
      // Already liked — do nothing, keep the count accurate.
      return { message: 'Post already liked' };
    }

    // Create the like row and increment the counter atomically in a transaction.
    await this.prisma.$transaction([
      this.prisma.likes.create({ data: { user_id: userId, post_id: postId } }),
      this.prisma.posts.update({
        where: { id: postId },
        data: { likes_count: { increment: 1 } },
      }),
    ]);

    // 🔔 Notify post author (skip if liking own post)
    if (post.user_id && post.user_id !== userId) {
      await this.notifications.send(post.user_id, 'like', postId, userId);
    }

    await this.feedQueue.add('feed-update', {
      userId,
      action: 'reaction',
    });

    return { message: 'Post liked' };
  }


  /**
   * DELETE /posts/:id/like — unlike a post
   */
  async unlikePost(postId: string, userId: string) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');

    // Try to delete the like
    try {
      await this.prisma.likes.delete({
        where: {
          user_id_post_id: { user_id: userId, post_id: postId },
        },
      });

      // Decrement likes_count (floor at 0)
      await this.prisma.posts.update({
        where: { id: postId },
        data: { likes_count: { decrement: 1 } },
      });
    } catch {
      // Like didn't exist, no-op
    }

    return { message: 'Post unliked' };
  }

  // ─── COMMENTS ─────────────────────────────────────────

  /**
   * GET /posts/:id/comments — fetch threaded comments
   */
  async getComments(postId: string) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');

    // Get top-level comments with their replies
    return this.prisma.comments.findMany({
      where: { post_id: postId, parent_id: null },
      orderBy: { created_at: 'asc' },
      include: {
        users: {
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
          },
        },
        other_comments: {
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

  /**
   * POST /posts/:id/comments — add a comment (with optional parent_id for threads)
   */
  async addComment(postId: string, userId: string, dto: CreateCommentDto) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');

    const comment = await this.prisma.comments.create({
      data: {
        post_id: postId,
        user_id: userId,
        content: dto.content,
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

    // Increment comments_count
    await this.prisma.posts.update({
      where: { id: postId },
      data: { comments_count: { increment: 1 } },
    });

    // 🔔 Notify post author (skip if commenting on own post)
    if (post.user_id && post.user_id !== userId) {
      await this.notifications.send(post.user_id, 'comment', postId, userId);
    }

    return comment;
  }

  /**
   * DELETE /comments/:id — delete own comment
   */
  async removeComment(commentId: string, userId: string) {
    const comment = await this.prisma.comments.findUnique({ where: { id: commentId } });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.user_id !== userId) throw new ForbiddenException('You can only delete your own comments');

    await this.prisma.comments.delete({ where: { id: commentId } });

    // Decrement comments_count on the post
    if (comment.post_id) {
      await this.prisma.posts.update({
        where: { id: comment.post_id },
        data: { comments_count: { decrement: 1 } },
      });
    }

    return { message: 'Comment deleted' };
  }

  // ─── SAVED POSTS ──────────────────────────────────────

  /**
   * POST /posts/:id/save — bookmark a post
   */
  async savePost(postId: string, userId: string) {
    const post = await this.prisma.posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');

    await this.prisma.saved_posts.upsert({
      where: {
        user_id_post_id: { user_id: userId, post_id: postId },
      },
      create: { user_id: userId, post_id: postId },
      update: {},
    });

    return { message: 'Post saved' };
  }

  /**
   * DELETE /posts/:id/save — remove bookmark
   */
  async unsavePost(postId: string, userId: string) {
    try {
      await this.prisma.saved_posts.delete({
        where: {
          user_id_post_id: { user_id: userId, post_id: postId },
        },
      });
    } catch {
      // Was not saved, no-op
    }

    return { message: 'Post unsaved' };
  }

  /**
   * GET /users/me/saved — list all bookmarked posts
   */
  async getSavedPosts(userId: string) {
    const savedPosts = await this.prisma.saved_posts.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      include: {
        posts: {
          include: this.postInclude,
        },
      },
    });

    return savedPosts.map((sp) => ({
      saved_at: sp.created_at,
      ...sp.posts,
    }));
  }
}
