import { create } from 'zustand';
import api from '@/lib/axios';

export type NotificationType =
  | 'like'
  | 'comment'
  | 'follow'
  | 'follow_request'
  | 'follow_accepted'
  | 'group_invite'
  | 'message'
  | 'reaction'
  | 'event'
  | string;

export interface AppNotification {
  id: string;
  type: NotificationType;
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  referenceId?: string;
  message?: string;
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
  reset: () => void;
}

export const mapApiNotification = (n: Record<string, any>): AppNotification => ({
  id: n.id,
  type: (n.type || 'like') as NotificationType,
  actorId: n.actor?.id || n.actor_id || 'unknown',
  actorName: n.actor?.first_last_name || n.actor_name || 'Someone',
  actorAvatar: n.actor?.avatar_url || n.actor_avatar || undefined,
  referenceId: n.reference_id || undefined,
  message: n.message || undefined,
  isRead: Boolean(n.is_read),
  createdAt: n.created_at || new Date().toISOString(),
});

export const useNotificationStore = create<NotificationState>((set) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,

  fetchNotifications: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/notifications');
      const items = Array.isArray(response.data) ? response.data : [];
      const notifications = items.map(mapApiNotification);
      set({
        notifications,
        unreadCount: notifications.filter((n: AppNotification) => !n.isRead).length,
        isLoading: false,
      });
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      set({ isLoading: false });
    }
  },

  fetchUnreadCount: async () => {
    try {
      const response = await api.get('/notifications/unread-count');
      const count = response.data?.unread_count ?? response.data?.count ?? 0;
      set({ unreadCount: typeof count === 'number' ? count : 0 });
    } catch (error) {
      console.error('Failed to fetch unread count:', error);
    }
  },

  markAsRead: async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      set((state) => {
        const target = state.notifications.find((n) => n.id === id);
        const wasUnread = target && !target.isRead;
        return {
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, isRead: true } : n,
          ),
          unreadCount: wasUnread ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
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
        notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
        unreadCount: 0,
      }));
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  },

  addNotification: (notification) =>
    set((state) => {
      if (state.notifications.some((n) => n.id === notification.id)) return state;
      return {
        notifications: [notification, ...state.notifications],
        unreadCount: state.unreadCount + (notification.isRead ? 0 : 1),
      };
    }),

  reset: () => set({ notifications: [], unreadCount: 0, isLoading: false }),
}));
