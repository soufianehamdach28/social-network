'use client';

import { useEffect } from 'react';
import { usePostStore } from '@/store/usePostStore';
import { CreatePost } from '@/components/posts/CreatePost';
import { PostCard } from '@/components/posts/PostCard';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';

export default function FeedPage() {
  const { posts, isLoading, fetchFeed } = usePostStore();

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '24px 16px' }}>
      <header style={{ marginBottom: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Home</h1>
      </header>

      <CreatePost />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {isLoading ? (
          <>
            <PostCardSkeleton />
            <PostCardSkeleton />
            <PostCardSkeleton />
          </>
        ) : posts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
            No posts yet. Be the first to say something!
          </div>
        ) : (
          posts.map((post) => (
            <div key={post.id} className="animate-fade-in" style={{ animationDuration: '0.3s' }}>
              <PostCard post={post} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
