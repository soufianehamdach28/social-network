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

export interface RepostOriginal {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  content: string;
  imageUrl?: string;
  privacy?: string;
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
  repostsCount: number;
  savesCount: number;
  viewsCount: number;
  hasLiked: boolean;
  hasSaved: boolean;
  hasReposted: boolean;
  repostOfId?: string | null;
  repostOf?: RepostOriginal | null;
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
  savedPosts: Post[];
  singlePost: Post | null;
  singlePostError: string | null;
  isLoading: boolean;
  isDiscoverLoading: boolean;
  isProfilePostsLoading: boolean;
  isSavedPostsLoading: boolean;
  isSinglePostLoading: boolean;
  fetchPosts: (options?: { force?: boolean }) => Promise<void>;
  fetchFeed: (options?: { force?: boolean }) => Promise<void>;
  fetchDiscover: (options?: { force?: boolean }) => Promise<void>;
  fetchUserPosts: (userId: string, options?: { force?: boolean }) => Promise<void>;
  fetchSavedPosts: (options?: { force?: boolean }) => Promise<void>;
  fetchPostById: (postId: string) => Promise<void>;
  addPost: (content: string, options?: CreatePostOptions) => Promise<void>;
  repostPost: (
    postId: string,
    options?: { content?: string; privacy?: 'public' | 'friends' | 'private' },
  ) => Promise<Post>;
  recordPostView: (postId: string) => void;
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
  const rawOriginal = p.repost_of;
  const repostOf: RepostOriginal | null = rawOriginal
    ? {
        id: rawOriginal.id,
        userId: rawOriginal.users?.id || rawOriginal.user_id || 'unknown',
        userName: rawOriginal.users?.first_last_name || 'Anonymous User',
        userAvatar: rawOriginal.users?.avatar_url || undefined,
        content: rawOriginal.content || '',
        imageUrl: rawOriginal.image_url || undefined,
        privacy: rawOriginal.privacy || 'public',
        createdAt: rawOriginal.created_at || new Date().toISOString(),
      }
    : null;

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
    repostsCount: p.engagement?.reposts ?? p._count?.reposts ?? p.reposts_count ?? 0,
    savesCount: p.engagement?.saves ?? p._count?.saved_posts ?? p.saves_count ?? 0,
    viewsCount: p.engagement?.views ?? p._count?.post_views ?? p.views_count ?? 0,
    hasLiked: Boolean(p.is_liked),
    hasSaved: Boolean(p.is_saved),
    hasReposted: Boolean(p.is_reposted),
    repostOfId: p.repost_of_id || repostOf?.id || null,
    repostOf,
    comments: Array.isArray(p.comments) ? p.comments.map(mapApiComment) : [],
    createdAt: p.created_at || new Date().toISOString(),
  };
};

const viewedSessionIds = new Set<string>();
const pendingViewBatch = new Set<string>();
let viewBatchTimer: ReturnType<typeof setTimeout> | null = null;

// Stale-while-revalidate client cache timestamps (ms)
const POSTS_FRESH_TTL = 30_000;
let feedFetchedAt = 0;
let discoverFetchedAt = 0;
let savedPostsFetchedAt = 0;
const profilePostsFetchedAt: Record<string, number> = {};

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
    savedPosts: state.savedPosts.map((p) => (p.id === postId ? updater(p) : p)),
    singlePost:
      state.singlePost && state.singlePost.id === postId
        ? updater(state.singlePost)
        : state.singlePost,
  };
};

