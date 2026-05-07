import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class SearchService {
  constructor(private prisma: PrismaService) {}

  /**
   * GET /search?q=query&type=all|users|posts|groups|events
   *
   * All sub-queries run in parallel via Promise.all.
   * Before: total latency = sum(query latencies)  ≈ 4 × 50 ms = 200 ms
   * After:  total latency = max(query latencies)  ≈         50 ms
   */
  async search(query: string, type: string = 'all', currentUserId: string) {
    if (!query || query.trim() === '') {
      return { users: [], posts: [], groups: [], events: [] };
    }

    const q = query.trim();

    // Resolve blocked user IDs first — required by every sub-query filter.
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

    // Build only the queries that are actually needed for the requested type.
    const usersQuery =
      type === 'all' || type === 'users'
        ? this.prisma.users.findMany({
            where: {
              OR: [
                { first_last_name: { contains: q, mode: 'insensitive' } },
                { email: { contains: q, mode: 'insensitive' } },
              ],
              id: { notIn: blockedIdsArray },
            },
            select: { id: true, first_last_name: true, avatar_url: true },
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
            },
            orderBy: { created_at: 'desc' },
            take: 20,
            include: {
              users: {
                select: { id: true, first_last_name: true, avatar_url: true },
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

    // Fire all queries concurrently.
    const [users, posts, groups, events] = await Promise.all([
      usersQuery,
      postsQuery,
      groupsQuery,
      eventsQuery,
    ]);

    // Only include keys for the requested type so the response shape is consistent.
    const results: Record<string, unknown> = {};
    if (users !== undefined) results.users = users;
    if (posts !== undefined) results.posts = posts;
    if (groups !== undefined) results.groups = groups;
    if (events !== undefined) results.events = events;

    // For type=all, always return all four keys (empty arrays for safety).
    if (type === 'all') {
      return {
        users:  results.users  ?? [],
        posts:  results.posts  ?? [],
        groups: results.groups ?? [],
        events: results.events ?? [],
      };
    }

    return results;
  }
}
