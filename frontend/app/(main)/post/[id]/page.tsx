'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { usePostStore } from '@/store/usePostStore';
import { PostCard } from '@/components/posts/PostCard';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';
import { EmptyState } from '@/components/ui/PagePrimitives';

export default function SinglePostPage() {
  const params = useParams();
  const router = useRouter();
  const postId = typeof params?.id === 'string' ? params.id : '';

  const singlePost = usePostStore((state) => state.singlePost);
  const isSinglePostLoading = usePostStore((state) => state.isSinglePostLoading);
  const singlePostError = usePostStore((state) => state.singlePostError);
  const fetchPostById = usePostStore((state) => state.fetchPostById);

  useEffect(() => {
    if (postId) {
      void fetchPostById(postId);
    }
  }, [postId, fetchPostById]);

  const isCurrentPostLoaded = singlePost && singlePost.id === postId;

  return (
    <div>
      <header className="x-sticky-header" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 16 }}>
          <button
            type="button"
            onClick={() => router.back()}
            className="modal-close"
            aria-label="Go back"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="x-header-title">Post</h1>
        </div>
      </header>

      {isSinglePostLoading && !isCurrentPostLoaded ? (
        <PostCardSkeleton />
      ) : singlePostError || !isCurrentPostLoaded ? (
        <EmptyState
          icon={<AlertCircle size={22} />}
          title="Post unavailable"
          description={singlePostError || 'This post could not be found or has been removed.'}
          action={
            <Link href="/" className="btn btn-cta btn-sm">
              Back to Home
            </Link>
          }
        />
      ) : (
        <PostCard post={singlePost} defaultShowComments />
      )}
    </div>
  );
}