export const usePostStore = create<PostState>((set, get) => ({
  posts: [],
  discoverPosts: [],
  profilePosts: {},
  savedPosts: [],
  singlePost: null,
  singlePostError: null,
  isLoading: false,
  isDiscoverLoading: false,
  isProfilePostsLoading: false,
  isSavedPostsLoading: false,
  isSinglePostLoading: false,

  fetchSavedPosts: async (options) => {
    const now = Date.now();
    const hasCached = savedPostsFetchedAt > 0;
    if (!options?.force && hasCached && now - savedPostsFetchedAt < POSTS_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isSavedPostsLoading: true });
    try {
      const response = await api.get('/posts/saved/me');
      const items = Array.isArray(response.data) ? response.data : [];
      savedPostsFetchedAt = Date.now();
      set({
        savedPosts: items.map((item) => mapApiPost({ ...item, is_saved: true })),
        isSavedPostsLoading: false,
      });
    } catch (error) {
      console.error('Failed to fetch saved posts:', error);
      set({ isSavedPostsLoading: false });
    }
  },

  recordPostView: (postId) => {
    if (!postId || viewedSessionIds.has(postId)) return;
    viewedSessionIds.add(postId);
    pendingViewBatch.add(postId);

    if (viewBatchTimer) return;
    viewBatchTimer = setTimeout(async () => {
      viewBatchTimer = null;
      const batch = Array.from(pendingViewBatch);
      pendingViewBatch.clear();
      if (batch.length === 0) return;

      try {
        const response = await api.post('/posts/views', { post_ids: batch });
        const viewsMap: Record<string, number> = response.data?.views || {};
        const entries = Object.entries(viewsMap);
        if (entries.length === 0) return;

        set((state) => {
          let next: Partial<PostState> = {};
          let current = state;
          for (const [id, count] of entries) {
            const patch = updatePostAcrossState(current, id, (p) =>
              p.viewsCount === count ? p : { ...p, viewsCount: count },
            );
            current = { ...current, ...patch };
            next = { ...next, ...patch };
          }
          return next;
        });

        const { useSearchStore } = await import('./useSearchStore');
        for (const [id, count] of entries) {
          useSearchStore.getState().updatePost(id, (p) =>
            p.viewsCount === count ? p : { ...p, viewsCount: count },
          );
        }
      } catch {
        // Allow retry later in session if network temporarily failed
        for (const id of batch) {
          viewedSessionIds.delete(id);
        }
      }
    }, 450);
  },

  fetchPostById: async (postId) => {
    set({ isSinglePostLoading: true, singlePostError: null });
    try {
      const response = await api.get(`/posts/${postId}`);
      set({
        singlePost: mapApiPost(response.data),
        isSinglePostLoading: false,
        singlePostError: null,
      });
    } catch (error: any) {
      const status = error?.response?.status;
      const msg =
        status === 403
          ? 'This post is private or only visible to followers.'
          : 'This post could not be found or has been deleted.';
      set({
        singlePost: null,
        isSinglePostLoading: false,
        singlePostError: msg,
      });
    }
  },

  fetchPosts: async (options) => {
    const now = Date.now();
    const hasCached = feedFetchedAt > 0 && get().posts.length > 0;
    if (!options?.force && hasCached && now - feedFetchedAt < POSTS_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isLoading: true });
    try {
      const response = await api.get('/posts');
      const items = Array.isArray(response.data) ? response.data : [];
      feedFetchedAt = Date.now();
      set({ posts: items.map(mapApiPost), isLoading: false });
    } catch (error) {
      console.error('Failed to fetch posts:', error);
      set({ isLoading: false });
    }
  },

  fetchFeed: async (options) => {
    const now = Date.now();
    const hasCached = feedFetchedAt > 0 && get().posts.length > 0;
    if (!options?.force && hasCached && now - feedFetchedAt < POSTS_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isLoading: true });
    try {
      const response = await api.get('/feed');
      const raw = response.data;
      const items = Array.isArray(raw) ? raw : raw?.posts ?? [];
      feedFetchedAt = Date.now();
      set({ posts: items.map(mapApiPost), isLoading: false });
    } catch {
      try {
        const response = await api.get('/posts');
        const items = Array.isArray(response.data) ? response.data : [];
        feedFetchedAt = Date.now();
        set({ posts: items.map(mapApiPost), isLoading: false });
      } catch (fallbackError) {
        console.error('Failed to fetch feed:', fallbackError);
        set({ isLoading: false });
      }
    }
  },

  fetchDiscover: async (options) => {
    const now = Date.now();
    const hasCached = discoverFetchedAt > 0 && get().discoverPosts.length > 0;
    if (!options?.force && hasCached && now - discoverFetchedAt < POSTS_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isDiscoverLoading: true });
    try {
      const response = await api.get('/feed/discover');
      const items = Array.isArray(response.data) ? response.data : [];
      discoverFetchedAt = Date.now();
      set({ discoverPosts: items.map(mapApiPost), isDiscoverLoading: false });
    } catch (error) {
      console.error('Failed to fetch discover feed:', error);
      set({ isDiscoverLoading: false });
    }
  },

  fetchUserPosts: async (userId, options) => {
    const now = Date.now();
    const lastFetched = profilePostsFetchedAt[userId] || 0;
    const hasCached = lastFetched > 0 && userId in get().profilePosts;
    if (!options?.force && hasCached && now - lastFetched < POSTS_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isProfilePostsLoading: true });
    try {
      const response = await api.get(`/users/${userId}/posts`);
      const items = Array.isArray(response.data) ? response.data : [];
      const mapped = items.map(mapApiPost);
      profilePostsFetchedAt[userId] = Date.now();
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

  repostPost: async (postId, options) => {
    const payload: Record<string, string> = {};
    if (options?.content?.trim()) {
      payload.content = options.content.trim();
    }
    if (options?.privacy) {
      payload.privacy = options.privacy;
    }

    const response = await api.post(`/posts/${postId}/repost`, payload);
    const newRepost = mapApiPost(response.data);
    const targetOriginalId = newRepost.repostOfId || postId;

    set((state) => {
      const updated = updatePostAcrossState(state, targetOriginalId, (p) => ({
        ...p,
        repostsCount: (p.repostsCount || 0) + 1,
        hasReposted: true,
      }));
      const nextPosts = [newRepost, ...(updated.posts || state.posts)];
      const nextProfilePosts = { ...(updated.profilePosts || state.profilePosts) };
      if (nextProfilePosts[newRepost.userId]) {
        nextProfilePosts[newRepost.userId] = [newRepost, ...nextProfilePosts[newRepost.userId]];
      }
      return {
        ...updated,
        posts: nextPosts,
        profilePosts: nextProfilePosts,
      };
    });

    const { useSearchStore } = await import('./useSearchStore');
    useSearchStore.getState().updatePost(targetOriginalId, (p) => ({
      ...p,
      repostsCount: (p.repostsCount || 0) + 1,
      hasReposted: true,
    }));

    return newRepost;
  },

  toggleLike: async (postId, fallbackHasLiked) => {
    const state = get();
    const existingPost =
      state.posts.find((p) => p.id === postId) ||
      state.discoverPosts.find((p) => p.id === postId) ||
      (state.singlePost?.id === postId ? state.singlePost : undefined) ||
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
      state.savedPosts.find((p) => p.id === postId) ||
      (state.singlePost?.id === postId ? state.singlePost : undefined) ||
      Object.values(state.profilePosts)
        .flat()
        .find((p) => p.id === postId);

    const originalHasSaved = existingPost ? existingPost.hasSaved : Boolean(fallbackHasSaved);
    const nextHasSaved = !originalHasSaved;
    const delta = nextHasSaved ? 1 : -1;

    set((s) => {
      const patched = updatePostAcrossState(s, postId, (p) => ({
        ...p,
        hasSaved: nextHasSaved,
        savesCount: Math.max(0, (p.savesCount || 0) + delta),
      }));
      return {
        ...patched,
        savedPosts: nextHasSaved
          ? patched.savedPosts || s.savedPosts
          : (patched.savedPosts || s.savedPosts).filter((p) => p.id !== postId),
      };
    });

    const { useSearchStore } = await import('./useSearchStore');
    useSearchStore.getState().updatePost(postId, (p) => ({
      ...p,
      hasSaved: nextHasSaved,
      savesCount: Math.max(0, (p.savesCount || 0) + delta),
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
          savesCount: Math.max(0, (p.savesCount || 0) - delta),
        })),
      );
      useSearchStore.getState().updatePost(postId, (p) => ({
        ...p,
        hasSaved: originalHasSaved,
        savesCount: Math.max(0, (p.savesCount || 0) - delta),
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
        savedPosts: state.savedPosts.filter((p) => p.id !== postId),
        singlePost: state.singlePost?.id === postId ? null : state.singlePost,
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

  reset: () => {
    viewedSessionIds.clear();
    pendingViewBatch.clear();
    feedFetchedAt = 0;
    discoverFetchedAt = 0;
    savedPostsFetchedAt = 0;
    for (const key of Object.keys(profilePostsFetchedAt)) {
      delete profilePostsFetchedAt[key];
    }
    if (viewBatchTimer) {
      clearTimeout(viewBatchTimer);
      viewBatchTimer = null;
    }
    set({
      posts: [],
      discoverPosts: [],
      profilePosts: {},
      savedPosts: [],
      singlePost: null,
      singlePostError: null,
      isLoading: false,
      isDiscoverLoading: false,
      isProfilePostsLoading: false,
      isSavedPostsLoading: false,
      isSinglePostLoading: false,
    });
  },
}));
