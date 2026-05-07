import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ChatService } from './chat.service';
import { PrismaService } from '../../prisma.service';

@WebSocketGateway({
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
  },
  namespace: '/chat',
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  // Track online users: userId → Set of socket IDs
  private onlineUsers = new Map<string, Set<string>>();

  constructor(
    private jwtService: JwtService,
    private chatService: ChatService,
    private prisma: PrismaService,
  ) {}

  // ─── CONNECTION LIFECYCLE ─────────────────────────────

  async handleConnection(client: Socket) {
    try {
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token);
      const userId = payload.sub;
      client.data.userId = userId;

      // Track online status
      if (!this.onlineUsers.has(userId)) {
        this.onlineUsers.set(userId, new Set());
      }
      this.onlineUsers.get(userId)!.add(client.id);

      // Update user online status in DB
      await this.prisma.users.update({
        where: { id: userId },
        data: { is_online: true, last_seen: new Date() },
      });

      // Join personal room
      client.join(`user:${userId}`);

      // Broadcast online status to all connected clients
      this.server.emit('userOnline', { userId });

      console.log(`[Chat] User ${userId} connected`);
    } catch {
      client.disconnect();
    }
  }

  async handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    if (!userId) return;

    const sockets = this.onlineUsers.get(userId);
    if (sockets) {
      sockets.delete(client.id);
      if (sockets.size === 0) {
        this.onlineUsers.delete(userId);

        // Update DB only when ALL tabs/devices disconnected
        await this.prisma.users.update({
          where: { id: userId },
          data: { is_online: false, last_seen: new Date() },
        });

        this.server.emit('userOffline', { userId });
      }
    }

    console.log(`[Chat] User ${userId} disconnected`);
  }

  // ─── CHAT EVENTS ─────────────────────────────────────

  /**
   * Client joins a conversation room to receive messages
   * Client emits: socket.emit('joinConversation', { conversationId })
   */
  @SubscribeMessage('joinConversation')
  handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.join(`conversation:${data.conversationId}`);
    console.log(`[Chat] User ${client.data.userId} joined conversation ${data.conversationId}`);
    return { event: 'joinedConversation', data: { conversationId: data.conversationId } };
  }

  /**
   * Client leaves a conversation room
   * Client emits: socket.emit('leaveConversation', { conversationId })
   */
  @SubscribeMessage('leaveConversation')
  handleLeaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.leave(`conversation:${data.conversationId}`);
    return { event: 'leftConversation', data: { conversationId: data.conversationId } };
  }

  /**
   * Client sends a message
   * Client emits: socket.emit('sendMessage', { conversationId, content })
   */
  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string; content: string },
  ) {
    const userId = client.data.userId;

    // Save to database
    const message = await this.chatService.saveMessage(
      data.conversationId,
      userId,
      data.content,
    );

    // Broadcast to everyone in the conversation room (including sender)
    this.server.to(`conversation:${data.conversationId}`).emit('newMessage', message);

    return { event: 'messageSent', data: message };
  }

  /**
   * Typing indicator start
   * Client emits: socket.emit('typingStart', { conversationId })
   */
  @SubscribeMessage('typingStart')
  handleTypingStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    // Broadcast to others in the room (not sender)
    client.to(`conversation:${data.conversationId}`).emit('userTyping', {
      userId: client.data.userId,
      conversationId: data.conversationId,
    });
  }

  /**
   * Typing indicator stop
   * Client emits: socket.emit('typingStop', { conversationId })
   */
  @SubscribeMessage('typingStop')
  handleTypingStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ) {
    client.to(`conversation:${data.conversationId}`).emit('userStoppedTyping', {
      userId: client.data.userId,
      conversationId: data.conversationId,
    });
  }

  /**
   * Mark message as seen
   * Client emits: socket.emit('messageSeen', { messageId, conversationId })
   */
  @SubscribeMessage('messageSeen')
  async handleMessageSeen(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { messageId: string; conversationId: string },
  ) {
    await this.chatService.updateMessageStatus(data.messageId, 'seen');

    // Notify sender that their message was seen
    client.to(`conversation:${data.conversationId}`).emit('messageRead', {
      messageId: data.messageId,
      readBy: client.data.userId,
    });
  }

  // ─── HELPERS ──────────────────────────────────────────

  /**
   * Get list of currently online user IDs
   */
  getOnlineUsers(): string[] {
    return Array.from(this.onlineUsers.keys());
  }
}
