import { create } from 'zustand';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  isPrivate: boolean;
}

// The API returns first_last_name, avatar_url, is_private
interface ApiUser {
  id: string;
  email: string;
  first_last_name: string;
  avatar_url?: string;
  is_private: boolean;
}

const mapApiUser = (apiUser: ApiUser): User => {
  const [firstName, ...rest] = (apiUser.first_last_name || '').split(' ');
  return {
    id: apiUser.id,
    email: apiUser.email,
    firstName: firstName || '',
    lastName: rest.join(' ') || '',
    avatarUrl: apiUser.avatar_url,
    isPrivate: apiUser.is_private,
  };
};

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setLoading: (isLoading: boolean) => void;
  login: (data: any) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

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
    
    const { access_token, user: apiUser } = response.data;
    if (access_token) {
      localStorage.setItem('access_token', access_token);
    }
    
    set({ user: mapApiUser(apiUser), isAuthenticated: true });
  },

  register: async (data) => {
    const api = (await import('@/lib/axios')).default;
    const response = await api.post('/auth/register', {
      email: data.email,
      password: data.password,
      first_last_name: `${data.firstName} ${data.lastName}`.trim(),
    });
    
    const { access_token, user: apiUser } = response.data;
    if (access_token) {
      localStorage.setItem('access_token', access_token);
    }
    
    set({ user: mapApiUser(apiUser), isAuthenticated: true });
  },

  logout: async () => {
    try {
      const api = (await import('@/lib/axios')).default;
      await api.post('/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('access_token');
      set({ user: null, isAuthenticated: false });
    }
  },

  checkAuth: async () => {
    set({ isLoading: true });
    try {
      const token = localStorage.getItem('access_token');
      if (!token) {
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }
      
      const api = (await import('@/lib/axios')).default;
      // Using /users/me as the session validation endpoint
      const response = await api.get('/users/me');
      set({ user: mapApiUser(response.data), isAuthenticated: true });
    } catch (error) {
      localStorage.removeItem('access_token');
      set({ user: null, isAuthenticated: false });
    } finally {
      set({ isLoading: false });
    }
  }
}));
