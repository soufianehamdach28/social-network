import { create } from 'zustand';
import api from '@/lib/axios';
import { UserProfile } from './useUserStore';
import { Post } from './usePostStore';

interface SearchState {
  results: {
    users: UserProfile[];
    posts: Post[];
  };
  isLoading: boolean;
  search: (query: string) => Promise<void>;
}

export const useSearchStore = create<SearchState>((set) => ({
  results: { users: [], posts: [] },
  isLoading: false,
  search: async (query) => {
    if (!query.trim()) {
      set({ results: { users: [], posts: [] } });
      return;
    }
    set({ isLoading: true });
    try {
      const response = await api.get(`/search?q=${encodeURIComponent(query)}`);
      // Assuming backend returns { users: [], posts: [] }
      set({ results: response.data, isLoading: false });
    } catch (error) {
      console.error('Search failed:', error);
      set({ isLoading: false });
    }
  }
}));
