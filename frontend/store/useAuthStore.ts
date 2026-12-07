import { create } from 'zustand';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  bio?: string;
  avatarUrl?: string;
  isPrivate: boolean;
}

interface ApiUser {
  id: string;
  email: string;
  first_last_name: string;
  bio?: string | null;
  avatar_url?: string | null;
  is_private: boolean;
}

const mapApiUser = (apiUser: ApiUser): User => {
  const [firstName, ...rest] = (apiUser.first_last_name || '').trim().split(' ');
  return {
    id: apiUser.id,
    email: apiUser.email || '',
    firstName: firstName || '',
    lastName: rest.join(' ') || '',
    bio: apiUser.bio || '',
    avatarUrl: apiUser.avatar_url || undefined,
    isPrivate: Boolean(apiUser.is_private),
  };
};

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setLoading: (isLoading: boolean) => void;
  login: (data: { email: string; password: string }) => Promise<{ reactivated?: boolean }>;
  register: (data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

const resetAllFeatureStores = async () => {
  const [
    { useSocketStore },
    { usePostStore },
    { useChatStore },
    { useGroupStore },
    { useNotificationStore },
    { useUserStore },
    { useSearchStore },
    { useE2eeStore },
  ] = await Promise.all([
    import('./useSocketStore'),
    import('./usePostStore'),
    import('./useChatStore'),
    import('./useGroupStore'),
    import('./useNotificationStore'),
    import('./useUserStore'),
    import('./useSearchStore'),
    import('./useE2eeStore'),
  ]);

  useSocketStore.getState().disconnect();
  usePostStore.getState().reset();
  useChatStore.getState().reset();
  useGroupStore.getState().reset();
  useNotificationStore.getState().reset();
  useUserStore.getState().reset();
  useSearchStore.getState().reset();
  useE2eeStore.getState().reset();
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,

  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setLoading: (isLoading) => set({ isLoading }),

  login: async (data) => {
    const api = (await import('@/lib/axios')).default;
    const response = await api.post('/auth/login', {
      email: data.email,
      password: data.password,
    });

    const { access_token, user: apiUser, reactivated } = response.data;
    if (access_token && typeof window !== 'undefined') {
      localStorage.setItem('access_token', access_token);
    }

    set({ user: mapApiUser(apiUser), isAuthenticated: true, isLoading: false });
    return { reactivated: Boolean(reactivated) };
  },

  register: async (data) => {
    const api = (await import('@/lib/axios')).default;
    const response = await api.post('/auth/register', {
      email: data.email,
      password: data.password,
      first_last_name: `${data.firstName} ${data.lastName}`.trim(),
    });

    const { access_token, user: apiUser } = response.data;
    if (access_token && typeof window !== 'undefined') {
      localStorage.setItem('access_token', access_token);
    }

    set({ user: mapApiUser(apiUser), isAuthenticated: true, isLoading: false });
  },

  logout: async () => {
    try {
      const api = (await import('@/lib/axios')).default;
      await api.post('/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('access_token');
      }
      await resetAllFeatureStores();
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  checkAuth: async () => {
    set({ isLoading: true });
    try {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
      if (!token) {
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      const api = (await import('@/lib/axios')).default;
      const response = await api.get('/users/me');
      set({ user: mapApiUser(response.data), isAuthenticated: true });
    } catch {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('access_token');
      }
      set({ user: null, isAuthenticated: false });
    } finally {
      set({ isLoading: false });
    }
  },
}));
