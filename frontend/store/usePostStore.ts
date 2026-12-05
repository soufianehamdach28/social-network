import { create } from 'zustand';
import api from '@/lib/axios';

export interface Comment {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  createdAt: string;
}

export interface Post {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  imageUrl?: string;
  privacy?: string;
  likesCount: number;
  commentsCount: number;
  hasLiked: boolean;
  hasSaved: boolean;
  comments: Comment[];
  createdAt: string;
}

export interface CreatePostOptions {
  imageUrl?: string;
  privacy?: 'public' | 'friends' | 'private';
}

interface PostState {
  posts: Post[];
  discoverPosts: Post[];
  profilePosts: Record<string, Post[]>;
  isLoading: boolean;
  isDiscoverLoading: boolean;
  isProfilePostsLoading: boolean;
  fetchPosts: () => Promise<void>;
  fetchFeed: () => Promise<void>;
  fetchDiscover: () => Promise<void>;
  fetchUserPosts: (userId: string) => Promise<void>;
  addPost: (content: string, options?: CreatePostOptions) => Promise<void>;
  toggleLike: (postId: string, fallbackHasLiked?: boolean) => Promise<void>;
  toggleSave: (postId: string, fallbackHasSaved?: boolean) => Promise<void>;
  addComment: (postId: string, content: string) => Promise<void>;
  deletePost: (postId: string) => Promise<void>;
  fetchComments: (postId: string) => Promise<void>;
  reset: () => void;
}

export const mapApiComment = (c: Record<string, any>): Comment => ({
  id: c.id,
  userId: c.users?.id || c.user_id || 'unknown',
  userName: c.users?.first_last_name || 'Anonymous User',
  userAvatar: c.users?.avatar_url || undefined,
  content: c.content || '',
  createdAt: c.created_at || new Date().toISOString(),
});

export const mapApiPost = (p: Record<string, any>): Post => {
  const author = p.author || p.users;
  return {
    id: p.id,
    userId: author?.id || p.user_id || 'unknown',
    userName: author?.first_last_name || 'Anonymous User',
    userAvatar: author?.avatar_url || undefined,
    content: p.content || '',
    imageUrl: p.image_url || undefined,
    privacy: p.privacy || 'public',
    likesCount: p.engagement?.likes ?? p._count?.likes ?? p.likes_count ?? 0,
    commentsCount: p.engagement?.comments ?? p._count?.comments ?? p.comments_count ?? 0,
    hasLiked: Boolean(p.is_liked),
    hasSaved: Boolean(p.is_saved),
    comments: Array.isArray(p.comments) ? p.comments.map(mapApiComment) : [],
    createdAt: p.created_at || new Date().toISOString(),
  };
};

const updatePostAcrossState = (
  state: PostState,
  postId: string,
  updater: (post: Post) => Post,
): Partial<PostState> => {
  const nextProfilePosts: Record<string, Post[]> = {};
  for (const [uid, list] of Object.entries(state.profilePosts)) {
    nextProfilePosts[uid] = list.map((p) => (p.id === postId ? updater(p) : p));
  }
  return {
    posts: state.posts.map((p) => (p.id === postId ? updater(p) : p)),
    discoverPosts: state.discoverPosts.map((p) => (p.id === postId ? updater(p) : p)),
    profilePosts: nextProfilePosts,
  };
};

