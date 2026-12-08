import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger, Optional } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ChatService } from './chat.service';
import { PrismaService } from '../../prisma.service';
import { PushService } from '../notifications/push.service';
import { getCorsOrigins } from '../../common/utils/cors.util';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@WebSocketGateway({
  cors: {
    origin: getCorsOrigins(),
    credentials: true,
  },
  namespace: '/chat',
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  // Track online users: userId → Set of socket IDs
  private onlineUsers = new Map<string, Set<string>>();

  constructor(
    private jwtService: JwtService,
    private chatService: ChatService,
    private prisma: PrismaService,
    @Optional() private pushService?: PushService,
  ) {}

  private extractToken(client: Socket): string | null {
    const raw =
      (client.handshake.auth?.token as string | undefined) ||
      (client.handshake.headers?.authorization as string | undefined);
    if (!raw || typeof raw !== 'string') return null;
    const token = raw.replace(/^Bearer\s+/i, '').trim();
    return token || null;
  }

  // ─── CONNECTION LIFECYCLE ─────────────────────────────

  async handleConnection(client: Socket) {
    try {
      const token = this.extractToken(client);
      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token);
      const userId: string = payload.sub;

      // Verify user is not deleted and session is active
      const [user, activeSession] = await Promise.all([
        this.prisma.users.findFirst({
          where: { id: userId, deleted_at: null },
          select: { id: true },
        }),
        this.prisma.sessions.findFirst({
          where: { user_id: userId, token, expires_at: { gt: new Date() } },
          select: { id: true },
        }),
      ]);

      if (!user || !activeSession) {
        client.disconnect();
        return;
      }

      client.data.userId = userId;

      if (!this.onlineUsers.has(userId)) {
        this.onlineUsers.set(userId, new Set());
      }
      this.onlineUsers.get(userId)!.add(client.id);

      const now = new Date();
      await this.prisma.users.updateMany({
        where: { id: userId, deleted_at: null },
        data: { is_online: true, last_seen: now },
      });

      client.join(`user:${userId}`);
      this.server.emit('userOnline', { userId, lastSeen: now.toISOString() });
      this.logger.log(`User ${userId} connected`);
    } catch {
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    if (!userId) return;

    try {
      const sockets = this.onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(client.id);
        if (sockets.size === 0) {
          this.onlineUsers.delete(userId);

          const now = new Date();
          await this.prisma.users.updateMany({
            where: { id: userId, deleted_at: null },
            data: { is_online: false, last_seen: now },
          });

          this.server.emit('userOffline', { userId, lastSeen: now.toISOString() });
        }
      }
      this.logger.log(`User ${userId} disconnected`);
    } catch (error) {
      this.logger.warn(`Error during disconnect cleanup for ${userId}: ${(error as Error).message}`);
    }
  }

  // ─── CHAT EVENTS ─────────────────────────────────────

  @SubscribeMessage('joinConversation')
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId?: string },
  ) {
    const userId = client.data.userId;
    const conversationId = data?.conversationId;
    if (!userId || !conversationId || !UUID_REGEX.test(conversationId)) {
      return { event: 'error', data: { message: 'Invalid conversationId' } };
    }

    try {
      await this.chatService.assertParticipant(conversationId, userId);
      client.join(`conversation:${conversationId}`);
      return { event: 'joinedConversation', data: { conversationId } };
    } catch (error) {
      return { event: 'error', data: { message: (error as Error).message } };
    }
  }

  @SubscribeMessage('leaveConversation')
  handleLeaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId?: string },
  ) {
    const conversationId = data?.conversationId;
    if (!conversationId || !UUID_REGEX.test(conversationId)) {
      return { event: 'error', data: { message: 'Invalid conversationId' } };
    }

    client.leave(`conversation:${conversationId}`);
    return { event: 'leftConversation', data: { conversationId } };
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId?: string; content?: string },
  ) {
    const userId = client.data.userId;
    const conversationId = data?.conversationId;
    const content = data?.content;

    if (!userId || !conversationId || !UUID_REGEX.test(conversationId) || typeof content !== 'string' || !content.trim()) {
      return { event: 'error', data: { message: 'Invalid message payload' } };
    }

    try {
      const message = await this.chatService.saveMessage(conversationId, userId, content);
      await this.emitNewMessage(conversationId, message);
      return { event: 'messageSent', data: message };
    } catch (error) {
      return { event: 'error', data: { message: (error as Error).message } };
    }
  }

  @SubscribeMessage('typingStart')
  async handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId?: string },
  ) {
    const userId = client.data.userId;
    const conversationId = data?.conversationId;
    if (!userId || !conversationId || !UUID_REGEX.test(conversationId)) return;

    try {
      await this.chatService.assertParticipant(conversationId, userId);
      client.to(`conversation:${conversationId}`).emit('userTyping', {
        userId,
        conversationId,
      });
    } catch {
      // Ignore unauthorized typing events
    }
  }

  @SubscribeMessage('typingStop')
  async handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId?: string },
  ) {
    const userId = client.data.userId;
    const conversationId = data?.conversationId;
    if (!userId || !conversationId || !UUID_REGEX.test(conversationId)) return;

    try {
      await this.chatService.assertParticipant(conversationId, userId);
      client.to(`conversation:${conversationId}`).emit('userStoppedTyping', {
        userId,
        conversationId,
      });
    } catch {
      // Ignore unauthorized typing events
    }
  }

  @SubscribeMessage('messageSeen')
  async handleMessageSeen(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { messageId?: string; conversationId?: string },
  ) {
    const userId = client.data.userId;
    const messageId = data?.messageId;
    const conversationId = data?.conversationId;

    if (
      !userId ||
      !messageId ||
      !conversationId ||
      !UUID_REGEX.test(messageId) ||
      !UUID_REGEX.test(conversationId)
    ) {
      return { event: 'error', data: { message: 'Invalid messageSeen payload' } };
    }

    try {
      await this.chatService.updateMessageStatus(messageId, conversationId, userId, 'seen');
      client.to(`conversation:${conversationId}`).emit('messageRead', {
        messageId,
        readBy: userId,
      });
    } catch (error) {
      return { event: 'error', data: { message: (error as Error).message } };
    }
  }

  // ─── HELPERS ──────────────────────────────────────────

  async emitNewMessage(conversationId: string, message: any) {
    if (!this.server) return;
    try {
      const participantIds = await this.chatService.getParticipantIds(conversationId);
      const rooms = [
        `conversation:${conversationId}`,
        ...participantIds.map((id) => `user:${id}`),
      ];
      this.server.to(rooms).emit('newMessage', message);

      if (this.pushService && message?.sender_id && typeof message?.content === 'string') {
        const senderName = message?.users?.first_last_name || 'New message';
        const senderAvatar = message?.users?.avatar_url || null;
        void this.pushService.notifyMessageRecipients(
          conversationId,
          message.sender_id,
          senderName,
          message.content,
          participantIds,
          senderAvatar,
        );
      }
    } catch {
      this.server.to(`conversation:${conversationId}`).emit('newMessage', message);
    }
  }

  async emitConversationRead(userId: string, conversationId: string) {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit('conversationRead', { conversationId });
    try {
      const participantIds = await this.chatService.getParticipantIds(conversationId);
      const rooms = [
        `conversation:${conversationId}`,
        ...participantIds.filter((id) => id !== userId).map((id) => `user:${id}`),
      ];
      this.server.to(rooms).emit('messagesSeen', { conversationId, readBy: userId });
    } catch {
      this.server.to(`conversation:${conversationId}`).emit('messagesSeen', {
        conversationId,
        readBy: userId,
      });
    }
  }

  async emitMessageDeleted(conversationId: string, messageId: string) {
    if (!this.server) return;
    try {
      const participantIds = await this.chatService.getParticipantIds(conversationId);
      const rooms = [
        `conversation:${conversationId}`,
        ...participantIds.map((id) => `user:${id}`),
      ];
      this.server.to(rooms).emit('messageDeleted', { conversationId, messageId });
    } catch {
      this.server.to(`conversation:${conversationId}`).emit('messageDeleted', {
        conversationId,
        messageId,
      });
    }
  }

  async emitDisappearingUpdated(
    conversationId: string,
    disappearingAfterSeconds: number | null,
    updatedBy: string,
  ) {
    if (!this.server) return;
    const payload = { conversationId, disappearingAfterSeconds, updatedBy };
    try {
      const participantIds = await this.chatService.getParticipantIds(conversationId);
      const rooms = [
        `conversation:${conversationId}`,
        ...participantIds.map((id) => `user:${id}`),
      ];
      this.server.to(rooms).emit('disappearingUpdated', payload);
    } catch {
      this.server.to(`conversation:${conversationId}`).emit('disappearingUpdated', payload);
    }
  }

  getOnlineUsers(): string[] {
    return Array.from(this.onlineUsers.keys());
  }
}
