import { create } from 'zustand';
import api from '@/lib/axios';

export interface Group {
  id: string;
  creatorId: string;
  title: string;
  description: string;
  isMember?: boolean;
  myRole?: string | null;
  memberCount: number;
  createdAt: string;
}

export interface GroupPost {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  imageUrl?: string;
  createdAt: string;
}

export type EventRsvpStatus = 'going' | 'maybe' | 'not_going';

export interface GroupEvent {
  id: string;
  groupId: string;
  creatorId: string;
  creatorName?: string;
  title: string;
  description: string;
  eventDate: string;
  response?: EventRsvpStatus | null;
  goingCount: number;
  createdAt: string;
}

export interface GroupMember {
  role: string;
  joinedAt: string;
  user: {
    id: string;
    name: string;
    avatarUrl?: string;
    isOnline: boolean;
  };
}

interface GroupState {
  groups: Group[];
  currentGroup: Group | null;
  groupPosts: GroupPost[];
  groupEvents: GroupEvent[];
  groupMembers: GroupMember[];
  isLoading: boolean;
  fetchGroups: (options?: { force?: boolean }) => Promise<void>;
  fetchGroup: (id: string, options?: { force?: boolean }) => Promise<void>;
  createGroup: (title: string, description: string) => Promise<Group>;
  joinGroup: (id: string) => Promise<void>;
  leaveGroup: (id: string) => Promise<void>;
  fetchGroupPosts: (groupId: string, options?: { force?: boolean }) => Promise<void>;
  deleteGroupPost: (postId: string) => Promise<void>;
  fetchGroupEvents: (groupId: string, options?: { force?: boolean }) => Promise<void>;
  createGroupEvent: (
    groupId: string,
    payload: { title: string; description?: string; eventDate: string },
  ) => Promise<GroupEvent>;
  respondToEvent: (eventId: string, response: EventRsvpStatus) => Promise<void>;
  fetchGroupMembers: (groupId: string, options?: { force?: boolean }) => Promise<void>;
  clearCurrentGroup: () => void;
  reset: () => void;
}

export const mapApiGroup = (g: Record<string, any>): Group => ({
  id: g.id,
  creatorId: g.creator_id || '',
  title: g.title || '',
  description: g.description ?? '',
  isMember: g.is_member,
  myRole: g.my_role ?? null,
  memberCount: g._count?.group_members ?? g._count?.members ?? g.member_count ?? 0,
  createdAt: g.created_at || new Date().toISOString(),
});

const mapApiEvent = (e: Record<string, any>): GroupEvent => ({
  id: e.id,
  groupId: e.group_id,
  creatorId: e.creator_id,
  creatorName: e.users?.first_last_name || undefined,
  title: e.title || '',
  description: e.description ?? '',
  eventDate: e.event_date,
  response: (e.my_response as EventRsvpStatus | null) ?? null,
  goingCount: typeof e.going_count === 'number' ? e.going_count : (e._count?.event_responses ?? 0),
  createdAt: e.created_at || new Date().toISOString(),
});

// Client-side SWR cache for instant community navigation
const GROUP_FRESH_TTL = 30_000;
let groupsFetchedAt = 0;
const groupDetailCache: Record<string, { data: Group; fetchedAt: number }> = {};
const groupPostsCache: Record<string, { data: GroupPost[]; fetchedAt: number }> = {};
const groupEventsCache: Record<string, { data: GroupEvent[]; fetchedAt: number }> = {};
const groupMembersCache: Record<string, { data: GroupMember[]; fetchedAt: number }> = {};

const clearRecord = (rec: Record<string, unknown>) => {
  for (const k of Object.keys(rec)) delete rec[k];
};

