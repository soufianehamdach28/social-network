import { create } from 'zustand';
import api from '@/lib/axios';

export interface ChatParticipant {
  id: string;
  name: string;
  avatarUrl?: string;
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
  unreadCount: number;
  updatedAt: string;
}

interface ChatState {
  chats: Chat[];
  messages: Record<string, ChatMessage[]>;
  isLoading: boolean;
  fetchChats: () => Promise<void>;
  fetchMessages: (chatId: string) => Promise<void>;
  sendMessage: (chatId: string, content: string) => Promise<void>;
  createConversation: (participantId: string) => Promise<string>;
  addMessage: (message: ChatMessage) => void;
  markAsRead: (chatId: string) => Promise<void>;
  reset: () => void;
}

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
    },
    lastMessage: conv.last_message?.content || 'No messages yet',
    unreadCount: 0,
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
  isLoading: false,

  fetchChats: async () => {
    set({ isLoading: true });
    try {
      const { useAuthStore } = await import('./useAuthStore');
      const currentUserId = useAuthStore.getState().user?.id;
      if (!currentUserId) {
        set({ chats: [], isLoading: false });
        return;
      }

      const response = await api.get('/conversations');
      const items = Array.isArray(response.data) ? response.data : [];
      const chats = items.map((c: Record<string, any>) => mapApiChat(c, currentUserId));
      set({ chats, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch chats:', error);
      set({ isLoading: false });
    }
  },

  fetchMessages: async (chatId) => {
    try {
      const response = await api.get(`/conversations/${chatId}/messages`);
      // Backend returns { messages: Message[], has_more, next_cursor }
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
    const { useAuthStore } = await import('./useAuthStore');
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
        return { chats: [mapped, ...state.chats] };
      });
    }

    return created.id;
  },

  addMessage: (message) =>
    set((state) => {
      const chatId = message.chatId;
      const existingMessages = state.messages[chatId] || [];
      if (existingMessages.some((m) => m.id === message.id)) return state;

      const updatedMessages = {
        ...state.messages,
        [chatId]: [...existingMessages, message],
      };

      const updatedChats = state.chats.map((chat) =>
        chat.id === chatId
          ? { ...chat, lastMessage: message.content, updatedAt: message.createdAt }
          : chat,
      );

      updatedChats.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );

      return {
        messages: updatedMessages,
        chats: updatedChats,
      };
    }),

  markAsRead: async (chatId) => {
    set((state) => ({
      chats: state.chats.map((chat) =>
        chat.id === chatId ? { ...chat, unreadCount: 0 } : chat,
      ),
    }));
  },

  reset: () => set({ chats: [], messages: {}, isLoading: false }),
}));
