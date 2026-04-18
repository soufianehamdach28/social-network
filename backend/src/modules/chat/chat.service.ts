import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class ChatService {
  constructor(private prisma: PrismaService) {}

  /**
   * GET /conversations — list all conversations for a user
   * Returns the last message in each conversation for preview.
   */
  async getConversations(userId: string) {
    const conversations = await this.prisma.conversations.findMany({
      where: {
        participants: { some: { user_id: userId } },
      },
      orderBy: { updated_at: 'desc' },
      include: {
        participants: {
          include: {
            users: {
              select: { id: true, first_last_name: true, avatar_url: true },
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

    return conversations.map((c) => ({
      id: c.id,
      is_group: c.is_group,
      title: c.title,
      created_at: c.created_at,
      updated_at: c.updated_at,
      message_count: c._count.messages,
      last_message: c.messages[0] || null,
      participants: c.participants.map((p) => p.users),
    }));
  }

  /**
   * POST /conversations — create a new conversation
   * For 1-on-1: checks if one already exists between the two users.
   */
  async createConversation(userId: string, participantIds: string[], isGroup: boolean, title?: string) {
    // For 1-on-1 conversations, check if one already exists
    if (!isGroup && participantIds.length === 1) {
      const targetId = participantIds[0];
      const existing = await this.prisma.conversations.findFirst({
        where: {
          is_group: false,
          AND: [
            { messages: { some: { sender_id: userId } } },
            { messages: { some: { sender_id: targetId } } },
          ],
        },
      });

      if (existing) return existing;
    }

    const conversation = await this.prisma.conversations.create({
      data: {
        is_group: isGroup,
        title: title || null,
        participants: {
          create: [
            { user_id: userId },
            ...participantIds.map((id) => ({ user_id: id })),
          ],
        },
      },
    });

    // Send a system-like initial message from creator
    await this.prisma.messages.create({
      data: {
        conversation_id: conversation.id,
        sender_id: userId,
        content: isGroup ? 'Group conversation started' : 'Conversation started',
        status: 'sent',
      },
    });

    return conversation;
  }

  /**
   * GET /conversations/:id/messages — paginated message history
   */
  async getMessages(conversationId: string, limit = 50, cursor?: string) {
    const conversation = await this.prisma.conversations.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) throw new NotFoundException('Conversation not found');

    const messages = await this.prisma.messages.findMany({
      where: { conversation_id: conversationId },
      orderBy: { created_at: 'desc' },
      take: limit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true },
        },
      },
    });

    return {
      messages: messages.reverse(), // Return in chronological order
      has_more: messages.length === limit,
      next_cursor: messages.length > 0 ? messages[0].id : null,
    };
  }

  /**
   * Save a message to the database (called by both REST and WebSocket)
   */
  async saveMessage(conversationId: string, senderId: string, content: string) {
    const conversation = await this.prisma.conversations.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) throw new NotFoundException('Conversation not found');

    const message = await this.prisma.messages.create({
      data: {
        conversation_id: conversationId,
        sender_id: senderId,
        content,
        status: 'sent',
      },
      include: {
        users: {
          select: { id: true, first_last_name: true, avatar_url: true },
        },
      },
    });

    // Update conversation's updated_at timestamp
    await this.prisma.conversations.update({
      where: { id: conversationId },
      data: { updated_at: new Date() },
    });

    return message;
  }

  /**
   * Mark messages as delivered/seen
   */
  async updateMessageStatus(messageId: string, status: 'delivered' | 'seen') {
    return this.prisma.messages.update({
      where: { id: messageId },
      data: { status },
    });
  }
}