export const useGroupStore = create<GroupState>((set, get) => ({
  groups: [],
  currentGroup: null,
  groupPosts: [],
  groupEvents: [],
  groupMembers: [],
  isLoading: false,

  fetchGroups: async (options) => {
    const now = Date.now();
    const hasCached = groupsFetchedAt > 0 && get().groups.length > 0;
    if (!options?.force && hasCached && now - groupsFetchedAt < GROUP_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isLoading: true });
    try {
      const response = await api.get('/groups');
      const items = Array.isArray(response.data) ? response.data : [];
      const mapped = items.map(mapApiGroup);
      groupsFetchedAt = Date.now();
      for (const g of mapped) {
        groupDetailCache[g.id] = { data: g, fetchedAt: groupsFetchedAt };
      }
      set({ groups: mapped, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch groups:', error);
      set({ isLoading: false });
    }
  },

  fetchGroup: async (id, options) => {
    const now = Date.now();
    const cached = groupDetailCache[id];
    if (cached) {
      set({
        currentGroup: cached.data,
        groupPosts: groupPostsCache[id]?.data ?? [],
        groupEvents: groupEventsCache[id]?.data ?? [],
        groupMembers: groupMembersCache[id]?.data ?? [],
        isLoading: false,
      });
      if (!options?.force && now - cached.fetchedAt < GROUP_FRESH_TTL) {
        return;
      }
    } else {
      set({
        isLoading: true,
        currentGroup: null,
        groupPosts: [],
        groupEvents: [],
        groupMembers: [],
      });
    }

    try {
      const response = await api.get(`/groups/${id}`);
      const mapped = mapApiGroup(response.data);
      groupDetailCache[id] = { data: mapped, fetchedAt: Date.now() };
      set({ currentGroup: mapped, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch group:', error);
      set({ isLoading: false });
    }
  },

  createGroup: async (title, description) => {
    const response = await api.post('/groups', {
      title: title.trim(),
      ...(description.trim() ? { description: description.trim() } : {}),
    });
    const newGroup = mapApiGroup(response.data);
    groupDetailCache[newGroup.id] = { data: newGroup, fetchedAt: Date.now() };
    set((state) => ({ groups: [newGroup, ...state.groups] }));
    return newGroup;
  },

  joinGroup: async (id) => {
    await api.post(`/groups/${id}/join`);
    set((state) => {
      const nextGroups = state.groups.map((g) =>
        g.id === id ? { ...g, isMember: true, myRole: 'member', memberCount: g.memberCount + 1 } : g,
      );
      const nextCurrent =
        state.currentGroup?.id === id
          ? {
              ...state.currentGroup,
              isMember: true,
              myRole: 'member',
              memberCount: state.currentGroup.memberCount + 1,
            }
          : state.currentGroup;

      if (nextCurrent?.id === id) {
        groupDetailCache[id] = { data: nextCurrent, fetchedAt: Date.now() };
      } else {
        const found = nextGroups.find((g) => g.id === id);
        if (found) groupDetailCache[id] = { data: found, fetchedAt: Date.now() };
      }

      return { groups: nextGroups, currentGroup: nextCurrent };
    });

    if (get().currentGroup?.id === id) {
      void Promise.all([
        get().fetchGroupPosts(id, { force: true }),
        get().fetchGroupEvents(id, { force: true }),
        get().fetchGroupMembers(id, { force: true }),
      ]);
    }
  },

  leaveGroup: async (id) => {
    await api.delete(`/groups/${id}/leave`);
    set((state) => {
      const nextGroups = state.groups.map((g) =>
        g.id === id
          ? { ...g, isMember: false, myRole: null, memberCount: Math.max(0, g.memberCount - 1) }
          : g,
      );
      const nextCurrent =
        state.currentGroup?.id === id
          ? {
              ...state.currentGroup,
              isMember: false,
              myRole: null,
              memberCount: Math.max(0, state.currentGroup.memberCount - 1),
            }
          : state.currentGroup;

      if (nextCurrent?.id === id) {
        groupDetailCache[id] = { data: nextCurrent, fetchedAt: Date.now() };
      } else {
        const found = nextGroups.find((g) => g.id === id);
        if (found) groupDetailCache[id] = { data: found, fetchedAt: Date.now() };
      }

      return { groups: nextGroups, currentGroup: nextCurrent };
    });

    if (get().currentGroup?.id === id) {
      void get().fetchGroupMembers(id, { force: true });
    }
  },

  fetchGroupPosts: async (groupId, options) => {
    const now = Date.now();
    const cached = groupPostsCache[groupId];
    if (cached && !options?.force && now - cached.fetchedAt < GROUP_FRESH_TTL) {
      set({ groupPosts: cached.data });
      return;
    }
    try {
      const response = await api.get(`/groups/${groupId}/posts`);
      const items = Array.isArray(response.data) ? response.data : [];
      const posts: GroupPost[] = items.map((p: Record<string, any>) => ({
        id: p.id,
        groupId: p.group_id,
        userId: p.user_id,
        userName: p.users?.first_last_name || 'Anonymous',
        userAvatar: p.users?.avatar_url || undefined,
        content: p.content || '',
        imageUrl: p.image_url || undefined,
        createdAt: p.created_at || new Date().toISOString(),
      }));
      groupPostsCache[groupId] = { data: posts, fetchedAt: Date.now() };
      set({ groupPosts: posts });
    } catch (error) {
      console.error('Failed to fetch group posts:', error);
    }
  },

  deleteGroupPost: async (postId) => {
    await api.delete(`/group-posts/${postId}`);
    set((state) => {
      const nextPosts = state.groupPosts.filter((p) => p.id !== postId);
      const gid = state.currentGroup?.id;
      if (gid) groupPostsCache[gid] = { data: nextPosts, fetchedAt: Date.now() };
      return { groupPosts: nextPosts };
    });
  },

  fetchGroupEvents: async (groupId, options) => {
    const now = Date.now();
    const cached = groupEventsCache[groupId];
    if (cached && !options?.force && now - cached.fetchedAt < GROUP_FRESH_TTL) {
      set({ groupEvents: cached.data });
      return;
    }
    try {
      const response = await api.get(`/groups/${groupId}/events`);
      const items = Array.isArray(response.data) ? response.data : [];
      const events = items.map(mapApiEvent);
      groupEventsCache[groupId] = { data: events, fetchedAt: Date.now() };
      set({ groupEvents: events });
    } catch (error) {
      console.error('Failed to fetch group events:', error);
    }
  },

  createGroupEvent: async (groupId, payload) => {
    const response = await api.post(`/groups/${groupId}/events`, {
      title: payload.title.trim(),
      ...(payload.description?.trim() ? { description: payload.description.trim() } : {}),
      event_date: new Date(payload.eventDate).toISOString(),
    });
    const created = mapApiEvent(response.data);
    set((state) => {
      const nextEvents = [...state.groupEvents, created].sort(
        (a, b) => new Date(a.eventDate).getTime() - new Date(b.eventDate).getTime(),
      );
      groupEventsCache[groupId] = { data: nextEvents, fetchedAt: Date.now() };
      return { groupEvents: nextEvents };
    });
    return created;
  },

  respondToEvent: async (eventId, response) => {
    const prevEvents = get().groupEvents;
    const gid = get().currentGroup?.id;
    const nextEvents = prevEvents.map((ev) => {
      if (ev.id !== eventId) return ev;
      const wasGoing = ev.response === 'going';
      const isNowGoing = response === 'going';
      const delta = (isNowGoing ? 1 : 0) - (wasGoing ? 1 : 0);
      return {
        ...ev,
        response,
        goingCount: Math.max(0, ev.goingCount + delta),
      };
    });

    if (gid) groupEventsCache[gid] = { data: nextEvents, fetchedAt: Date.now() };
    set({ groupEvents: nextEvents });

    try {
      await api.post(`/events/${eventId}/respond`, { response });
    } catch (error) {
      if (gid) groupEventsCache[gid] = { data: prevEvents, fetchedAt: Date.now() };
      set({ groupEvents: prevEvents });
      throw error;
    }
  },

  fetchGroupMembers: async (groupId, options) => {
    const now = Date.now();
    const cached = groupMembersCache[groupId];
    if (cached && !options?.force && now - cached.fetchedAt < GROUP_FRESH_TTL) {
      set({ groupMembers: cached.data });
      return;
    }
    try {
      const response = await api.get(`/groups/${groupId}/members`);
      const items = Array.isArray(response.data) ? response.data : [];
      const members: GroupMember[] = items.map((m: Record<string, any>) => ({
        role: m.role || 'member',
        joinedAt: m.joined_at || new Date().toISOString(),
        user: {
          id: m.user?.id || '',
          name: m.user?.first_last_name || 'Member',
          avatarUrl: m.user?.avatar_url || undefined,
          isOnline: Boolean(m.user?.is_online),
        },
      }));
      groupMembersCache[groupId] = { data: members, fetchedAt: Date.now() };
      set({ groupMembers: members });
    } catch (error) {
      console.error('Failed to fetch group members:', error);
    }
  },

  clearCurrentGroup: () =>
    set({ currentGroup: null, groupPosts: [], groupEvents: [], groupMembers: [] }),

  reset: () => {
    groupsFetchedAt = 0;
    clearRecord(groupDetailCache);
    clearRecord(groupPostsCache);
    clearRecord(groupEventsCache);
    clearRecord(groupMembersCache);
    set({
      groups: [],
      currentGroup: null,
      groupPosts: [],
      groupEvents: [],
      groupMembers: [],
      isLoading: false,
    });
  },
}));
