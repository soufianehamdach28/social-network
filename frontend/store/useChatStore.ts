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
}

const mapApiChat = (conv: any, currentUserId: string): Chat => {
  // Find the participant that isn't the current user
  const otherParticipant = conv.participants?.find((p: any) => p.id !== currentUserId) || conv.participants?.[0];
  
  return {
    id: conv.id,
    participant: {
      id: otherParticipant?.id || 'unknown',
      name: otherParticipant?.first_last_name || 'Anonymous User',
      avatarUrl: otherParticipant?.avatar_url,
    },
    lastMessage: conv.last_message?.content || 'No messages yet',
    unreadCount: 0,
    updatedAt: conv.updated_at || conv.created_at,
  };
};

const mapApiMessage = (m: any): ChatMessage => ({
  id: m.id,
  chatId: m.conversation_id,
  senderId: m.sender_id,
  content: m.content,
  createdAt: m.created_at,
});

export const useChatStore = create<ChatState>((set, get) => ({
  chats: [],
  messages: {},
  isLoading: false,

  fetchChats: async () => {
    set({ isLoading: true });
    try {
      // Read the current user ID from the auth store — no extra API call needed.
      const { useAuthStore } = await import('./useAuthStore');
      const currentUserId = useAuthStore.getState().user?.id;
      if (!currentUserId) {
        // Not authenticated yet; clear state and bail out gracefully.
        set({ chats: [], isLoading: false });
        return;
      }

      const response = await api.get('/conversations');
      const chats = response.data.map((c: any) => mapApiChat(c, currentUserId));
      set({ chats, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch chats:', error);
      set({ isLoading: false });
    }
  },


  fetchMessages: async (chatId) => {
    try {
      const response = await api.get(`/conversations/${chatId}/messages`);
      const messages = response.data.map(mapApiMessage);
      set((state) => ({
        messages: { ...state.messages, [chatId]: messages }
      }));
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    }
  },

  sendMessage: async (chatId, content) => {
    try {
      const response = await api.post(`/conversations/${chatId}/messages`, { content });
      const newMessage = mapApiMessage(response.data);
      get().addMessage(newMessage);
    } catch (error) {
      console.error('Failed to send message:', error);
      throw error;
    }
  },

  createConversation: async (participantId) => {
    try {
      const response = await api.post('/conversations', {
        participant_ids: [participantId],
        is_group: false
      });
      return response.data.id;
    } catch (error) {
      console.error('Failed to create conversation:', error);
      throw error;
    }
  },

  addMessage: (message) => set((state) => {
    const chatId = message.chatId;
    const existingMessages = state.messages[chatId] || [];
    
    // Avoid duplicates if message came via both REST and WebSocket
    if (existingMessages.some(m => m.id === message.id)) return state;

    const updatedMessages = {
      ...state.messages,
      [chatId]: [...existingMessages, message]
    };

    const updatedChats = state.chats.map(chat => 
      chat.id === chatId 
        ? { ...chat, lastMessage: message.content, updatedAt: message.createdAt } 
        : chat
    );

    // Sort chats
    updatedChats.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    return {
      messages: updatedMessages,
      chats: updatedChats
    };
  }),

  markAsRead: async (chatId) => {
    // In a real app, call API to mark messages as read
    set((state) => ({
      chats: state.chats.map(chat => 
        chat.id === chatId ? { ...chat, unreadCount: 0 } : chat
      )
    }));
  }
}));
