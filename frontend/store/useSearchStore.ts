import { create } from 'zustand';
import api from '@/lib/axios';
import { UserProfile, mapApiProfile } from './useUserStore';
import { Post, mapApiPost } from './usePostStore';
import { Group, mapApiGroup } from './useGroupStore';

export interface SearchUserResult extends UserProfile {
  isFollowing?: boolean;
  followsYou?: boolean;
  mutualCount?: number;
}

export interface SearchHashtagResult {
  id: string;
  name: string;
  usageCount: number;
}

interface SearchState {
  results: {
    users: SearchUserResult[];
    posts: Post[];
    groups: Group[];
    hashtags: SearchHashtagResult[];
  };
  isLoading: boolean;
  search: (query: string) => Promise<void>;
  updatePost: (postId: string, updater: (post: Post) => Post) => void;
  removePost: (postId: string) => void;
  reset: () => void;
}

const mapSearchUser = (u: Record<string, any>): SearchUserResult => ({
  ...mapApiProfile(u),
  isFollowing: Boolean(u.is_following),
  followsYou: Boolean(u.follows_you),
  mutualCount: Number(u.mutual_count || 0),
});

export const useSearchStore = create<SearchState>((set) => ({
  results: { users: [], posts: [], groups: [], hashtags: [] },
  isLoading: false,

  search: async (query) => {
    if (!query.trim()) {
      set({ results: { users: [], posts: [], groups: [], hashtags: [] } });
      return;
    }
    set({ isLoading: true });
    try {
      const response = await api.get(`/search?q=${encodeURIComponent(query)}`);
      const raw = response.data || {};
      set({
        results: {
          users: Array.isArray(raw.users) ? raw.users.map(mapSearchUser) : [],
          posts: Array.isArray(raw.posts) ? raw.posts.map(mapApiPost) : [],
          groups: Array.isArray(raw.groups) ? raw.groups.map(mapApiGroup) : [],
          hashtags: Array.isArray(raw.hashtags)
            ? raw.hashtags.map((h: Record<string, any>) => ({
                id: h.id,
                name: h.name,
                usageCount: Number(h.usage_count || 0),
              }))
            : [],
        },
        isLoading: false,
      });
    } catch (error) {
      console.error('Search failed:', error);
      set({ isLoading: false });
    }
  },

  updatePost: (postId, updater) =>
    set((state) => ({
      results: {
        ...state.results,
        posts: state.results.posts.map((p) => (p.id === postId ? updater(p) : p)),
      },
    })),

  removePost: (postId) =>
    set((state) => ({
      results: {
        ...state.results,
        posts: state.results.posts.filter((p) => p.id !== postId),
      },
    })),

  reset: () =>
    set({ results: { users: [], posts: [], groups: [], hashtags: [] }, isLoading: false }),
}));
