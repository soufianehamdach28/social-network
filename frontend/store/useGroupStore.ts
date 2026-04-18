import { create } from 'zustand';
import api from '@/lib/axios';

export interface Group {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  isMember?: boolean;
  memberCount?: number;
  createdAt: string;
}

export interface GroupPost {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  createdAt: string;
}

export interface GroupEvent {
  id: string;
  groupId: string;
  creatorId: string;
  title: string;
  description: string;
  eventDate: string;
  response?: 'going' | 'not_going';
  createdAt: string;
}

interface GroupState {
  groups: Group[];
  currentGroup: Group | null;
  groupPosts: GroupPost[];
  groupEvents: GroupEvent[];
  isLoading: boolean;
  fetchGroups: () => Promise<void>;
  fetchGroup: (id: string) => Promise<void>;
  createGroup: (title: string, description: string) => Promise<void>;
  joinGroup: (id: string) => Promise<void>;
  leaveGroup: (id: string) => Promise<void>;
  fetchGroupPosts: (groupId: string) => Promise<void>;
  fetchGroupEvents: (groupId: string) => Promise<void>;
}

const mapApiGroup = (g: any): Group => ({
  id: g.id,
  creatorId: g.creator_id,
  title: g.title,
  description: g.description,
  isMember: g.is_member,
  memberCount: g._count?.members || g.member_count,
  createdAt: g.created_at,
});

export const useGroupStore = create<GroupState>((set, get) => ({
  groups: [],
  currentGroup: null,
  groupPosts: [],
  groupEvents: [],
  isLoading: false,

  fetchGroups: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/groups');
      const groups = response.data.map(mapApiGroup);
      set({ groups, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch groups:', error);
      set({ isLoading: false });
    }
  },

  fetchGroup: async (id) => {
    set({ isLoading: true });
    try {
      const response = await api.get(`/groups/${id}`);
      set({ currentGroup: mapApiGroup(response.data), isLoading: false });
    } catch (error) {
      console.error('Failed to fetch group:', error);
      set({ isLoading: false });
    }
  },

  createGroup: async (title, description) => {
    try {
      const response = await api.post('/groups', { title, description });
      const newGroup = mapApiGroup(response.data);
      set((state) => ({ groups: [newGroup, ...state.groups] }));
    } catch (error) {
      console.error('Failed to create group:', error);
      throw error;
    }
  },

  joinGroup: async (id) => {
    try {
      await api.post(`/groups/${id}/join`);
      // Update local state optimistically or re-fetch
      set((state) => ({
        groups: state.groups.map(g => g.id === id ? { ...g, isMember: true, memberCount: (g.memberCount || 0) + 1 } : g),
        currentGroup: state.currentGroup?.id === id ? { ...state.currentGroup, isMember: true, memberCount: (state.currentGroup.memberCount || 0) + 1 } : state.currentGroup
      }));
    } catch (error) {
      console.error('Failed to join group:', error);
    }
  },

  leaveGroup: async (id) => {
    try {
      await api.delete(`/groups/${id}/leave`);
      set((state) => ({
        groups: state.groups.map(g => g.id === id ? { ...g, isMember: false, memberCount: Math.max(0, (g.memberCount || 1) - 1) } : g),
        currentGroup: state.currentGroup?.id === id ? { ...state.currentGroup, isMember: false, memberCount: Math.max(0, (state.currentGroup.memberCount || 1) - 1) } : state.currentGroup
      }));
    } catch (error) {
      console.error('Failed to leave group:', error);
    }
  },

  fetchGroupPosts: async (groupId) => {
    try {
      const response = await api.get(`/groups/${groupId}/posts`);
      // Map group posts (assuming structure similar to feed posts)
      const posts = response.data.map((p: any) => ({
        id: p.id,
        groupId: p.group_id,
        userId: p.user_id,
        userName: p.users?.first_last_name || 'Anonymous',
        userAvatar: p.users?.avatar_url,
        content: p.content,
        createdAt: p.created_at,
      }));
      set({ groupPosts: posts });
    } catch (error) {
      console.error('Failed to fetch group posts:', error);
    }
  },

  fetchGroupEvents: async (groupId) => {
    try {
      const response = await api.get(`/groups/${groupId}/events`);
      const events = response.data.map((e: any) => ({
        id: e.id,
        groupId: e.group_id,
        creatorId: e.creator_id,
        title: e.title,
        description: e.description,
        eventDate: e.event_date,
        createdAt: e.created_at,
      }));
      set({ groupEvents: events });
    } catch (error) {
      console.error('Failed to fetch group events:', error);
    }
  },
}));
