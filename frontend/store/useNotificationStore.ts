import { create } from 'zustand';
import api from '@/lib/axios';

export type NotificationType =
  | 'like'
  | 'comment'
  | 'repost'
  | 'follow'
  | 'follow_request'
  | 'follow_accepted'
  | 'group_invite'
  | 'message'
  | 'reaction'
  | 'event'
  | string;

export interface NotificationPostPreview {
  id: string;
  excerpt: string;
  imageUrl?: string;
}

export interface AppNotification {
  id: string;
  type: NotificationType;
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  referenceId?: string;
  message?: string;
  postPreview?: NotificationPostPreview | null;
  actorFollowStatus?: 'following' | 'pending' | 'none';
  actorFollowRequestId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface IncomingFollowRequest {
  requestId: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    avatarUrl?: string;
    isOnline?: boolean;
  };
}

interface NotificationState {
  notifications: AppNotification[];
  followRequests: IncomingFollowRequest[];
  unreadCount: number;
  isLoading: boolean;
  fetchNotifications: (options?: { force?: boolean }) => Promise<void>;
  fetchFollowRequests: (options?: { force?: boolean }) => Promise<void>;
  fetchUnreadCount: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  removeNotification: (id: string) => Promise<void>;
  acceptFollowRequest: (requestId: string) => Promise<void>;
  declineFollowRequest: (requestId: string) => Promise<void>;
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
  postPreview: n.post_preview
    ? {
        id: n.post_preview.id,
        excerpt: n.post_preview.excerpt || '',
        imageUrl: n.post_preview.image_url || undefined,
      }
    : null,
  actorFollowStatus: n.actor_follow_status || undefined,
  actorFollowRequestId: n.actor_follow_request_id || null,
  isRead: Boolean(n.is_read),
  createdAt: n.created_at || new Date().toISOString(),
});

const NOTIF_FRESH_TTL = 20_000;
let notificationsFetchedAt = 0;
let followRequestsFetchedAt = 0;

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  followRequests: [],
  unreadCount: 0,
  isLoading: false,

  fetchNotifications: async (options) => {
    const now = Date.now();
    const hasCached = notificationsFetchedAt > 0;
    if (!options?.force && hasCached && now - notificationsFetchedAt < NOTIF_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isLoading: true });
    try {
      const [listRes, countRes] = await Promise.all([
        api.get('/notifications'),
        api.get('/notifications/unread-count').catch(() => null),
      ]);
      const items = Array.isArray(listRes.data) ? listRes.data : [];
      const notifications = items
        .map(mapApiNotification)
        .filter((n) => n.type !== 'message');

      const serverUnread = countRes?.data?.unread_count ?? countRes?.data?.count;
      const unreadCount =
        typeof serverUnread === 'number'
          ? serverUnread
          : notifications.filter((n) => !n.isRead).length;

      notificationsFetchedAt = Date.now();
      set({
        notifications,
        unreadCount,
        isLoading: false,
      });

      // Hydrate actor follow statuses into useUserStore for inline "Follow back" buttons
      const followActors = notifications
        .filter((n) => n.actorId && n.actorId !== 'unknown' && n.actorFollowStatus)
        .map((n) => ({
          id: n.actorId,
          status: n.actorFollowStatus,
          requestId: n.actorFollowRequestId,
        }));
      if (followActors.length > 0) {
        const { useUserStore } = await import('./useUserStore');
        useUserStore.getState().hydrateFollowStatuses(followActors);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      set({ isLoading: false });
    }
  },

  fetchFollowRequests: async (options) => {
    const now = Date.now();
    if (!options?.force && followRequestsFetchedAt > 0 && now - followRequestsFetchedAt < NOTIF_FRESH_TTL) {
      return;
    }
    try {
      const response = await api.get('/follow-requests/incoming');
      const items = Array.isArray(response.data) ? response.data : [];
      const followRequests: IncomingFollowRequest[] = items
        .filter((r: any) => r?.request_id && r?.user?.id)
        .map((r: any) => ({
          requestId: r.request_id,
          createdAt: r.created_at || new Date().toISOString(),
          user: {
            id: r.user.id,
            name: r.user.first_last_name || 'Sayplaza user',
            avatarUrl: r.user.avatar_url || undefined,
            isOnline: Boolean(r.user.is_online),
          },
        }));
      followRequestsFetchedAt = Date.now();
      set({ followRequests });
    } catch (error) {
      console.error('Failed to fetch incoming follow requests:', error);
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
    const target = get().notifications.find((n) => n.id === id);
    if (!target || target.isRead) return;

    // Optimistically mark read before navigation completes
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, isRead: true } : n,
      ),
      unreadCount: Math.max(0, state.unreadCount - 1),
    }));

    try {
      await api.patch(`/notifications/${id}/read`);
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, isRead: false } : n,
        ),
        unreadCount: state.unreadCount + 1,
      }));
    }
  },

  markAllAsRead: async () => {
    const prevNotifications = get().notifications;
    const prevUnread = get().unreadCount;

    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));

    try {
      await api.patch('/notifications/read-all');
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
      set({ notifications: prevNotifications, unreadCount: prevUnread });
    }
  },

  removeNotification: async (id) => {
    const prevNotifications = get().notifications;
    const prevUnread = get().unreadCount;
    const target = prevNotifications.find((n) => n.id === id);
    if (!target) return;

    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
      unreadCount: !target.isRead ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
    }));

    try {
      await api.delete(`/notifications/${id}`);
    } catch (error) {
      console.error('Failed to remove notification:', error);
      set({ notifications: prevNotifications, unreadCount: prevUnread });
    }
  },

  acceptFollowRequest: async (requestId) => {
    await api.patch(`/follow-requests/${requestId}/accept`);
    set((state) => ({
      followRequests: state.followRequests.filter((r) => r.requestId !== requestId),
    }));
  },

  declineFollowRequest: async (requestId) => {
    await api.patch(`/follow-requests/${requestId}/decline`);
    set((state) => ({
      followRequests: state.followRequests.filter((r) => r.requestId !== requestId),
    }));
  },

  addNotification: (notification) => {
    if (notification.type === 'message') return;
    set((state) => {
      if (state.notifications.some((n) => n.id === notification.id)) return state;
      return {
        notifications: [notification, ...state.notifications],
        unreadCount: state.unreadCount + (notification.isRead ? 0 : 1),
      };
    });

    if (notification.type === 'follow_request') {
      void get().fetchFollowRequests({ force: true });
    }
  },

  reset: () => {
    notificationsFetchedAt = 0;
    followRequestsFetchedAt = 0;
    set({
      notifications: [],
      followRequests: [],
      unreadCount: 0,
      isLoading: false,
    });
  },
}));
