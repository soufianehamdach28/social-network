import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import { useChatStore } from './useChatStore';
import { useNotificationStore, mapApiNotification } from './useNotificationStore';

interface SocketState {
  chatSocket: Socket | null;
  notificationsSocket: Socket | null;
  isConnected: boolean;
  onlineUserIds: string[];
  typingUsers: Record<string, string[]>;
  connect: () => void;
  disconnect: () => void;
  joinConversation: (conversationId: string) => void;
  leaveConversation: (conversationId: string) => void;
  emitTypingStart: (conversationId: string) => void;
  emitTypingStop: (conversationId: string) => void;
  emitMessageSeen: (conversationId: string, messageId: string) => void;
}

const SOCKET_URL = process.env.NEXT_PUBLIC_WEBSOCKET_URL || 'http://localhost:8000';

export const useSocketStore = create<SocketState>((set, get) => ({
  chatSocket: null,
  notificationsSocket: null,
  isConnected: false,
  onlineUserIds: [],
  typingUsers: {},

  connect: () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('access_token');
    if (!token) return;

    // Tear down any stale sockets before connecting with the latest token
    if (get().chatSocket || get().notificationsSocket) {
      get().disconnect();
    }

    const chatSocket = io(`${SOCKET_URL}/chat`, {
      withCredentials: true,
      autoConnect: true,
      auth: { token },
    });

    chatSocket.on('connect', () => {
      set({ isConnected: true });
    });

    chatSocket.on('disconnect', () => {
      set({ isConnected: false });
    });

    chatSocket.on('newMessage', (message: Record<string, any>) => {
      if (!message?.id || !message?.conversation_id) return;
      useChatStore.getState().addMessage({
        id: message.id,
        chatId: message.conversation_id,
        senderId: message.sender_id,
        content: message.content,
        createdAt: message.created_at || new Date().toISOString(),
      });
    });

    chatSocket.on('conversationRead', ({ conversationId }: { conversationId: string }) => {
      if (!conversationId) return;
      useChatStore.getState().clearUnreadLocal(conversationId);
    });

    chatSocket.on('userOnline', ({ userId, lastSeen }: { userId: string; lastSeen?: string }) => {
      if (!userId) return;
      set((state) => ({
        onlineUserIds: state.onlineUserIds.includes(userId)
          ? state.onlineUserIds
          : [...state.onlineUserIds, userId],
      }));
      useChatStore.getState().updateParticipantPresence(userId, true, lastSeen);
    });

    chatSocket.on('userOffline', ({ userId, lastSeen }: { userId: string; lastSeen?: string }) => {
      if (!userId) return;
      set((state) => ({
        onlineUserIds: state.onlineUserIds.filter((id) => id !== userId),
      }));
      useChatStore.getState().updateParticipantPresence(userId, false, lastSeen);
    });

    chatSocket.on('userTyping', ({ userId, conversationId }: { userId: string; conversationId: string }) => {
      if (!userId || !conversationId) return;
      set((state) => {
        const current = state.typingUsers[conversationId] || [];
        if (current.includes(userId)) return state;
        return {
          typingUsers: { ...state.typingUsers, [conversationId]: [...current, userId] },
        };
      });
    });

    chatSocket.on('userStoppedTyping', ({ userId, conversationId }: { userId: string; conversationId: string }) => {
      if (!userId || !conversationId) return;
      set((state) => ({
        typingUsers: {
          ...state.typingUsers,
          [conversationId]: (state.typingUsers[conversationId] || []).filter((id) => id !== userId),
        },
      }));
    });

    const notificationsSocket = io(`${SOCKET_URL}/notifications`, {
      withCredentials: true,
      autoConnect: true,
      auth: { token },
    });

    notificationsSocket.on('notification', (raw: Record<string, any>) => {
      if (!raw?.id) return;
      useNotificationStore.getState().addNotification(mapApiNotification(raw));
    });

    set({ chatSocket, notificationsSocket });
  },

  disconnect: () => {
    const { chatSocket, notificationsSocket } = get();
    if (chatSocket) {
      chatSocket.removeAllListeners();
      chatSocket.disconnect();
    }
    if (notificationsSocket) {
      notificationsSocket.removeAllListeners();
      notificationsSocket.disconnect();
    }
    set({
      chatSocket: null,
      notificationsSocket: null,
      isConnected: false,
      onlineUserIds: [],
      typingUsers: {},
    });
  },

  joinConversation: (conversationId) => {
    const socket = get().chatSocket;
    if (socket && conversationId) {
      socket.emit('joinConversation', { conversationId });
    }
  },

  leaveConversation: (conversationId) => {
    const socket = get().chatSocket;
    if (socket && conversationId) {
      socket.emit('leaveConversation', { conversationId });
    }
  },

  emitTypingStart: (conversationId) => {
    const socket = get().chatSocket;
    if (socket && conversationId) {
      socket.emit('typingStart', { conversationId });
    }
  },

  emitTypingStop: (conversationId) => {
    const socket = get().chatSocket;
    if (socket && conversationId) {
      socket.emit('typingStop', { conversationId });
    }
  },

  emitMessageSeen: (conversationId, messageId) => {
    const socket = get().chatSocket;
    if (socket && conversationId && messageId) {
      socket.emit('messageSeen', { conversationId, messageId });
    }
  },
}));
