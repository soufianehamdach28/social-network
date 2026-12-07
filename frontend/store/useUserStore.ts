import { create } from 'zustand';
import api from '@/lib/axios';

export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl?: string;
  bio?: string;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  repostsCount?: number;
  savedCount?: number;
  createdAt?: string;
  isOnline?: boolean;
  lastSeen?: string;
}

export type FollowStatus = 'none' | 'following' | 'pending';

interface UserState {
  profiles: Record<string, UserProfile>;
  followStatuses: Record<string, FollowStatus>;
  followRequestIds: Record<string, string | null>;
  loadedProfileIds: Record<string, boolean>;
  isLoading: boolean;
  fetchProfile: (id: string, options?: { force?: boolean }) => Promise<void>;
  fetchFollowStatus: (id: string) => Promise<void>;
  hydrateFollowStatuses: (
    items: Array<{ id: string; status?: string; requestId?: string | null }>,
  ) => void;
  toggleFollow: (id: string) => Promise<void>;
  updateCachedProfile: (id: string, patch: Partial<UserProfile>) => void;
  reset: () => void;
}

const normalizeFollowStatus = (raw?: string): FollowStatus => {
  if (raw === 'following') return 'following';
  if (raw === 'pending' || raw === 'requested') return 'pending';
  return 'none';
};

export const mapApiProfile = (p: Record<string, any>): UserProfile => {
  const [firstName, ...rest] = (p.first_last_name || '').trim().split(' ');
  return {
    id: p.id,
    firstName: firstName || '',
    lastName: rest.join(' ') || '',
    email: p.email || '',
    avatarUrl: p.avatar_url || undefined,
    bio: p.bio || '',
    isPrivate: Boolean(p.is_private),
    followersCount: p._count?.followers ?? p.followers_count ?? 0,
    followingCount: p._count?.following ?? p.following_count ?? 0,
    postsCount: p._count?.posts ?? p.posts_count ?? 0,
    repostsCount: p.reposts_count ?? undefined,
    savedCount: p.saved_count ?? undefined,
    createdAt: p.created_at || undefined,
    isOnline: Boolean(p.is_online),
    lastSeen: p.last_seen || undefined,
  };
};

const PROFILE_FRESH_TTL = 30_000;
const profileFetchedAt: Record<string, number> = {};

export const useUserStore = create<UserState>((set, get) => ({
  profiles: {},
  followStatuses: {},
  followRequestIds: {},
  loadedProfileIds: {},
  isLoading: false,

  fetchProfile: async (id, options) => {
    const now = Date.now();
    const lastFetched = profileFetchedAt[id] || 0;
    const hasCached = Boolean(get().profiles[id]);
    if (!options?.force && hasCached && now - lastFetched < PROFILE_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isLoading: true });
    try {
      const { useAuthStore } = await import('./useAuthStore');
      const currentUserId = useAuthStore.getState().user?.id;

      const response = await api.get(`/users/${id}`);
      const profile = mapApiProfile(response.data);
      profileFetchedAt[id] = Date.now();

      set((state) => ({
        profiles: { ...state.profiles, [id]: profile },
        loadedProfileIds: { ...state.loadedProfileIds, [id]: true },
        isLoading: false,
      }));

      if (currentUserId && currentUserId !== id) {
        if (response.data.follow_status) {
          set((state) => ({
            followStatuses: {
              ...state.followStatuses,
              [id]: normalizeFollowStatus(response.data.follow_status),
            },
            followRequestIds: {
              ...state.followRequestIds,
              [id]: response.data.follow_request_id || null,
            },
          }));
        } else {
          await get().fetchFollowStatus(id);
        }
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      set((state) => ({
        loadedProfileIds: { ...state.loadedProfileIds, [id]: true },
        isLoading: false,
      }));
    }
  },

  fetchFollowStatus: async (id) => {
    try {
      const response = await api.get(`/follows/status/${id}`);
      const status = normalizeFollowStatus(response.data?.status);
      set((state) => ({
        followStatuses: { ...state.followStatuses, [id]: status },
        followRequestIds: {
          ...state.followRequestIds,
          [id]: response.data?.request_id || null,
        },
      }));
    } catch (error) {
      console.error('Failed to fetch follow status:', error);
    }
  },

  hydrateFollowStatuses: (items) =>
    set((state) => {
      const nextStatuses = { ...state.followStatuses };
      const nextRequests = { ...state.followRequestIds };
      for (const item of items) {
        if (!item.id) continue;
        nextStatuses[item.id] = normalizeFollowStatus(item.status);
        nextRequests[item.id] = item.requestId ?? nextRequests[item.id] ?? null;
      }
      return {
        followStatuses: nextStatuses,
        followRequestIds: nextRequests,
      };
    }),

  toggleFollow: async (id) => {
    const currentStatus = get().followStatuses[id] || 'none';
    const requestId = get().followRequestIds[id];
    const profile = get().profiles[id];

    const nextStatus: FollowStatus =
      currentStatus === 'none'
        ? profile?.isPrivate
          ? 'pending'
          : 'following'
        : 'none';

    const followerDelta =
      currentStatus === 'none' && nextStatus === 'following'
        ? 1
        : currentStatus === 'following' && nextStatus === 'none'
          ? -1
          : 0;

    set((state) => ({
      followStatuses: { ...state.followStatuses, [id]: nextStatus },
      profiles: profile
        ? {
            ...state.profiles,
            [id]: {
              ...profile,
              followersCount: Math.max(0, profile.followersCount + followerDelta),
            },
          }
        : state.profiles,
    }));

    try {
      if (currentStatus === 'none') {
        const res = await api.post(`/follows/${id}`);
        const serverStatus = normalizeFollowStatus(res.data?.status || nextStatus);
        set((state) => ({
          followStatuses: { ...state.followStatuses, [id]: serverStatus },
          followRequestIds: {
            ...state.followRequestIds,
            [id]: res.data?.request_id || null,
          },
        }));
      } else if (currentStatus === 'pending' && requestId) {
        await api.delete(`/follow-requests/${requestId}`);
        set((state) => ({
          followRequestIds: { ...state.followRequestIds, [id]: null },
        }));
      } else {
        await api.delete(`/follows/${id}`);
        set((state) => ({
          followRequestIds: { ...state.followRequestIds, [id]: null },
        }));
      }
    } catch (error: any) {
      const statusCode = error?.response?.status;
      if (statusCode === 409 || statusCode === 404) {
        // Client state was out of sync with server; reconcile silently
        await get().fetchFollowStatus(id);
        return;
      }
      console.error('Failed to toggle follow:', error);
      set((state) => ({
        followStatuses: { ...state.followStatuses, [id]: currentStatus },
        profiles: profile ? { ...state.profiles, [id]: profile } : state.profiles,
      }));
    }
  },

  updateCachedProfile: (id, patch) =>
    set((state) => {
      const existing = state.profiles[id];
      if (!existing) return state;
      return {
        profiles: { ...state.profiles, [id]: { ...existing, ...patch } },
      };
    }),

  reset: () => {
    for (const key of Object.keys(profileFetchedAt)) {
      delete profileFetchedAt[key];
    }
    set({
      profiles: {},
      followStatuses: {},
      followRequestIds: {},
      loadedProfileIds: {},
      isLoading: false,
    });
  },
}));
