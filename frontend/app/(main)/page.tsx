'use client';

import { useEffect, useState } from 'react';
import { Sparkles, Compass } from 'lucide-react';
import { usePostStore } from '@/store/usePostStore';
import { CreatePost } from '@/components/posts/CreatePost';
import { PostCard } from '@/components/posts/PostCard';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';
import { FilterPillBar, EmptyState } from '@/components/ui/PagePrimitives';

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
      {/* Unified Sticky Header with Pill Switcher */}
      <header
        className="x-sticky-header"
        style={{ borderBottom: '1px solid var(--border)', padding: '10px 0' }}
      >
        <FilterPillBar
          ariaLabel="Feed tabs"
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'for-you', label: 'For you', icon: <Sparkles size={13} /> },
            { id: 'discover', label: 'Discover', icon: <Compass size={13} /> },
          ]}
        />
      </header>

      {/* Inline Post Composer */}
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
          <EmptyState
            icon={activeTab === 'for-you' ? <Sparkles size={22} /> : <Compass size={22} />}
            title={activeTab === 'for-you' ? 'Welcome to your timeline' : 'Nothing to discover yet'}
            description={
              activeTab === 'for-you'
                ? 'Share a post above or follow people in the sidebar to fill your feed.'
                : 'Check back soon for trending public posts across Sayplaza.'
            }
          />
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
