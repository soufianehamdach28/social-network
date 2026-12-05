import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService) {}

  /**
   * Verify user is a participant of the conversation.
   */
  async assertParticipant(conversationId: string, userId: string) {
    const conversation = await this.prisma.conversations.findUnique({
      where: { id: conversationId },
      select: { id: true },
    });
    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    const membership = await this.prisma.conversation_participants.findUnique({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: userId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a participant of this conversation');
    }
  }

  /**
   * GET /conversations — list all conversations for a user
   */
  async getConversations(userId: string) {
    const conversations = await this.prisma.conversations.findMany({
      where: {
        participants: { some: { user_id: userId } },
      },
      orderBy: { updated_at: 'desc' },
      take: 50,
      include: {
        participants: {
          include: {
            users: {
              select: { id: true, first_last_name: true, avatar_url: true, is_online: true, last_seen: true },
            },
          },
        },
        messages: {
          orderBy: { created_at: 'desc' },
          take: 1,
        },
        _count: { select: { messages: true } },
      },
    });

    const convIds = conversations.map((c) => c.id);
    const unreadRows =
      convIds.length > 0
        ? await this.prisma.messages.groupBy({
            by: ['conversation_id'],
            where: {
              conversation_id: { in: convIds },
              sender_id: { not: userId },
              OR: [{ status: null }, { status: { not: 'seen' } }],
            },
            _count: { id: true },
          })
        : [];
    const unreadMap = new Map(unreadRows.map((r) => [r.conversation_id, r._count.id]));

    return conversations.map((c) => ({
      id: c.id,
      is_group: c.is_group,
      title: c.title,
      created_at: c.created_at,
      updated_at: c.updated_at,
      message_count: c._count.messages,
      unread_count: unreadMap.get(c.id) || 0,
      last_message: c.messages[0] || null,
      participants: c.participants.map((p) => p.users),
    }));
  }

  /**
   * POST /conversations — create a new conversation
   * Deduplicates 1-on-1 conversations by participants and blocks conversations with blocked users.
   */
  async createConversation(
    userId: string,
    participantIds: string[],
    isGroup: boolean,
    title?: string,
  ) {
    const uniqueOthers = Array.from(new Set(participantIds.filter((id) => id && id !== userId)));
    if (uniqueOthers.length === 0) {
      throw new BadRequestException('At least one other participant is required');
    }

    // Ensure all target users exist and are not deleted
    const activeTargets = await this.prisma.users.findMany({
      where: { id: { in: uniqueOthers }, deleted_at: null },
      select: { id: true },
    });
    if (activeTargets.length !== uniqueOthers.length) {
      throw new NotFoundException('One or more participants were not found');
    }

    // Check blocked_users in both directions
    const blocked = await this.prisma.blocked_users.findFirst({
      where: {
        OR: [
          { blocker_id: userId, blocked_id: { in: uniqueOthers } },
          { blocker_id: { in: uniqueOthers }, blocked_id: userId },
        ],
      },
    });
    if (blocked) {
      throw new ForbiddenException('Cannot create a conversation with a blocked user');
    }

    // Deduplicate 1-on-1 conversations using conversation_participants
    if (!isGroup && uniqueOthers.length === 1) {
      const targetId = uniqueOthers[0];
      const existing = await this.prisma.conversations.findFirst({
        where: {
          is_group: false,
          AND: [
            { participants: { some: { user_id: userId } } },
            { participants: { some: { user_id: targetId } } },
          ],
        },
        include: {
          participants: {
            include: {
              users: {
                select: { id: true, first_last_name: true, avatar_url: true, is_online: true, last_seen: true },
              },
            },
          },
          messages: { orderBy: { created_at: 'desc' }, take: 1 },
          _count: { select: { messages: true } },
        },
      });

      if (existing) {
        return {
          id: existing.id,
          is_group: existing.is_group,
          title: existing.title,
          created_at: existing.created_at,
          updated_at: existing.updated_at,
          message_count: existing._count.messages,
          last_message: existing.messages[0] || null,
          participants: existing.participants.map((p) => p.users),
        };
      }
    }

    const allParticipantIds = [userId, ...uniqueOthers];

    const created = await this.prisma.$transaction(async (tx) => {
      const conversation = await tx.conversations.create({
        data: {
          is_group: isGroup,
          title: title?.trim() || null,
          participants: {
            create: allParticipantIds.map((id) => ({ user_id: id })),
          },
        },
        include: {
          participants: {
            include: {
              users: {
                select: { id: true, first_last_name: true, avatar_url: true, is_online: true, last_seen: true },
              },
            },
          },
        },
      });

      const initialMessage = await tx.messages.create({
        data: {
          conversation_id: conversation.id,
          sender_id: userId,
          content: isGroup ? 'Group conversation started' : 'Conversation started',
          status: 'sent',
        },
      });

      return { conversation, initialMessage };
    });

    return {
      id: created.conversation.id,
      is_group: created.conversation.is_group,
      title: created.conversation.title,
      created_at: created.conversation.created_at,
      updated_at: created.conversation.updated_at,
      message_count: 1,
      last_message: created.initialMessage,
      participants: created.conversation.participants.map((p) => p.users),
    };
  }

  /**
   * GET /conversations/:id/messages — paginated message history (participants only)
   */
  async getMessages(conversationId: string, userId: string, limit = 50, cursor?: string) {
    await this.assertParticipant(conversationId, userId);

    const safeLimit = Number.isFinite(limit) ? Math.min(Math.max(Math.trunc(limit), 1), 100) : 50;

    const messages = await this.prisma.messages.findMany({
      where: { conversation_id: conversationId },
      orderBy: { created_at: 'desc' },
      take: safeLimit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true },
        },
      },
    });

    const chronological = [...messages].reverse();

    return {
      messages: chronological,
      has_more: messages.length === safeLimit,
      next_cursor: chronological.length > 0 ? chronological[0].id : null,
    };
  }

  /**
   * Save a message to the database (participants only; called by both REST and WebSocket)
   */
  async saveMessage(conversationId: string, senderId: string, content: string) {
    await this.assertParticipant(conversationId, senderId);

    const trimmed = content?.trim();
    if (!trimmed) {
      throw new BadRequestException('Message content cannot be empty');
    }

    const message = await this.prisma.$transaction(async (tx) => {
      const created = await tx.messages.create({
        data: {
          conversation_id: conversationId,
          sender_id: senderId,
          content: trimmed,
          status: 'sent',
        },
        include: {
          users: {
            select: { id: true, first_last_name: true, avatar_url: true },
          },
        },
      });

      await tx.conversations.update({
        where: { id: conversationId },
        data: { updated_at: new Date() },
      });

      return created;
    });

    return message;
  }

  /**
   * Mark a message as delivered/seen (verifies membership & conversation ownership)
   */
  async updateMessageStatus(
    messageId: string,
    conversationId: string,
    viewerId: string,
    status: 'delivered' | 'seen',
  ) {
    await this.assertParticipant(conversationId, viewerId);

    const existing = await this.prisma.messages.findUnique({
      where: { id: messageId },
      select: { id: true, conversation_id: true, sender_id: true },
    });

    if (!existing || existing.conversation_id !== conversationId) {
      throw new NotFoundException('Message not found in this conversation');
    }

    if (existing.sender_id === viewerId) {
      return existing;
    }

    return this.prisma.messages.update({
      where: { id: messageId },
      data: { status },
    });
  }

  /**
   * Return all participant user IDs for a conversation (for real-time socket broadcasts).
   */
  async getParticipantIds(conversationId: string): Promise<string[]> {
    const rows = await this.prisma.conversation_participants.findMany({
      where: { conversation_id: conversationId },
      select: { user_id: true },
    });
    return rows.map((r) => r.user_id);
  }

  /**
   * PATCH /conversations/:id/read — mark all incoming unread messages in a conversation as seen
   */
  async markConversationAsRead(conversationId: string, viewerId: string) {
    await this.assertParticipant(conversationId, viewerId);

    const result = await this.prisma.messages.updateMany({
      where: {
        conversation_id: conversationId,
        sender_id: { not: viewerId },
        OR: [{ status: null }, { status: { not: 'seen' } }],
      },
      data: { status: 'seen' },
    });

    return {
      conversation_id: conversationId,
      updated: result.count,
    };
  }
}