export const usePostStore = create<PostState>((set, get) => ({
  posts: [],
  discoverPosts: [],
  profilePosts: {},
  isLoading: false,
  isDiscoverLoading: false,
  isProfilePostsLoading: false,

  fetchPosts: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/posts');
      const items = Array.isArray(response.data) ? response.data : [];
      set({ posts: items.map(mapApiPost), isLoading: false });
    } catch (error) {
      console.error('Failed to fetch posts:', error);
      set({ isLoading: false });
    }
  },

  fetchFeed: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/feed');
      const raw = response.data;
      const items = Array.isArray(raw) ? raw : raw?.posts ?? [];
      set({ posts: items.map(mapApiPost), isLoading: false });
    } catch {
      try {
        const response = await api.get('/posts');
        const items = Array.isArray(response.data) ? response.data : [];
        set({ posts: items.map(mapApiPost), isLoading: false });
      } catch (fallbackError) {
        console.error('Failed to fetch feed:', fallbackError);
        set({ isLoading: false });
      }
    }
  },

  fetchDiscover: async () => {
    set({ isDiscoverLoading: true });
    try {
      const response = await api.get('/feed/discover');
      const items = Array.isArray(response.data) ? response.data : [];
      set({ discoverPosts: items.map(mapApiPost), isDiscoverLoading: false });
    } catch (error) {
      console.error('Failed to fetch discover feed:', error);
      set({ isDiscoverLoading: false });
    }
  },

  fetchUserPosts: async (userId) => {
    set({ isProfilePostsLoading: true });
    try {
      const response = await api.get(`/users/${userId}/posts`);
      const items = Array.isArray(response.data) ? response.data : [];
      const mapped = items.map(mapApiPost);
      set((state) => ({
        profilePosts: { ...state.profilePosts, [userId]: mapped },
        isProfilePostsLoading: false,
      }));
    } catch (error) {
      console.error('Failed to fetch user posts:', error);
      set({ isProfilePostsLoading: false });
    }
  },

  addPost: async (content, options) => {
    const payload: Record<string, string> = {};
    if (content.trim()) {
      payload.content = content.trim();
    }
    if (options?.imageUrl?.trim()) {
      payload.image_url = options.imageUrl.trim();
    }
    if (options?.privacy) {
      payload.privacy = options.privacy;
    }

    const response = await api.post('/posts', payload);
    const newPost = mapApiPost(response.data);
    set((state) => {
      const existingUserPosts = state.profilePosts[newPost.userId];
      return {
        posts: [newPost, ...state.posts],
        profilePosts: existingUserPosts
          ? { ...state.profilePosts, [newPost.userId]: [newPost, ...existingUserPosts] }
          : state.profilePosts,
      };
    });
  },

  toggleLike: async (postId, fallbackHasLiked) => {
    const state = get();
    const existingPost =
      state.posts.find((p) => p.id === postId) ||
      state.discoverPosts.find((p) => p.id === postId) ||
      Object.values(state.profilePosts)
        .flat()
        .find((p) => p.id === postId);

    const originalHasLiked = existingPost ? existingPost.hasLiked : Boolean(fallbackHasLiked);
    const nextHasLiked = !originalHasLiked;
    const delta = nextHasLiked ? 1 : -1;

    set((s) =>
      updatePostAcrossState(s, postId, (p) => ({
        ...p,
        hasLiked: nextHasLiked,
        likesCount: Math.max(0, p.likesCount + delta),
      })),
    );

    const { useSearchStore } = await import('./useSearchStore');
    useSearchStore.getState().updatePost(postId, (p) => ({
      ...p,
      hasLiked: nextHasLiked,
      likesCount: Math.max(0, p.likesCount + delta),
    }));

    try {
      if (originalHasLiked) {
        await api.delete(`/posts/${postId}/like`);
      } else {
        await api.post(`/posts/${postId}/like`);
      }
    } catch (error) {
      console.error('Failed to toggle like:', error);
      set((s) =>
        updatePostAcrossState(s, postId, (p) => ({
          ...p,
          hasLiked: originalHasLiked,
          likesCount: Math.max(0, p.likesCount - delta),
        })),
      );
      useSearchStore.getState().updatePost(postId, (p) => ({
        ...p,
        hasLiked: originalHasLiked,
        likesCount: Math.max(0, p.likesCount - delta),
      }));
    }
  },

  toggleSave: async (postId, fallbackHasSaved) => {
    const state = get();
    const existingPost =
      state.posts.find((p) => p.id === postId) ||
      state.discoverPosts.find((p) => p.id === postId) ||
      Object.values(state.profilePosts)
        .flat()
        .find((p) => p.id === postId);

    const originalHasSaved = existingPost ? existingPost.hasSaved : Boolean(fallbackHasSaved);
    const nextHasSaved = !originalHasSaved;

    set((s) =>
      updatePostAcrossState(s, postId, (p) => ({
        ...p,
        hasSaved: nextHasSaved,
      })),
    );

    const { useSearchStore } = await import('./useSearchStore');
    useSearchStore.getState().updatePost(postId, (p) => ({
      ...p,
      hasSaved: nextHasSaved,
    }));

    try {
      if (originalHasSaved) {
        await api.delete(`/posts/${postId}/save`);
      } else {
        await api.post(`/posts/${postId}/save`);
      }
    } catch (error) {
      console.error('Failed to toggle bookmark:', error);
      set((s) =>
        updatePostAcrossState(s, postId, (p) => ({
          ...p,
          hasSaved: originalHasSaved,
        })),
      );
      useSearchStore.getState().updatePost(postId, (p) => ({
        ...p,
        hasSaved: originalHasSaved,
      }));
    }
  },

  addComment: async (postId, content) => {
    const response = await api.post(`/posts/${postId}/comments`, { content });
    const newComment = mapApiComment(response.data);

    set((state) =>
      updatePostAcrossState(state, postId, (post) => ({
        ...post,
        commentsCount: post.commentsCount + 1,
        comments: [...(post.comments || []), newComment],
      })),
    );

    const { useSearchStore } = await import('./useSearchStore');
    useSearchStore.getState().updatePost(postId, (post) => ({
      ...post,
      commentsCount: post.commentsCount + 1,
      comments: [...(post.comments || []), newComment],
    }));
  },

  deletePost: async (postId) => {
    await api.delete(`/posts/${postId}`);
    set((state) => {
      const nextProfilePosts: Record<string, Post[]> = {};
      for (const [uid, list] of Object.entries(state.profilePosts)) {
        nextProfilePosts[uid] = list.filter((p) => p.id !== postId);
      }
      return {
        posts: state.posts.filter((p) => p.id !== postId),
        discoverPosts: state.discoverPosts.filter((p) => p.id !== postId),
        profilePosts: nextProfilePosts,
      };
    });

    const { useSearchStore } = await import('./useSearchStore');
    useSearchStore.getState().removePost(postId);
  },

  fetchComments: async (postId) => {
    try {
      const response = await api.get(`/posts/${postId}/comments`);
      const items = Array.isArray(response.data) ? response.data : [];
      const comments = items.map(mapApiComment);

      set((state) =>
        updatePostAcrossState(state, postId, (post) => ({
          ...post,
          comments,
        })),
      );

      const { useSearchStore } = await import('./useSearchStore');
      useSearchStore.getState().updatePost(postId, (post) => ({
        ...post,
        comments,
      }));
    } catch (error) {
      console.error('Failed to fetch comments:', error);
    }
  },

  reset: () =>
    set({
      posts: [],
      discoverPosts: [],
      profilePosts: {},
      isLoading: false,
      isDiscoverLoading: false,
      isProfilePostsLoading: false,
    }),
}));
