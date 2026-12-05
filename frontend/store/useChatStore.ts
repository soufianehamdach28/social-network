import { create } from 'zustand';
import api from '@/lib/axios';
import { useAuthStore } from './useAuthStore';

export interface ChatParticipant {
  id: string;
  name: string;
  avatarUrl?: string;
  isOnline?: boolean;
  lastSeen?: string;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export interface Chat {
  id: string;
  isGroup: boolean;
  participant: ChatParticipant;
  lastMessage: string;
  lastMessageId?: string;
  lastMessageSenderId?: string;
  unreadCount: number;
  updatedAt: string;
}

interface ChatState {
  chats: Chat[];
  messages: Record<string, ChatMessage[]>;
  activeChatId: string | null;
  unreadCount: number;
  isLoading: boolean;
  setActiveChatId: (chatId: string | null) => void;
  fetchChats: () => Promise<void>;
  fetchMessages: (chatId: string) => Promise<void>;
  sendMessage: (chatId: string, content: string) => Promise<void>;
  createConversation: (participantId: string) => Promise<string>;
  addMessage: (message: ChatMessage) => void;
  updateParticipantPresence: (userId: string, isOnline: boolean, lastSeen?: string) => void;
  clearUnreadLocal: (chatId: string) => void;
  markAsRead: (chatId: string) => Promise<void>;
  reset: () => void;
}

const countUnreadConversations = (chats: Chat[]): number =>
  chats.filter((chat) => (chat.unreadCount || 0) > 0).length;

const mapApiChat = (conv: Record<string, any>, currentUserId: string): Chat => {
  const isGroup = Boolean(conv.is_group);
  const otherParticipant =
    conv.participants?.find((p: Record<string, any>) => p.id !== currentUserId) ||
    conv.participants?.[0];

  const displayName = isGroup
    ? conv.title || 'Group Chat'
    : otherParticipant?.first_last_name || 'Anonymous User';

  return {
    id: conv.id,
    isGroup,
    participant: {
      id: isGroup ? conv.id : otherParticipant?.id || 'unknown',
      name: displayName,
      avatarUrl: isGroup ? undefined : otherParticipant?.avatar_url || undefined,
      isOnline: isGroup ? false : Boolean(otherParticipant?.is_online),
      lastSeen: isGroup ? undefined : otherParticipant?.last_seen || undefined,
    },
    lastMessage: conv.last_message?.content || 'No messages yet',
    lastMessageId: conv.last_message?.id,
    lastMessageSenderId: conv.last_message?.sender_id,
    unreadCount: Number(conv.unread_count || 0),
    updatedAt: conv.updated_at || conv.created_at || new Date().toISOString(),
  };
};

const mapApiMessage = (m: Record<string, any>): ChatMessage => ({
  id: m.id,
  chatId: m.conversation_id,
  senderId: m.sender_id,
  content: m.content,
  createdAt: m.created_at || new Date().toISOString(),
});

export const useChatStore = create<ChatState>((set, get) => ({
  chats: [],
  messages: {},
  activeChatId: null,
  unreadCount: 0,
  isLoading: false,

  setActiveChatId: (chatId) => set({ activeChatId: chatId }),

  fetchChats: async () => {
    set({ isLoading: true });
    try {
      const currentUserId = useAuthStore.getState().user?.id;
      if (!currentUserId) {
        set({ chats: [], unreadCount: 0, isLoading: false });
        return;
      }

      const response = await api.get('/conversations');
      const items = Array.isArray(response.data) ? response.data : [];
      const activeId = get().activeChatId;
      const chats = items.map((c: Record<string, any>) => {
        const mapped = mapApiChat(c, currentUserId);
        return mapped.id === activeId ? { ...mapped, unreadCount: 0 } : mapped;
      });
      set({ chats, unreadCount: countUnreadConversations(chats), isLoading: false });
    } catch (error) {
      console.error('Failed to fetch chats:', error);
      set({ isLoading: false });
    }
  },

  fetchMessages: async (chatId) => {
    try {
      const response = await api.get(`/conversations/${chatId}/messages`);
      const raw = response.data;
      const items = Array.isArray(raw) ? raw : raw?.messages ?? [];
      const messages = items.map(mapApiMessage);
      set((state) => ({
        messages: { ...state.messages, [chatId]: messages },
      }));
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    }
  },

  sendMessage: async (chatId, content) => {
    const response = await api.post(`/conversations/${chatId}/messages`, { content });
    const newMessage = mapApiMessage(response.data);
    get().addMessage(newMessage);
  },

  createConversation: async (participantId) => {
    const currentUserId = useAuthStore.getState().user?.id || '';

    const response = await api.post('/conversations', {
      participant_ids: [participantId],
      is_group: false,
    });

    const created = response.data;
    if (created?.id) {
      const mapped = mapApiChat(created, currentUserId);
      set((state) => {
        if (state.chats.some((c) => c.id === mapped.id)) return state;
        const chats = [mapped, ...state.chats];
        return { chats, unreadCount: countUnreadConversations(chats) };
      });
    }

    return created.id;
  },

  addMessage: (message) => {
    const currentUserId = useAuthStore.getState().user?.id;
    let needsRefresh = false;

    set((state) => {
      const chatId = message.chatId;
      const existingMessages = state.messages[chatId] || [];
      if (existingMessages.some((m) => m.id === message.id)) return state;

      const updatedMessages = {
        ...state.messages,
        [chatId]: [...existingMessages, message],
      };

      const chatExists = state.chats.some((c) => c.id === chatId);
      if (!chatExists) {
        needsRefresh = true;
      }

      const isCurrentlyOpen = state.activeChatId === chatId;
      const isIncoming = currentUserId
        ? message.senderId !== currentUserId
        : true;

      const updatedChats = state.chats.map((chat) => {
        if (chat.id !== chatId) return chat;
        return {
          ...chat,
          lastMessage: message.content,
          lastMessageId: message.id,
          lastMessageSenderId: message.senderId,
          updatedAt: message.createdAt,
          unreadCount: isCurrentlyOpen
            ? 0
            : isIncoming
              ? (chat.unreadCount || 0) + 1
              : chat.unreadCount,
        };
      });

      updatedChats.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );

      return {
        messages: updatedMessages,
        chats: updatedChats,
        unreadCount: countUnreadConversations(updatedChats),
      };
    });

    if (needsRefresh) {
      void get().fetchChats();
    }

    // If this conversation is open right now, acknowledge read over Socket.IO + REST
    if (get().activeChatId === message.chatId && (!currentUserId || message.senderId !== currentUserId)) {
      void get().markAsRead(message.chatId);
    }
  },

  updateParticipantPresence: (userId, isOnline, lastSeen) =>
    set((state) => ({
      chats: state.chats.map((chat) =>
        !chat.isGroup && chat.participant.id === userId
          ? {
              ...chat,
              participant: {
                ...chat.participant,
                isOnline,
                lastSeen: lastSeen || new Date().toISOString(),
              },
            }
          : chat,
      ),
    })),

  clearUnreadLocal: (chatId) =>
    set((s) => {
      const chats = s.chats.map((chat) =>
        chat.id === chatId ? { ...chat, unreadCount: 0 } : chat,
      );
      return { chats, unreadCount: countUnreadConversations(chats) };
    }),

  markAsRead: async (chatId) => {
    const state = get();
    const { useSocketStore } = await import('./useSocketStore');
    const currentUserId = useAuthStore.getState().user?.id;

    // Optimistically clear badge immediately
    get().clearUnreadLocal(chatId);

    // Persist read state for ALL unread messages in PostgreSQL
    try {
      await api.patch(`/conversations/${chatId}/read`);
    } catch (error) {
      console.error('Failed to persist conversation read status:', error);
    }

    // Also emit Socket.IO read receipt for real-time updates
    const thread = state.messages[chatId] || [];
    const latestIncoming = [...thread]
      .reverse()
      .find((m) => currentUserId && m.senderId !== currentUserId);
    const chatMeta = state.chats.find((c) => c.id === chatId);
    const targetMsgId =
      latestIncoming?.id ||
      (chatMeta?.lastMessageSenderId !== currentUserId ? chatMeta?.lastMessageId : undefined);

    if (targetMsgId) {
      useSocketStore.getState().emitMessageSeen(chatId, targetMsgId);
    }
  },

  reset: () => set({ chats: [], messages: {}, activeChatId: null, unreadCount: 0, isLoading: false }),
}));
