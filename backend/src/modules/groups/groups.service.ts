import { Injectable, NotFoundException, ForbiddenException, ConflictException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CacheService } from '../cache/cache.service';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { CreateGroupPostDto } from './dto/create-group-post.dto';
import { CreateEventDto } from './dto/create-event.dto';

@Injectable()
export class GroupsService {
  constructor(
    private prisma: PrismaService,
    @Optional() private cache?: CacheService,
  ) {}

  // ─── GROUPS CRUD ──────────────────────────────────────

  async create(userId: string, dto: CreateGroupDto) {
    const group = await this.prisma.$transaction(async (tx) => {
      const created = await tx.groups.create({
        data: {
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          creator_id: userId,
        },
      });

      await tx.group_members.create({
        data: {
          group_id: created.id,
          user_id: userId,
          role: 'admin',
          status: 'joined',
        },
      });

      return created;
    });

    await this.cache?.invalidate('groups:list:*');

    return {
      ...group,
      is_member: true,
      my_role: 'admin',
      _count: { group_members: 1, group_posts: 0, events: 0 },
    };
  }

  async findAll(currentUserId: string) {
    const cacheKey = `groups:list:${currentUserId}`;
    const compute = async () => {
    const [groups, memberships] = await Promise.all([
      this.prisma.groups.findMany({
        orderBy: { created_at: 'desc' },
        take: 50,
        include: {
          users: { select: { id: true, first_last_name: true, avatar_url: true } },
          _count: { select: { group_members: true, group_posts: true, events: true } },
        },
      }),
      this.prisma.group_members.findMany({
        where: { user_id: currentUserId },
        select: { group_id: true, role: true },
      }),
    ]);

    const memberMap = new Map(memberships.map((m) => [m.group_id, m.role]));

    return groups.map((g) => ({
      ...g,
      is_member: memberMap.has(g.id),
      my_role: memberMap.get(g.id) ?? null,
    }));
    };
    return this.cache ? this.cache.getOrSet(cacheKey, 60, compute) : compute();
  }

  async findOne(groupId: string, currentUserId: string) {
    const cacheKey = `groups:detail:${groupId}:${currentUserId}`;
    const compute = async () => {
    const group = await this.prisma.groups.findUnique({
      where: { id: groupId },
      include: {
        users: { select: { id: true, first_last_name: true, avatar_url: true } },
        _count: { select: { group_members: true, group_posts: true, events: true } },
      },
    });

    if (!group) throw new NotFoundException('Group not found');

    const membership = await this.prisma.group_members.findUnique({
      where: { group_id_user_id: { group_id: groupId, user_id: currentUserId } },
    });

    return {
      ...group,
      is_member: !!membership,
      my_role: membership?.role || null,
    };
    };
    return this.cache ? this.cache.getOrSet(cacheKey, 60, compute) : compute();
  }

  async update(groupId: string, userId: string, dto: UpdateGroupDto) {
    await this.assertAdmin(groupId, userId);

    const updated = await this.prisma.groups.update({
      where: { id: groupId },
      data: dto,
    });
    await this.cache?.invalidateMany(['groups:list:*', `groups:detail:${groupId}:*`]);
    return updated;
  }

  async remove(groupId: string, userId: string) {
    await this.assertAdmin(groupId, userId);

    await this.prisma.groups.delete({ where: { id: groupId } });
    await this.cache?.invalidateMany([
      'groups:list:*',
      `groups:detail:${groupId}:*`,
      `groups:members:${groupId}`,
      `groups:posts:${groupId}`,
      `groups:events:${groupId}:*`,
    ]);
    return { message: 'Group deleted' };
  }

  // ─── MEMBERSHIP ───────────────────────────────────────

  async join(groupId: string, userId: string) {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    const existing = await this.prisma.group_members.findUnique({
      where: { group_id_user_id: { group_id: groupId, user_id: userId } },
    });
    if (existing) throw new ConflictException('Already a member of this group');

    await this.prisma.group_members.create({
      data: {
        group_id: groupId,
        user_id: userId,
        role: 'member',
        status: 'joined',
      },
    });

    await this.cache?.invalidateMany([
      'groups:list:*',
      `groups:detail:${groupId}:*`,
      `groups:members:${groupId}`,
    ]);

    return { message: 'Joined group successfully' };
  }

  async leave(groupId: string, userId: string) {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    if (group.creator_id === userId) {
      throw new ForbiddenException('Group creator cannot leave. Delete the group instead.');
    }

    const deleted = await this.prisma.group_members.deleteMany({
      where: { group_id: groupId, user_id: userId },
    });
    if (deleted.count === 0) {
      throw new NotFoundException('You are not a member of this group');
    }

    await this.cache?.invalidateMany([
      'groups:list:*',
      `groups:detail:${groupId}:*`,
      `groups:members:${groupId}`,
    ]);

    return { message: 'Left group successfully' };
  }

