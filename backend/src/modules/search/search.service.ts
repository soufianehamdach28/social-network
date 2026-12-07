import { Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma.service';
import { CacheService } from '../cache/cache.service';

interface SocialContext {
  blockedSet: Set<string>;
  blockedArray: string[];
  followingSet: Set<string>;
  followerSet: Set<string>;
  mutualCounts: Map<string, number>;
  joinedGroupSet: Set<string>;
}

interface TrgmUserRow {
  id: string;
  sim: number;
}

interface TrgmPostRow {
  id: string;
  sim: number;
}

interface TrgmGroupRow {
  id: string;
  sim: number;
}

@Injectable()
export class SearchService {
  constructor(
    private prisma: PrismaService,
    @Optional() private cache?: CacheService,
  ) {}

  private normalizeQuery(raw: string): {
    raw: string;
    clean: string;
    lower: string;
    handleClean: string;
    tokens: string[];
    isHandleIntent: boolean;
    isHashtagIntent: boolean;
  } {
    const trimmed = (raw || '').trim().slice(0, 120);
    const isHandleIntent = trimmed.startsWith('@');
    const isHashtagIntent = trimmed.startsWith('#');
    const clean = trimmed.replace(/^[@#]+/, '').trim();
    const lower = clean.toLowerCase();
    const handleClean = lower.replace(/[^a-z0-9]/g, '');
    const tokens = lower
      .split(/\s+/)
      .map((t) => t.replace(/^[@#]+/, ''))
      .filter((t) => t.length > 0);

    return {
      raw: trimmed,
      clean,
      lower,
      handleClean,
      tokens,
      isHandleIntent,
      isHashtagIntent,
    };
  }

  /**
   * Load the current user's social graph signals once per search request:
   * - Bidirectional blocks (hard filter)
   * - People currentUser follows (1st-degree outbound)
   * - People who follow currentUser (1st-degree inbound / mutual)
   * - 2nd-degree mutual follower counts (friends-of-friends)
   * - Communities currentUser has joined
   */
  private async getSocialContext(currentUserId: string): Promise<SocialContext> {
    const [blocked, following, followers, memberships] = await Promise.all([
      this.prisma.blocked_users.findMany({
        where: {
          OR: [{ blocker_id: currentUserId }, { blocked_id: currentUserId }],
        },
        select: { blocker_id: true, blocked_id: true },
      }),
      this.prisma.follows.findMany({
        where: { follower_id: currentUserId },
        select: { following_id: true },
      }),
      this.prisma.follows.findMany({
        where: { following_id: currentUserId },
        select: { follower_id: true },
      }),
      this.prisma.group_members.findMany({
        where: { user_id: currentUserId },
        select: { group_id: true },
      }),
    ]);

    const blockedArray = Array.from(
      new Set(
        blocked
          .flatMap((b) => [b.blocker_id, b.blocked_id])
          .filter((id) => id !== currentUserId),
      ),
    );
    const blockedSet = new Set(blockedArray);
    const followingIds = following.map((f) => f.following_id);
    const followingSet = new Set(followingIds);
    const followerSet = new Set(followers.map((f) => f.follower_id));
    const joinedGroupSet = new Set(memberships.map((m) => m.group_id));

    // Compute 2nd-degree mutual connections (people followed by accounts I follow)
    const mutualCounts = new Map<string, number>();
    if (followingIds.length > 0) {
      const secondDegree = await this.prisma.follows.groupBy({
        by: ['following_id'],
        where: {
          follower_id: { in: followingIds },
          following_id: { notIn: [currentUserId, ...blockedArray] },
        },
        _count: { follower_id: true },
      });
      for (const row of secondDegree) {
        mutualCounts.set(row.following_id, row._count.follower_id);
      }
    }

    return {
      blockedSet,
      blockedArray,
      followingSet,
      followerSet,
      mutualCounts,
      joinedGroupSet,
    };
  }

  /**
   * Compute fuzzy text match score for a person's name, @handle, and bio.
   */
  private scoreUser(
    user: {
      id: string;
      first_last_name: string | null;
      bio: string | null;
      _count?: { follows_follows_following_idTousers?: number };
    },
    q: ReturnType<SearchService['normalizeQuery']>,
    trgmSim: number,
    ctx: SocialContext,
  ): number {
    const name = (user.first_last_name || '').toLowerCase();
    const handle = name.replace(/[^a-z0-9]/g, '');
    const bio = (user.bio || '').toLowerCase();
    const words = name.split(/\s+/).filter(Boolean);

    let score = 0;

    // 1. Text & Handle Relevance
    if (name === q.lower || (q.handleClean && handle === q.handleClean)) {
      score += 120;
    } else if (
      name.startsWith(q.lower) ||
      (q.handleClean && handle.startsWith(q.handleClean))
    ) {
      score += 80;
    } else if (words.some((w) => w.startsWith(q.lower))) {
      score += 65;
    } else if (
      name.includes(q.lower) ||
      (q.handleClean && handle.includes(q.handleClean))
    ) {
      score += 42;
    }

    // Multi-word token coverage (e.g. "maya l" -> matches "Maya Lin")
    if (q.tokens.length > 1) {
      const matched = q.tokens.filter(
        (t) => words.some((w) => w.startsWith(t)) || name.includes(t) || handle.includes(t),
      ).length;
      score += (matched / q.tokens.length) * 45;
    }

    // Bio keyword relevance
    if (bio && q.lower.length >= 2 && bio.includes(q.lower)) {
      score += 18;
    }

    // PostgreSQL pg_trgm fuzzy typo tolerance
    if (trgmSim > 0) {
      score += trgmSim * 55;
    }

    // Extra boost when user explicitly typed "@..."
    if (q.isHandleIntent && q.handleClean && handle.startsWith(q.handleClean)) {
      score += 25;
    }

    // 2. Social Graph Proximity (personalized ranking)
    if (ctx.followingSet.has(user.id)) score += 35;
    if (ctx.followerSet.has(user.id)) score += 18;
    const mutual = ctx.mutualCounts.get(user.id) || 0;
    if (mutual > 0) {
      score += Math.min(mutual, 10) * 6;
    }

    // 3. Popularity / Authority (logarithmic so exact matches still win)
    const followers = Math.max(0, user._count?.follows_follows_following_idTousers || 0);
    score += Math.log10(followers + 1) * 14;

    return score;
  }

  /**
   * Compute multi-signal ranking score for posts:
   * text/hashtag relevance + pg_trgm similarity + engagement + social graph + recency decay.
   */
  private scorePost(
    post: {
      content: string | null;
      user_id: string | null;
      likes_count: number | null;
      comments_count: number | null;
      created_at: Date | null;
      _count?: { likes: number; comments: number };
    },
    q: ReturnType<SearchService['normalizeQuery']>,
    trgmSim: number,
    ctx: SocialContext,
  ): number {
    const content = (post.content || '').toLowerCase();
    let score = 0;

    // 1. Exact hashtag match
    if (q.handleClean) {
      const hashtagPattern = new RegExp(`#${q.handleClean}\\b`, 'i');
      if (hashtagPattern.test(content)) {
        score += q.isHashtagIntent ? 110 : 75;
      }
    }

    // 2. Phrase & token match
    if (q.lower && content.includes(q.lower)) {
      score += 55;
    }
    if (q.tokens.length > 0) {
      const matched = q.tokens.filter((t) => content.includes(t)).length;
      score += (matched / q.tokens.length) * 40;
    }

    // 3. Trigram fuzzy similarity
    if (trgmSim > 0) {
      score += trgmSim * 50;
    }

    // 4. Engagement signal (comments weighted slightly higher than likes, logarithmic)
    const likes = post._count?.likes ?? post.likes_count ?? 0;
    const comments = post._count?.comments ?? post.comments_count ?? 0;
    score += Math.log10(likes * 2 + comments * 3 + 1) * 22;

    // 5. Social graph boost (posts by followed accounts)
    if (post.user_id && ctx.followingSet.has(post.user_id)) {
      score += 25;
    }

    // 6. Time decay (fresh posts rank higher, half-life ~48h)
    if (post.created_at) {
      const ageHours = Math.max(0, (Date.now() - post.created_at.getTime()) / 3_600_000);
      score += 30 / (1 + ageHours / 48);
    }

    return score;
  }

  /**
   * Compute multi-signal ranking score for communities (groups).
   */
  private scoreGroup(
    group: {
      id: string;
      title: string;
      description: string | null;
      _count?: { group_members: number };
    },
    q: ReturnType<SearchService['normalizeQuery']>,
    trgmSim: number,
    ctx: SocialContext,
  ): number {
    const title = (group.title || '').toLowerCase();
    const desc = (group.description || '').toLowerCase();
    const words = title.split(/\s+/).filter(Boolean);

    let score = 0;
    if (title === q.lower) score += 110;
    else if (title.startsWith(q.lower)) score += 75;
    else if (words.some((w) => w.startsWith(q.lower))) score += 55;
    else if (title.includes(q.lower)) score += 38;

    if (q.tokens.length > 1) {
      const matched = q.tokens.filter((t) => title.includes(t) || desc.includes(t)).length;
      score += (matched / q.tokens.length) * 35;
    }

    if (desc && desc.includes(q.lower)) score += 18;
    if (trgmSim > 0) score += trgmSim * 55;

    // Membership & popularity
    if (ctx.joinedGroupSet.has(group.id)) score += 22;
    const members = group._count?.group_members ?? 0;
    score += Math.log10(members + 1) * 18;

    return score;
  }

  /**
   * Ranked candidate search for Users using pg_trgm + handle/name/bio matching.
   */
  private async searchUsersRanked(
    q: ReturnType<SearchService['normalizeQuery']>,
    ctx: SocialContext,
    limit: number,
  ) {
    if (!q.lower) return [];

    // PostgreSQL pg_trgm + normalized handle candidate retrieval (handles typos!)
    const trgmMap = new Map<string, number>();
    let trgmIds: string[] = [];
    try {
      const likePattern = `%${q.lower}%`;
      const handlePattern = q.handleClean ? `%${q.handleClean}%` : likePattern;
      const rows = await this.prisma.$queryRaw<TrgmUserRow[]>(Prisma.sql`
        SELECT
          id::text AS id,
          GREATEST(
            similarity(LOWER(COALESCE(first_last_name, '')), ${q.lower}),
            word_similarity(${q.lower}, LOWER(COALESCE(first_last_name, ''))),
            similarity(REGEXP_REPLACE(LOWER(COALESCE(first_last_name, '')), '[^a-z0-9]', '', 'g'), ${q.handleClean || q.lower})
          )::float AS sim
        FROM users
        WHERE deleted_at IS NULL
          AND COALESCE(is_shadow_banned, false) = false
          AND (
            LOWER(COALESCE(first_last_name, '')) LIKE ${likePattern}
            OR REGEXP_REPLACE(LOWER(COALESCE(first_last_name, '')), '[^a-z0-9]', '', 'g') LIKE ${handlePattern}
            OR LOWER(COALESCE(bio, '')) LIKE ${likePattern}
            OR similarity(LOWER(COALESCE(first_last_name, '')), ${q.lower}) > 0.18
            OR word_similarity(${q.lower}, LOWER(COALESCE(first_last_name, ''))) > 0.32
          )
        ORDER BY sim DESC
        LIMIT 60
      `);
      for (const row of rows) {
        if (!ctx.blockedSet.has(row.id)) {
          trgmMap.set(row.id, Number(row.sim) || 0);
          trgmIds.push(row.id);
        }
      }
    } catch {
      // Fallback safely if raw trigram query fails in mock/unit environments
    }

    const candidates = await this.prisma.users.findMany({
      where:
        trgmIds.length > 0
          ? {
              id: { in: trgmIds, notIn: ctx.blockedArray },
              deleted_at: null,
              is_shadow_banned: false,
            }
          : {
              OR: [
                { first_last_name: { contains: q.clean, mode: 'insensitive' } },
                { bio: { contains: q.clean, mode: 'insensitive' } },
              ],
              deleted_at: null,
              is_shadow_banned: false,
              id: { notIn: ctx.blockedArray },
            },
      select: {
        id: true,
        first_last_name: true,
        avatar_url: true,
        bio: true,
        is_private: true,
        _count: {
          select: {
            follows_follows_following_idTousers: true,
          },
        },
      },
      take: 60,
    });

    return candidates
      .map((u) => {
        const score = this.scoreUser(u, q, trgmMap.get(u.id) || 0, ctx);
        const { _count, ...baseUser } = u;
        return {
          ...baseUser,
          followers_count: _count?.follows_follows_following_idTousers || 0,
          is_following: ctx.followingSet.has(u.id),
          follows_you: ctx.followerSet.has(u.id),
          mutual_count: ctx.mutualCounts.get(u.id) || 0,
          _score: score,
        };
      })
      .sort((a, b) => b._score - a._score)
      .slice(0, limit)
      .map(({ _score, ...rest }) => rest);
  }

  /**
   * Ranked candidate search for Posts using pg_trgm + engagement + recency + social graph.
   */
  private async searchPostsRanked(
    q: ReturnType<SearchService['normalizeQuery']>,
    currentUserId: string,
    ctx: SocialContext,
    limit: number,
  ) {
    if (!q.lower) return [];

    const trgmMap = new Map<string, number>();
    let trgmIds: string[] = [];
    try {
      const likePattern = `%${q.lower}%`;
      const rows = await this.prisma.$queryRaw<TrgmPostRow[]>(Prisma.sql`
        SELECT
          p.id::text AS id,
          GREATEST(
            similarity(LOWER(COALESCE(p.content, '')), ${q.lower}),
            word_similarity(${q.lower}, LOWER(COALESCE(p.content, '')))
          )::float AS sim
        FROM posts p
        INNER JOIN users u ON u.id = p.user_id
        WHERE p.privacy = 'public'
          AND u.deleted_at IS NULL
          AND COALESCE(u.is_private, false) = false
          AND COALESCE(u.is_shadow_banned, false) = false
          AND (
            LOWER(COALESCE(p.content, '')) LIKE ${likePattern}
            OR word_similarity(${q.lower}, LOWER(COALESCE(p.content, ''))) > 0.34
          )
        ORDER BY sim DESC, p.created_at DESC
        LIMIT 80
      `);
      for (const row of rows) {
        trgmMap.set(row.id, Number(row.sim) || 0);
        trgmIds.push(row.id);
      }
    } catch {
      // Fallback to Prisma contains
    }

    const rawPosts = await this.prisma.posts.findMany({
      where:
        trgmIds.length > 0
          ? {
              id: { in: trgmIds },
              privacy: 'public',
              user_id: { notIn: ctx.blockedArray },
              users: {
                is_private: false,
                is_shadow_banned: false,
                deleted_at: null,
              },
            }
          : {
              content: { contains: q.clean, mode: 'insensitive' },
              privacy: 'public',
              user_id: { notIn: ctx.blockedArray },
              users: {
                is_private: false,
                is_shadow_banned: false,
                deleted_at: null,
              },
            },
      take: 80,
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true },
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
              select: { id: true, first_last_name: true, avatar_url: true },
            },
          },
        },
        _count: {
          select: { comments: true, likes: true, reposts: true, post_views: true, saved_posts: true },
        },
      },
    });

    if (rawPosts.length === 0) return [];

    const ranked = rawPosts
      .map((p) => ({
        post: p,
        score: this.scorePost(p, q, trgmMap.get(p.id) || 0, ctx),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((r) => r.post);

    const postIds = ranked.map((p) => p.id);
    const [liked, saved, reposted] = await Promise.all([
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
    ]);

    const likedSet = new Set(liked.map((l) => l.post_id));
    const savedSet = new Set(saved.map((s) => s.post_id));
    const repostedSet = new Set(
      reposted.map((r) => r.repost_of_id).filter((id): id is string => Boolean(id)),
    );

    return ranked.map((p) => ({
      ...p,
      is_liked: likedSet.has(p.id),
      is_saved: savedSet.has(p.id),
      is_reposted: repostedSet.has(p.id),
    }));
  }

  /**
   * Ranked candidate search for Communities (groups) using pg_trgm + membership + popularity.
   */
  private async searchGroupsRanked(
    q: ReturnType<SearchService['normalizeQuery']>,
    ctx: SocialContext,
    limit: number,
  ) {
    if (!q.lower) return [];

    const trgmMap = new Map<string, number>();
    let trgmIds: string[] = [];
    try {
      const likePattern = `%${q.lower}%`;
      const rows = await this.prisma.$queryRaw<TrgmGroupRow[]>(Prisma.sql`
        SELECT
          id::text AS id,
          GREATEST(
            similarity(LOWER(COALESCE(title, '')), ${q.lower}),
            word_similarity(${q.lower}, LOWER(COALESCE(title, '')))
          )::float AS sim
        FROM groups
        WHERE LOWER(COALESCE(title, '')) LIKE ${likePattern}
           OR LOWER(COALESCE(description, '')) LIKE ${likePattern}
           OR similarity(LOWER(COALESCE(title, '')), ${q.lower}) > 0.18
           OR word_similarity(${q.lower}, LOWER(COALESCE(title, ''))) > 0.32
        ORDER BY sim DESC
        LIMIT 50
      `);
      for (const row of rows) {
        trgmMap.set(row.id, Number(row.sim) || 0);
        trgmIds.push(row.id);
      }
    } catch {
      // Fallback
    }

    const candidates = await this.prisma.groups.findMany({
      where:
        trgmIds.length > 0
          ? { id: { in: trgmIds } }
          : {
              OR: [
                { title: { contains: q.clean, mode: 'insensitive' } },
                { description: { contains: q.clean, mode: 'insensitive' } },
              ],
            },
      take: 50,
      include: { _count: { select: { group_members: true } } },
    });

    return candidates
      .map((g) => ({
        ...g,
        is_member: ctx.joinedGroupSet.has(g.id),
        _score: this.scoreGroup(g, q, trgmMap.get(g.id) || 0, ctx),
      }))
      .sort((a, b) => b._score - a._score)
      .slice(0, limit)
      .map(({ _score, ...rest }) => rest);
  }

  /**
   * Ranked search for Hashtags.
   */
  private async searchHashtagsRanked(
    q: ReturnType<SearchService['normalizeQuery']>,
    limit: number,
  ) {
    if (!q.handleClean) return [];

    const tags = await this.prisma.hashtags.findMany({
      where: {
        name: { contains: q.handleClean, mode: 'insensitive' },
      },
      orderBy: { usage_count: 'desc' },
      take: 30,
    });

    return tags
      .map((tag) => {
        const lower = tag.name.toLowerCase();
        let score = Math.log10((tag.usage_count || 0) + 1) * 20;
        if (lower === q.handleClean) score += 100;
        else if (lower.startsWith(q.handleClean)) score += 65;
        else score += 25;
        return { ...tag, _score: score };
      })
      .sort((a, b) => b._score - a._score)
      .slice(0, limit)
      .map(({ _score, ...rest }) => rest);
  }

  /**
   * Ranked search for Events.
   */
  private async searchEventsRanked(
    q: ReturnType<SearchService['normalizeQuery']>,
    limit: number,
  ) {
    if (!q.lower) return [];

    const events = await this.prisma.events.findMany({
      where: {
        OR: [
          { title: { contains: q.clean, mode: 'insensitive' } },
          { description: { contains: q.clean, mode: 'insensitive' } },
        ],
      },
      take: 40,
      include: {
        groups: { select: { id: true, title: true } },
        _count: { select: { event_responses: true } },
      },
    });

    const now = Date.now();
    return events
      .map((ev) => {
        const title = (ev.title || '').toLowerCase();
        let score = 0;
        if (title === q.lower) score += 100;
        else if (title.startsWith(q.lower)) score += 70;
        else if (title.includes(q.lower)) score += 40;
        else score += 18;

        const rsvps = ev._count?.event_responses || 0;
        score += Math.log10(rsvps + 1) * 18;

        // Boost upcoming events over past events
        if (ev.event_date && ev.event_date.getTime() >= now) {
          score += 20;
        }
        return { ...ev, _score: score };
      })
      .sort((a, b) => b._score - a._score)
      .slice(0, limit)
      .map(({ _score, ...rest }) => rest);
  }

  /**
   * Fast autocomplete suggestions for the top-right search bar & Explore search box.
   * - When query is empty: returns personalized recommended users & trending hashtags.
   * - When query is non-empty: runs the full multi-signal social ranking engine with tight limits.
   */
  async suggest(query: string, currentUserId: string) {
    const q = this.normalizeQuery(query);
    const cacheKey = `search:suggest:${currentUserId}:${q.lower || 'empty'}`;
    const ttl = q.lower ? 30 : 60;

    const compute = async () => {
    const ctx = await this.getSocialContext(currentUserId);

    if (!q.lower) {
      const [trendingTags, popularUsers] = await Promise.all([
        this.prisma.hashtags.findMany({
          orderBy: { usage_count: 'desc' },
          take: 5,
          select: { id: true, name: true, usage_count: true },
        }),
        this.prisma.users.findMany({
          where: {
            deleted_at: null,
            is_shadow_banned: false,
            id: { notIn: [currentUserId, ...ctx.blockedArray] },
          },
          orderBy: {
            follows_follows_following_idTousers: { _count: 'desc' },
          },
          take: 15,
          select: {
            id: true,
            first_last_name: true,
            avatar_url: true,
            bio: true,
            is_private: true,
            _count: {
              select: { follows_follows_following_idTousers: true },
            },
          },
        }),
      ]);

      const rankedUsers = popularUsers
        .map((u) => {
          const followersCount = u._count?.follows_follows_following_idTousers || 0;
          const { _count, ...baseUser } = u;
          return {
            ...baseUser,
            followers_count: followersCount,
            is_following: ctx.followingSet.has(u.id),
            follows_you: ctx.followerSet.has(u.id),
            mutual_count: ctx.mutualCounts.get(u.id) || 0,
            _score:
              (ctx.followingSet.has(u.id) ? 25 : 0) +
              (ctx.mutualCounts.get(u.id) || 0) * 10 +
              Math.log10(followersCount + 1) * 14,
          };
        })
        .sort((a, b) => b._score - a._score)
        .slice(0, 4)
        .map(({ _score, ...rest }) => rest);

      return {
        users: rankedUsers,
        groups: [],
        hashtags: trendingTags,
      };
    }

    const [users, groups, hashtags] = await Promise.all([
      this.searchUsersRanked(q, ctx, 5),
      this.searchGroupsRanked(q, ctx, 3),
      this.searchHashtagsRanked(q, 3),
    ]);

    return { users, groups, hashtags };
    };

    return this.cache ? this.cache.getOrSet(cacheKey, ttl, compute) : compute();
  }

  /**
   * Full multi-signal social search across users, posts, groups, events, and hashtags.
   */
  async search(query: string, type: string = 'all', currentUserId: string) {
    const q = this.normalizeQuery(query);
    if (!q.lower) {
      return { users: [], posts: [], groups: [], events: [], hashtags: [] };
    }

    const ctx = await this.getSocialContext(currentUserId);

    const [users, posts, groups, events, hashtags] = await Promise.all([
      type === 'all' || type === 'users'
        ? this.searchUsersRanked(q, ctx, 25)
        : Promise.resolve(undefined),
      type === 'all' || type === 'posts'
        ? this.searchPostsRanked(q, currentUserId, ctx, 25)
        : Promise.resolve(undefined),
      type === 'all' || type === 'groups'
        ? this.searchGroupsRanked(q, ctx, 25)
        : Promise.resolve(undefined),
      type === 'all' || type === 'events'
        ? this.searchEventsRanked(q, 20)
        : Promise.resolve(undefined),
      type === 'all' || type === 'hashtags'
        ? this.searchHashtagsRanked(q, 10)
        : Promise.resolve(undefined),
    ]);

    const results: Record<string, unknown> = {};
    if (users !== undefined) results.users = users;
    if (posts !== undefined) results.posts = posts;
    if (groups !== undefined) results.groups = groups;
    if (events !== undefined) results.events = events;
    if (hashtags !== undefined) results.hashtags = hashtags;

    if (type === 'all') {
      return {
        users: results.users ?? [],
        posts: results.posts ?? [],
        groups: results.groups ?? [],
        events: results.events ?? [],
        hashtags: results.hashtags ?? [],
      };
    }

    return results;
  }
}
