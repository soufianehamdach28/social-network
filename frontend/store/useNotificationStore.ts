import { create } from 'zustand';
import api from '@/lib/axios';

export type NotificationType = 'like' | 'comment' | 'follow' | 'group_invite';

export interface AppNotification {
  id: string;
  type: NotificationType;
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  referenceId?: string; // e.g., postId or groupId
  message?: string; // Optional context, like comment text
  isRead: boolean;
  createdAt: string;
}

interface NotificationState {
  notifications: AppNotification[];
  unreadCount: number;
  isLoading: boolean;
  fetchNotifications: () => Promise<void>;
  fetchUnreadCount: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  addNotification: (notification: AppNotification) => void;
}

const mapApiNotification = (n: Record<string, any>): AppNotification => ({
  id: n.id,
  type: n.type as NotificationType,
  actorId: n.actor_id || 'unknown',
  actorName: n.actor_name || 'Someone',
  actorAvatar: n.actor_avatar,
  referenceId: n.reference_id,
  message: n.message,
  isRead: n.is_read || false,
  createdAt: n.created_at,
});

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,

  fetchNotifications: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/notifications');
      const notifications = response.data.map(mapApiNotification);
      set({ 
        notifications, 
        unreadCount: notifications.filter((n: AppNotification) => !n.isRead).length,
        isLoading: false 
      });
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      set({ isLoading: false });
    }
  },

  fetchUnreadCount: async () => {
    try {
      const response = await api.get('/notifications/unread-count');
      set({ unreadCount: response.data.count });
    } catch (error) {
      console.error('Failed to fetch unread count:', error);
    }
  },

  markAsRead: async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      set((state) => {
        const newNotifications = state.notifications.map(n => 
          n.id === id ? { ...n, isRead: true } : n
        );
        return {
          notifications: newNotifications,
          unreadCount: Math.max(0, state.unreadCount - 1)
        };
      });
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  },

  markAllAsRead: async () => {
    try {
      await api.patch('/notifications/read-all');
      set((state) => ({
        notifications: state.notifications.map(n => ({ ...n, isRead: true })),
        unreadCount: 0
      }));
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  },

  addNotification: (notification) => set((state) => {
    // Avoid duplicates
    if (state.notifications.some(n => n.id === notification.id)) return state;

    const newNotifications = [notification, ...state.notifications];
    return {
      notifications: newNotifications,
      unreadCount: state.unreadCount + (notification.isRead ? 0 : 1)
    };
  })
}));
