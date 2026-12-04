import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class SearchService {
  constructor(private prisma: PrismaService) {}

  async search(query: string, type: string = 'all', currentUserId: string) {
    if (!query || query.trim() === '') {
      return { users: [], posts: [], groups: [], events: [] };
    }

    const q = query.trim();

    const blocked = await this.prisma.blocked_users.findMany({
      where: {
        OR: [{ blocker_id: currentUserId }, { blocked_id: currentUserId }],
      },
      select: { blocker_id: true, blocked_id: true },
    });
    const blockedIdsArray = Array.from(
      new Set(
        blocked
          .flatMap((b) => [b.blocker_id, b.blocked_id])
          .filter((id) => id !== currentUserId),
      ),
    );

    const usersQuery =
      type === 'all' || type === 'users'
        ? this.prisma.users.findMany({
            where: {
              first_last_name: { contains: q, mode: 'insensitive' },
              deleted_at: null,
              is_shadow_banned: false,
              id: { notIn: blockedIdsArray },
            },
            select: {
              id: true,
              first_last_name: true,
              avatar_url: true,
              bio: true,
              is_private: true,
            },
            take: 20,
          })
        : Promise.resolve(undefined);

    const postsQuery =
      type === 'all' || type === 'posts'
        ? this.prisma.posts.findMany({
            where: {
              content: { contains: q, mode: 'insensitive' },
              privacy: 'public',
              user_id: { notIn: blockedIdsArray },
              users: {
                is_private: false,
                is_shadow_banned: false,
                deleted_at: null,
              },
            },
            orderBy: { created_at: 'desc' },
            take: 20,
            include: {
              users: {
                select: { id: true, first_last_name: true, avatar_url: true },
              },
              _count: {
                select: { comments: true, likes: true },
              },
            },
          })
        : Promise.resolve(undefined);

    const groupsQuery =
      type === 'all' || type === 'groups'
        ? this.prisma.groups.findMany({
            where: {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: 20,
            include: { _count: { select: { group_members: true } } },
          })
        : Promise.resolve(undefined);

    const eventsQuery =
      type === 'all' || type === 'events'
        ? this.prisma.events.findMany({
            where: {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
              ],
            },
            take: 20,
            include: {
              groups: { select: { id: true, title: true } },
              _count: { select: { event_responses: true } },
            },
          })
        : Promise.resolve(undefined);

    const [users, rawPosts, groups, events] = await Promise.all([
      usersQuery,
      postsQuery,
      groupsQuery,
      eventsQuery,
    ]);

    let posts: any[] | undefined = rawPosts;
    if (rawPosts && rawPosts.length > 0) {
      const liked = await this.prisma.likes.findMany({
        where: {
          user_id: currentUserId,
          post_id: { in: rawPosts.map((p) => p.id) },
        },
        select: { post_id: true },
      });
      const likedSet = new Set(liked.map((l) => l.post_id));
      posts = rawPosts.map((p) => ({ ...p, is_liked: likedSet.has(p.id) }));
    }

    const results: Record<string, unknown> = {};
    if (users !== undefined) results.users = users;
    if (posts !== undefined) results.posts = posts;
    if (groups !== undefined) results.groups = groups;
    if (events !== undefined) results.events = events;

    if (type === 'all') {
      return {
        users: results.users ?? [],
        posts: results.posts ?? [],
        groups: results.groups ?? [],
        events: results.events ?? [],
      };
    }

    return results;
  }
}