  async getMembers(groupId: string) {
    const cacheKey = `groups:members:${groupId}`;
    const compute = async () => {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    const members = await this.prisma.group_members.findMany({
      where: { group_id: groupId },
      orderBy: { joined_at: 'asc' },
      take: 100,
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true, is_online: true },
        },
      },
    });

    return members.map((m) => ({
      role: m.role,
      joined_at: m.joined_at,
      user: m.users,
    }));
    };
    return this.cache ? this.cache.getOrSet(cacheKey, 60, compute) : compute();
  }

  // ─── GROUP POSTS ──────────────────────────────────────

  async getGroupPosts(groupId: string) {
    const cacheKey = `groups:posts:${groupId}`;
    const compute = async () => {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    return this.prisma.group_posts.findMany({
      where: { group_id: groupId },
      orderBy: { created_at: 'desc' },
      take: 50,
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true },
        },
      },
    });
    };
    return this.cache ? this.cache.getOrSet(cacheKey, 45, compute) : compute();
  }

  async createGroupPost(groupId: string, userId: string, dto: CreateGroupPostDto) {
    await this.assertMember(groupId, userId);

    const created = await this.prisma.group_posts.create({
      data: {
        group_id: groupId,
        user_id: userId,
        content: dto.content.trim(),
        image_url: dto.image_url || null,
      },
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true },
        },
      },
    });
    await this.cache?.del(`groups:posts:${groupId}`);
    return created;
  }

  async deleteGroupPost(postId: string, userId: string) {
    const post = await this.prisma.group_posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Group post not found');

    const isAuthor = post.user_id === userId;
    let isAdmin = false;
    if (post.group_id) {
      const membership = await this.prisma.group_members.findUnique({
        where: { group_id_user_id: { group_id: post.group_id, user_id: userId } },
      });
      isAdmin = membership?.role === 'admin';
    }

    if (!isAuthor && !isAdmin) {
      throw new ForbiddenException('Only the author or a group admin can delete this post');
    }

    await this.prisma.group_posts.delete({ where: { id: postId } });
    if (post.group_id) {
      await this.cache?.del(`groups:posts:${post.group_id}`);
    }
    return { message: 'Group post deleted' };
  }

  // ─── EVENTS ───────────────────────────────────────────

  async createEvent(groupId: string, userId: string, dto: CreateEventDto) {
    await this.assertMember(groupId, userId);

    const created = await this.prisma.events.create({
      data: {
        group_id: groupId,
        creator_id: userId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        event_date: new Date(dto.event_date),
      },
      include: {
        users: { select: { id: true, first_last_name: true, avatar_url: true } },
      },
    });

    await this.cache?.invalidate(`groups:events:${groupId}:*`);

    return {
      ...created,
      _count: { event_responses: 0 },
      going_count: 0,
      my_response: null,
    };
  }

  async getEvents(groupId: string, currentUserId?: string) {
    const cacheKey = `groups:events:${groupId}:${currentUserId || 'anon'}`;
    const compute = async () => {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    const events = await this.prisma.events.findMany({
      where: { group_id: groupId },
      orderBy: { event_date: 'asc' },
      take: 50,
      include: {
        users: { select: { id: true, first_last_name: true, avatar_url: true } },
        event_responses: { select: { user_id: true, response: true } },
      },
    });

    return events.map(({ event_responses, ...event }) => {
      const goingCount = event_responses.filter((r) => r.response === 'going').length;
      const myResponse = currentUserId
        ? (event_responses.find((r) => r.user_id === currentUserId)?.response ?? null)
        : null;
      return {
        ...event,
        _count: { event_responses: event_responses.length },
        going_count: goingCount,
        my_response: myResponse,
      };
    });
    };
    return this.cache ? this.cache.getOrSet(cacheKey, 45, compute) : compute();
  }

  async respondToEvent(eventId: string, userId: string, response: string) {
    const event = await this.prisma.events.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Event not found');

    if (event.group_id) {
      await this.assertMember(event.group_id, userId);
    }

    await this.prisma.event_responses.upsert({
      where: {
        event_id_user_id: { event_id: eventId, user_id: userId },
      },
      create: {
        event_id: eventId,
        user_id: userId,
        response,
      },
      update: { response },
    });

    if (event.group_id) {
      await this.cache?.invalidate(`groups:events:${event.group_id}:*`);
    }

    return { message: `RSVP updated to: ${response}` };
  }

  async getEvent(eventId: string) {
    const event = await this.prisma.events.findUnique({
      where: { id: eventId },
      include: {
        users: { select: { id: true, first_last_name: true, avatar_url: true } },
        groups: { select: { id: true, title: true } },
        event_responses: {
          include: {
            users: { select: { id: true, first_last_name: true, avatar_url: true } },
          },
        },
      },
    });

    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  // ─── HELPERS ──────────────────────────────────────────

  private async assertMember(groupId: string, userId: string) {
    const membership = await this.prisma.group_members.findUnique({
      where: { group_id_user_id: { group_id: groupId, user_id: userId } },
    });
    if (!membership) throw new ForbiddenException('You must be a member of this group');
  }

  private async assertAdmin(groupId: string, userId: string) {
    const membership = await this.prisma.group_members.findUnique({
      where: { group_id_user_id: { group_id: groupId, user_id: userId } },
    });
    if (!membership || membership.role !== 'admin') {
      throw new ForbiddenException('Only group admins can perform this action');
    }
  }
}
