import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { CreateGroupPostDto } from './dto/create-group-post.dto';
import { CreateEventDto } from './dto/create-event.dto';

@Injectable()
export class GroupsService {
  constructor(private prisma: PrismaService) {}

  // ─── GROUPS CRUD ──────────────────────────────────────

  /**
   * POST /groups — create a group (creator auto-joins as admin)
   */
  async create(userId: string, dto: CreateGroupDto) {
    const group = await this.prisma.groups.create({
      data: {
        title: dto.title,
        description: dto.description || null,
        creator_id: userId,
      },
    });

    // Auto-add creator as admin member
    await this.prisma.group_members.create({
      data: {
        group_id: group.id,
        user_id: userId,
        role: 'admin',
        status: 'joined',
      },
    });

    return group;
  }

  /**
   * GET /groups — list all groups
   */
  async findAll() {
    return this.prisma.groups.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        users: { select: { id: true, first_last_name: true, avatar_url: true } },
        _count: { select: { group_members: true, group_posts: true, events: true } },
      },
    });
  }

  /**
   * GET /groups/:id — get group details
   */
  async findOne(groupId: string, currentUserId: string) {
    const group = await this.prisma.groups.findUnique({
      where: { id: groupId },
      include: {
        users: { select: { id: true, first_last_name: true, avatar_url: true } },
        _count: { select: { group_members: true, group_posts: true, events: true } },
      },
    });

    if (!group) throw new NotFoundException('Group not found');

    // Check if current user is a member
    const membership = await this.prisma.group_members.findUnique({
      where: { group_id_user_id: { group_id: groupId, user_id: currentUserId } },
    });

    return {
      ...group,
      is_member: !!membership,
      my_role: membership?.role || null,
    };
  }

  /**
   * PATCH /groups/:id — update group info (admin only)
   */
  async update(groupId: string, userId: string, dto: UpdateGroupDto) {
    await this.assertAdmin(groupId, userId);

    return this.prisma.groups.update({
      where: { id: groupId },
      data: dto,
    });
  }

  /**
   * DELETE /groups/:id — delete a group (admin only)
   */
  async remove(groupId: string, userId: string) {
    await this.assertAdmin(groupId, userId);

    await this.prisma.groups.delete({ where: { id: groupId } });
    return { message: 'Group deleted' };
  }

  // ─── MEMBERSHIP ───────────────────────────────────────

  /**
   * POST /groups/:id/join — join a group
   */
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

    return { message: 'Joined group successfully' };
  }

  /**
   * DELETE /groups/:id/leave — leave a group
   */
  async leave(groupId: string, userId: string) {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    // Creator cannot leave their own group
    if (group.creator_id === userId) {
      throw new ForbiddenException('Group creator cannot leave. Delete the group instead.');
    }

    try {
      await this.prisma.group_members.delete({
        where: { group_id_user_id: { group_id: groupId, user_id: userId } },
      });
    } catch {
      throw new NotFoundException('You are not a member of this group');
    }

    return { message: 'Left group successfully' };
  }

  /**
   * GET /groups/:id/members — list members with roles
   */
  async getMembers(groupId: string) {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    const members = await this.prisma.group_members.findMany({
      where: { group_id: groupId },
      orderBy: { joined_at: 'asc' },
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
  }

  // ─── GROUP POSTS ──────────────────────────────────────

  /**
   * GET /groups/:id/posts — list group posts
   */
  async getGroupPosts(groupId: string) {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    return this.prisma.group_posts.findMany({
      where: { group_id: groupId },
      orderBy: { created_at: 'desc' },
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true },
        },
      },
    });
  }

  /**
   * POST /groups/:id/posts — create a group post (members only)
   */
  async createGroupPost(groupId: string, userId: string, dto: CreateGroupPostDto) {
    await this.assertMember(groupId, userId);

    return this.prisma.group_posts.create({
      data: {
        group_id: groupId,
        user_id: userId,
        content: dto.content,
        image_url: dto.image_url || null,
      },
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true },
        },
      },
    });
  }

  /**
   * DELETE /group-posts/:id — delete a group post (author or admin)
   */
  async deleteGroupPost(postId: string, userId: string) {
    const post = await this.prisma.group_posts.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Group post not found');

    // Allow deletion by author or group admin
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
    return { message: 'Group post deleted' };
  }

  // ─── EVENTS ───────────────────────────────────────────

  /**
   * POST /groups/:id/events — create an event (members only)
   */
  async createEvent(groupId: string, userId: string, dto: CreateEventDto) {
    await this.assertMember(groupId, userId);

    return this.prisma.events.create({
      data: {
        group_id: groupId,
        creator_id: userId,
        title: dto.title,
        description: dto.description || null,
        event_date: new Date(dto.event_date),
      },
      include: {
        users: { select: { id: true, first_last_name: true, avatar_url: true } },
      },
    });
  }

  /**
   * GET /groups/:id/events — list group events
   */
  async getEvents(groupId: string) {
    const group = await this.prisma.groups.findUnique({ where: { id: groupId } });
    if (!group) throw new NotFoundException('Group not found');

    return this.prisma.events.findMany({
      where: { group_id: groupId },
      orderBy: { event_date: 'asc' },
      include: {
        users: { select: { id: true, first_last_name: true, avatar_url: true } },
        _count: { select: { event_responses: true } },
      },
    });
  }

  /**
   * POST /events/:id/respond — RSVP to an event
   */
  async respondToEvent(eventId: string, userId: string, response: string) {
    const event = await this.prisma.events.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Event not found');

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

    return { message: `RSVP updated to: ${response}` };
  }

  /**
   * GET /events/:id — get event details with responses
   */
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
