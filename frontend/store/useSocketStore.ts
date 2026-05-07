import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';
import { useChatStore } from './useChatStore';

interface SocketState {
  socket: Socket | null;
  isConnected: boolean;
  connect: () => void;
  disconnect: () => void;
}

const SOCKET_URL = process.env.NEXT_PUBLIC_WEBSOCKET_URL || 'http://localhost:8000';

export const useSocketStore = create<SocketState>((set, get) => ({
  socket: null,
  isConnected: false,
  connect: () => {
    if (get().socket) return;

    const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;

    const socket = io(SOCKET_URL, {
      withCredentials: true,
      autoConnect: true,
      auth: {
        token: `Bearer ${token}`
      }
    });

    socket.on('connect', () => {
      set({ isConnected: true });
    });

    socket.on('disconnect', () => {
      set({ isConnected: false });
    });

    socket.on('new_message', (message: Record<string, any>) => {
      // Assuming message format is compatible or needs mapping
      useChatStore.getState().addMessage({
        id: message.id,
        chatId: message.conversation_id,
        senderId: message.sender_id,
        content: message.content,
        createdAt: message.created_at,
      });
    });

    set({ socket });
  },
  disconnect: () => {
    const { socket } = get();
    if (socket) {
      socket.disconnect();
      set({ socket: null, isConnected: false });
    }
  },
}));
