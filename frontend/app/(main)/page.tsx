'use client';

import { useEffect, useState } from 'react';
import { usePostStore } from '@/store/usePostStore';
import { CreatePost } from '@/components/posts/CreatePost';
import { PostCard } from '@/components/posts/PostCard';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';
import { cn } from '@/lib/utils';

type FeedTab = 'for-you' | 'discover';

export default function FeedPage() {
  const [activeTab, setActiveTab] = useState<FeedTab>('for-you');
  const {
    posts,
    discoverPosts,
    isLoading,
    isDiscoverLoading,
    fetchFeed,
    fetchDiscover,
  } = usePostStore();

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  useEffect(() => {
    if (activeTab === 'discover' && discoverPosts.length === 0) {
      fetchDiscover();
    }
  }, [activeTab, discoverPosts.length, fetchDiscover]);

  const activePosts = activeTab === 'for-you' ? posts : discoverPosts;
  const activeLoading = activeTab === 'for-you' ? isLoading : isDiscoverLoading;

  return (
    <div>
      {/* X Sticky Glass Header with For you / Discover Tabs */}
      <header className="x-sticky-header">
        <div className="x-tabs" role="tablist" aria-label="Feed tabs">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'for-you'}
            onClick={() => setActiveTab('for-you')}
            className={cn('x-tab', activeTab === 'for-you' && 'x-tab-active')}
          >
            For you
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'discover'}
            onClick={() => setActiveTab('discover')}
            className={cn('x-tab', activeTab === 'discover' && 'x-tab-active')}
          >
            Discover
          </button>
        </div>
      </header>

      {/* Inline X Composer */}
      <CreatePost />

      {/* Timeline Stream */}
      <div>
        {activeLoading ? (
          <>
            <PostCardSkeleton withMedia />
            <PostCardSkeleton withMedia={false} />
            <PostCardSkeleton withMedia />
          </>
        ) : activePosts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-secondary)' }}>
            <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 6 }}>
              {activeTab === 'for-you' ? 'Welcome to your timeline' : 'Nothing to discover yet'}
            </p>
            <p style={{ fontSize: 14, margin: 0 }}>
              {activeTab === 'for-you'
                ? 'Share a post above or follow people in the sidebar to fill your feed.'
                : 'Check back soon for trending public posts.'}
            </p>
          </div>
        ) : (
          activePosts.map((post) => (
            <div key={post.id} className="animate-fade-in">
              <PostCard post={post} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
