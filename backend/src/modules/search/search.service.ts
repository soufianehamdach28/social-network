import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class SearchService {
  constructor(private prisma: PrismaService) {}

  /**
   * GET /search?q=query&type=all|users|posts|groups|events
   */
  async search(query: string, type: string = 'all', currentUserId: string) {
    if (!query || query.trim() === '') {
      return { users: [], posts: [], groups: [], events: [] };
    }

    const q = query.trim();
    const results: any = {};

    // Get blocked user IDs to filter out from results
    const blocked = await this.prisma.blocked_users.findMany({
      where: {
        OR: [{ blocker_id: currentUserId }, { blocked_id: currentUserId }],
      },
      select: { blocker_id: true, blocked_id: true },
    });
    const blockedIds = new Set(
      blocked.flatMap((b) => [b.blocker_id, b.blocked_id]).filter((id) => id !== currentUserId),
    );
    const blockedIdsArray = Array.from(blockedIds);

    // 1. Search Users
    if (type === 'all' || type === 'users') {
      results.users = await this.prisma.users.findMany({
        where: {
          OR: [
            { first_last_name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
          id: { notIn: blockedIdsArray },
        },
        select: {
          id: true,
          first_last_name: true,
          avatar_url: true,
        },
        take: 20,
      });
    }

    // 2. Search Posts
    if (type === 'all' || type === 'posts') {
      results.posts = await this.prisma.posts.findMany({
        where: {
          content: { contains: q, mode: 'insensitive' },
          privacy: 'public', // Only search public posts from strangers
          user_id: { notIn: blockedIdsArray },
        },
        orderBy: { created_at: 'desc' },
        take: 20,
        include: {
          users: {
            select: { id: true, first_last_name: true, avatar_url: true },
          },
        },
      });
    }

    // 3. Search Groups
    if (type === 'all' || type === 'groups') {
      results.groups = await this.prisma.groups.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: 20,
        include: {
          _count: { select: { group_members: true } },
        },
      });
    }

    // 4. Search Events
    if (type === 'all' || type === 'events') {
      results.events = await this.prisma.events.findMany({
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
      });
    }

    return results;
  }
}
