'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/useAuthStore';
import { usePostStore } from '@/store/usePostStore';
import { MainShell } from '@/components/layout/MainShell';
import { PostCard } from '@/components/posts/PostCard';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';
import { EmptyState } from '@/components/ui/PagePrimitives';
import { PublicPostView, PublicPostData } from '@/components/posts/PublicPostView';

interface PostPageClientProps {
  postId: string;
  initialPublicPost: PublicPostData | null;
  initialErrorStatus: 'forbidden' | 'not_found' | null;
}

function AuthenticatedPostContent({ postId }: { postId: string }) {
  const router = useRouter();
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

export function PostPageClient({
  postId,
  initialPublicPost,
  initialErrorStatus,
}: PostPageClientProps) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isAuthLoading = useAuthStore((state) => state.isLoading);

  const [publicPost, setPublicPost] = useState<PublicPostData | null>(initialPublicPost);
  const [errorStatus, setErrorStatus] = useState<'forbidden' | 'not_found' | null>(
    initialErrorStatus,
  );

  // Client-side fallback fetch if SSR could not reach backend directly
  useEffect(() => {
    if (isAuthenticated || isAuthLoading || publicPost || errorStatus) return;
    let cancelled = false;
    api
      .get(`/posts/${encodeURIComponent(postId)}/public`)
      .then((res) => {
        if (!cancelled && res.data) {
          setPublicPost(res.data as PublicPostData);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err?.response?.status;
        setErrorStatus(status === 403 ? 'forbidden' : 'not_found');
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isAuthLoading, postId, publicPost, errorStatus]);

  // Authenticated users get the full interactive app shell
  if (isAuthenticated) {
    return (
      <MainShell>
        <AuthenticatedPostContent postId={postId} />
      </MainShell>
    );
  }

  // Guests (and SSR initial HTML before auth resolves) see the clean 3-column Public Post View immediately
  return <PublicPostView post={publicPost} postId={postId} errorStatus={errorStatus} />;
}
