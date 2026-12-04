import { create } from 'zustand';
import api from '@/lib/axios';
import { UserProfile, mapApiProfile } from './useUserStore';
import { Post, mapApiPost } from './usePostStore';
import { Group, mapApiGroup } from './useGroupStore';

interface SearchState {
  results: {
    users: UserProfile[];
    posts: Post[];
    groups: Group[];
  };
  isLoading: boolean;
  search: (query: string) => Promise<void>;
  updatePost: (postId: string, updater: (post: Post) => Post) => void;
  removePost: (postId: string) => void;
  reset: () => void;
}

export const useSearchStore = create<SearchState>((set) => ({
  results: { users: [], posts: [], groups: [] },
  isLoading: false,

  search: async (query) => {
    if (!query.trim()) {
      set({ results: { users: [], posts: [], groups: [] } });
      return;
    }
    set({ isLoading: true });
    try {
      const response = await api.get(`/search?q=${encodeURIComponent(query)}`);
      const raw = response.data || {};
      set({
        results: {
          users: Array.isArray(raw.users) ? raw.users.map(mapApiProfile) : [],
          posts: Array.isArray(raw.posts) ? raw.posts.map(mapApiPost) : [],
          groups: Array.isArray(raw.groups) ? raw.groups.map(mapApiGroup) : [],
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

  reset: () => set({ results: { users: [], posts: [], groups: [] }, isLoading: false }),
}));
