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
  likesCount: number;
  commentsCount: number;
  hasLiked: boolean;
  comments: Comment[];
  createdAt: string;
}

interface PostState {
  posts: Post[];
  isLoading: boolean;
  fetchPosts: () => Promise<void>;
  fetchFeed: () => Promise<void>;
  fetchUserPosts: (userId: string) => Promise<void>;
  addPost: (content: string) => Promise<void>;
  toggleLike: (postId: string) => Promise<void>;
  addComment: (postId: string, content: string) => Promise<void>;
  deletePost: (postId: string) => Promise<void>;
  fetchComments: (postId: string) => Promise<void>;
}

const mapApiComment = (c: any): Comment => ({
  id: c.id,
  userId: c.users?.id || 'unknown',
  userName: c.users?.first_last_name || 'Anonymous User',
  userAvatar: c.users?.avatar_url,
  content: c.content,
  createdAt: c.created_at || new Date().toISOString(),
});

const mapApiPost = (p: any): Post => ({
  id: p.id,
  userId: p.users?.id || 'unknown',
  userName: p.users?.first_last_name || 'Anonymous User',
  userAvatar: p.users?.avatar_url,
  content: p.content,
  likesCount: p._count?.likes ?? p.likes_count ?? 0,
  commentsCount: p._count?.comments ?? p.comments_count ?? 0,
  hasLiked: p.is_liked || false,
  comments: (p.comments || []).map(mapApiComment),
  createdAt: p.created_at || new Date().toISOString(),
});

export const usePostStore = create<PostState>((set, get) => ({
  posts: [],
  isLoading: false,
  
  fetchPosts: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/posts');
      const posts = response.data.map(mapApiPost);
      set({ posts, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch posts:', error);
      set({ isLoading: false });
    }
  },

  fetchFeed: async () => {
    set({ isLoading: true });
    try {
      const response = await api.get('/feed'); // Assuming /feed exists or falls back to /posts
      const posts = response.data.map(mapApiPost);
      set({ posts, isLoading: false });
    } catch (error) {
      // Fallback to /posts if /feed is not yet implemented or 404s
      const response = await api.get('/posts');
      const posts = response.data.map(mapApiPost);
      set({ posts, isLoading: false });
    }
  },

  fetchUserPosts: async (userId) => {
    set({ isLoading: true });
    try {
      const response = await api.get(`/users/${userId}/posts`);
      const posts = response.data.map(mapApiPost);
      set({ posts, isLoading: false });
    } catch (error) {
      console.error('Failed to fetch user posts:', error);
      set({ isLoading: false });
    }
  },

  addPost: async (content) => {
    try {
      const response = await api.post('/posts', { content });
      const newPost = mapApiPost(response.data);
      set((state) => ({ posts: [newPost, ...state.posts] }));
    } catch (error) {
      console.error('Failed to add post:', error);
      throw error;
    }
  },

  toggleLike: async (postId) => {
    const post = get().posts.find(p => p.id === postId);
    if (!post) return;

    const originalHasLiked = post.hasLiked;
    
    // Optimistic update
    set((state) => ({
      posts: state.posts.map(p => {
        if (p.id === postId) {
          return {
            ...p,
            hasLiked: !p.hasLiked,
            likesCount: p.hasLiked ? p.likesCount - 1 : p.likesCount + 1
          };
        }
        return p;
      })
    }));

    try {
      if (originalHasLiked) {
        await api.delete(`/posts/${postId}/like`);
      } else {
        await api.post(`/posts/${postId}/like`);
      }
    } catch (error) {
      // Revert on error
      console.error('Failed to toggle like:', error);
      set((state) => ({
        posts: state.posts.map(p => {
          if (p.id === postId) {
            return {
              ...p,
              hasLiked: originalHasLiked,
              likesCount: originalHasLiked ? p.likesCount + 1 : p.likesCount - 1
            };
          }
          return p;
        })
      }));
    }
  },

  addComment: async (postId, content) => {
    try {
      const response = await api.post(`/posts/${postId}/comments`, { content });
      const newComment = mapApiComment(response.data);
      
      set((state) => ({
        posts: state.posts.map(post => {
          if (post.id === postId) {
            return {
              ...post,
              commentsCount: post.commentsCount + 1,
              comments: [...(post.comments || []), newComment]
            };
          }
          return post;
        })
      }));
    } catch (error) {
      console.error('Failed to add comment:', error);
      throw error;
    }
  },

  deletePost: async (postId) => {
    try {
      await api.delete(`/posts/${postId}`);
      set((state) => ({
        posts: state.posts.filter(post => post.id !== postId)
      }));
    } catch (error) {
      console.error('Failed to delete post:', error);
      throw error;
    }
  },

  fetchComments: async (postId) => {
    try {
      const response = await api.get(`/posts/${postId}/comments`);
      const comments = response.data.map(mapApiComment);
      
      set((state) => ({
        posts: state.posts.map(post => {
          if (post.id === postId) {
            return {
              ...post,
              comments
            };
          }
          return post;
        })
      }));
    } catch (error) {
      console.error('Failed to fetch comments:', error);
    }
  },
}));
