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
}

export type FollowStatus = 'none' | 'following' | 'requested';

interface UserState {
  profiles: Record<string, UserProfile>;
  followStatuses: Record<string, FollowStatus>;
  isLoading: boolean;
  fetchProfile: (id: string) => Promise<void>;
  fetchFollowStatus: (id: string) => Promise<void>;
  toggleFollow: (id: string) => Promise<void>;
}

const mapApiProfile = (p: Record<string, any>): UserProfile => {
  const [firstName, ...rest] = (p.first_last_name || '').split(' ');
  return {
    id: p.id,
    firstName: firstName || '',
    lastName: rest.join(' ') || '',
    email: p.email || '',
    avatarUrl: p.avatar_url,
    bio: p.bio || '',
    isPrivate: p.is_private || false,
    followersCount: p._count?.followers ?? p.followers_count ?? 0,
    followingCount: p._count?.following ?? p.following_count ?? 0,
    postsCount: p._count?.posts ?? p.posts_count ?? 0,
  };
};

export const useUserStore = create<UserState>((set, get) => ({
  profiles: {},
  followStatuses: {},
  isLoading: false,
  
  fetchProfile: async (id) => {
    set({ isLoading: true });
    try {
      const response = await api.get(`/users/${id}`);
      const profile = mapApiProfile(response.data);
      set((state) => ({
        profiles: { ...state.profiles, [id]: profile },
        isLoading: false
      }));
      
      // Also fetch follow status if viewing someone else's profile
      const currentStatus = response.data.follow_status; // Assuming backend returns it
      if (currentStatus) {
        set((state) => ({
          followStatuses: { ...state.followStatuses, [id]: currentStatus }
        }));
      } else {
        get().fetchFollowStatus(id);
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      set({ isLoading: false });
    }
  },

  fetchFollowStatus: async (id) => {
    try {
      const response = await api.get(`/follows/status/${id}`);
      const status = response.data.status; // expected format: { status: 'following' | 'none' | 'requested' }
      set((state) => ({
        followStatuses: { ...state.followStatuses, [id]: status }
      }));
    } catch (error) {
      console.error('Failed to fetch follow status:', error);
    }
  },

  toggleFollow: async (id) => {
    const currentStatus = get().followStatuses[id] || 'none';
    const profile = get().profiles[id];
    
    // Optimistic update
    let nextStatus: FollowStatus = 'none';
    if (currentStatus === 'none') {
      nextStatus = profile?.isPrivate ? 'requested' : 'following';
    } else {
      nextStatus = 'none';
    }

    set((state) => ({
      followStatuses: { ...state.followStatuses, [id]: nextStatus }
    }));

    try {
      if (currentStatus === 'none') {
        await api.post(`/follows/${id}`);
      } else {
        await api.delete(`/follows/${id}`);
      }
    } catch (error) {
      // Revert on error
      console.error('Failed to toggle follow:', error);
      set((state) => ({
        followStatuses: { ...state.followStatuses, [id]: currentStatus }
      }));
    }
  }
}));
