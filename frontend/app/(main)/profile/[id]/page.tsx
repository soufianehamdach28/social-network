'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUserStore } from '@/store/useUserStore';
import { usePostStore } from '@/store/usePostStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { PostCard } from '@/components/posts/PostCard';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';
import { Lock, ArrowLeft, Loader2 } from 'lucide-react';

interface ProfilePageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function ProfilePage({ params }: ProfilePageProps) {
  const unwrappedParams = React.use(params);
  const profileId = unwrappedParams.id;
  const router = useRouter();

  const currentUser = useAuthStore((state) => state.user);
  const {
    profiles,
    followStatuses,
    loadedProfileIds,
    fetchProfile,
    isLoading: isUserLoading,
  } = useUserStore();
  const { profilePosts, isProfilePostsLoading, fetchUserPosts } = usePostStore();

  const profile = profiles[profileId];
  const hasLoaded = Boolean(loadedProfileIds[profileId]);
  const followStatus = followStatuses[profileId] || 'none';
  const isOwnProfile = currentUser?.id === profileId;
  const isPrivateAndLocked = Boolean(
    profile?.isPrivate && !isOwnProfile && followStatus !== 'following',
  );

  useEffect(() => {
    fetchProfile(profileId);
  }, [profileId, fetchProfile]);

  useEffect(() => {
    if (profile && !isPrivateAndLocked) {
      fetchUserPosts(profileId);
    }
  }, [profileId, profile, isPrivateAndLocked, fetchUserPosts]);

  if ((!hasLoaded || isUserLoading) && !profile) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '100px 0' }}>
        <Loader2 className="animate-spin" size={32} color="var(--accent)" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div>
        <header className="x-sticky-header">
          <div className="x-header-bar" style={{ justifyContent: 'flex-start' }}>
            <button
              type="button"
              onClick={() => router.back()}
              className="modal-close"
              aria-label="Go back"
            >
              <ArrowLeft size={20} />
            </button>
            <h1 className="x-header-title">Profile</h1>
          </div>
        </header>
        <div style={{ textAlign: 'center', padding: '80px 24px' }}>
          <h2 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>This account doesn&apos;t exist</h2>
          <p style={{ color: 'var(--text-secondary)' }}>Try searching for another user.</p>
        </div>
      </div>
    );
  }

  const userPosts = profilePosts[profileId] || [];
  const fullName = `${profile.firstName} ${profile.lastName}`.trim();

  return (
    <div>
      {/* Sticky X Profile Bar */}
      <header className="x-sticky-header">
        <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 20 }}>
          <button
            type="button"
            onClick={() => router.back()}
            className="modal-close"
            aria-label="Go back"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="x-header-title">{fullName}</h1>
            <div className="x-header-subtitle">
              {profile.postsCount} {profile.postsCount === 1 ? 'post' : 'posts'}
            </div>
          </div>
        </div>
      </header>

      <ProfileHeader profile={profile} />

      {/* X Profile Tab */}
      <div className="x-tabs">
        <div className="x-tab x-tab-active">Posts</div>
      </div>

      {isPrivateAndLocked ? (
        <div style={{ textAlign: 'center', padding: '64px 24px' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'var(--bg-surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 14px',
            }}
          >
            <Lock size={24} color="var(--text-secondary)" />
          </div>
          <h3 style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
            These posts are protected
          </h3>
          <p style={{ color: 'var(--text-secondary)', margin: '0 auto', maxWidth: 320, fontSize: 14 }}>
            Only approved followers can see {fullName}&apos;s posts. Click Follow to send a request.
          </p>
        </div>
      ) : (
        <div>
          {isProfilePostsLoading ? (
            <>
              <PostCardSkeleton />
              <PostCardSkeleton />
            </>
          ) : userPosts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-secondary)' }}>
              No posts yet.
            </div>
          ) : (
            userPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}
    </div>
  );
}
