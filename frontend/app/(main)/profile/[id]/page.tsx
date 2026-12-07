'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useUserStore } from '@/store/useUserStore';
import { usePostStore } from '@/store/usePostStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { PostCard } from '@/components/posts/PostCard';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';
import { ProfileSkeleton } from '@/components/skeletons/ProfileSkeleton';
import { Lock, ArrowLeft, Repeat2, Bookmark, FileText } from 'lucide-react';
import { EmptyState } from '@/components/ui/PagePrimitives';
import { cn } from '@/lib/utils';

type ProfileTab = 'posts' | 'reposts' | 'saved';

interface ProfilePageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function ProfilePage({ params }: ProfilePageProps) {
  const unwrappedParams = React.use(params);
  const profileId = unwrappedParams.id;
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<ProfileTab>('posts');
  const [savedLoaded, setSavedLoaded] = useState(false);

  const currentUser = useAuthStore((state) => state.user);
  const {
    profiles,
    followStatuses,
    loadedProfileIds,
    fetchProfile,
    isLoading: isUserLoading,
  } = useUserStore();
  const {
    profilePosts,
    savedPosts,
    isProfilePostsLoading,
    isSavedPostsLoading,
    fetchUserPosts,
    fetchSavedPosts,
  } = usePostStore();

  const profile = profiles[profileId];
  const hasLoaded = Boolean(loadedProfileIds[profileId]);
  const followStatus = followStatuses[profileId] || 'none';
  const isOwnProfile = currentUser?.id === profileId;
  const isPrivateAndLocked = Boolean(
    profile?.isPrivate && !isOwnProfile && followStatus !== 'following',
  );

  // Reset active tab when switching between profiles
  useEffect(() => {
    setActiveTab('posts');
  }, [profileId]);

  // Guard: never leave a non-owner on the private Saved tab
  useEffect(() => {
    if (!isOwnProfile && activeTab === 'saved') {
      setActiveTab('posts');
    }
  }, [isOwnProfile, activeTab]);

  useEffect(() => {
    fetchProfile(profileId);
  }, [profileId, fetchProfile]);

  const hasProfile = Boolean(profile);

  useEffect(() => {
    if (hasProfile && !isPrivateAndLocked) {
      fetchUserPosts(profileId);
    }
  }, [profileId, hasProfile, isPrivateAndLocked, fetchUserPosts]);

  useEffect(() => {
    if (isOwnProfile) {
      setSavedLoaded(false);
      void fetchSavedPosts().finally(() => setSavedLoaded(true));
    }
  }, [isOwnProfile, fetchSavedPosts]);

  const userPosts = profilePosts[profileId] || [];
  const originalPosts = useMemo(
    () => userPosts.filter((p) => !p.repostOfId),
    [userPosts],
  );
  const repostedPosts = useMemo(
    () => userPosts.filter((p) => Boolean(p.repostOfId)),
    [userPosts],
  );

  const totalRepostsBadge = Math.max(repostedPosts.length, profile?.repostsCount || 0);
  const totalSavedBadge = savedLoaded ? savedPosts.length : (profile?.savedCount || 0);

  if ((!hasLoaded || isUserLoading) && !profile) {
    return <ProfileSkeleton />;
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

  const fullName = `${profile.firstName} ${profile.lastName}`.trim();

  return (
    <div>
      {/* Sticky Profile Bar */}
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

      {/* Profile Tabs: Posts | Reposts | Saved (Owner Only) */}
      <div className="x-tabs" role="tablist" aria-label="Profile sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'posts'}
          onClick={() => setActiveTab('posts')}
          className={cn('x-tab', activeTab === 'posts' && 'x-tab-active')}
        >
          <span>Posts</span>
          {!isPrivateAndLocked && originalPosts.length > 0 && (
            <span style={{ marginLeft: 6, fontSize: 12, opacity: 0.7 }}>
              {originalPosts.length}
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reposts'}
          onClick={() => setActiveTab('reposts')}
          className={cn('x-tab', activeTab === 'reposts' && 'x-tab-active')}
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
        >
          <Repeat2 size={15} />
          <span>Reposts</span>
          {!isPrivateAndLocked && totalRepostsBadge > 0 && (
            <span style={{ fontSize: 12, opacity: 0.7 }}>{totalRepostsBadge}</span>
          )}
        </button>

        {isOwnProfile && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'saved'}
            onClick={() => setActiveTab('saved')}
            className={cn('x-tab', activeTab === 'saved' && 'x-tab-active')}
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          >
            <Lock size={13} />
            <span>Saved</span>
            {totalSavedBadge > 0 && (
              <span style={{ fontSize: 12, opacity: 0.7 }}>{totalSavedBadge}</span>
            )}
          </button>
        )}
      </div>

      {isPrivateAndLocked ? (
        <EmptyState
          icon={<Lock size={22} />}
          title="These posts are protected"
          description={`Only approved followers can see ${fullName}'s posts. Click Follow to send a request.`}
        />
      ) : activeTab === 'saved' && isOwnProfile ? (
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 16px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--bg-surface)',
              fontSize: 12.5,
              color: 'var(--text-secondary)',
            }}
          >
            <Lock size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            <span>Private — only you can see your saved posts.</span>
          </div>

          {isSavedPostsLoading ? (
            <>
              <PostCardSkeleton />
              <PostCardSkeleton />
            </>
          ) : savedPosts.length === 0 ? (
            <EmptyState
              icon={<Bookmark size={22} />}
              title="No saved posts yet"
              description="Bookmark posts you want to revisit later and they'll appear privately here."
            />
          ) : (
            savedPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      ) : activeTab === 'reposts' ? (
        <div>
          {isProfilePostsLoading ? (
            <>
              <PostCardSkeleton />
              <PostCardSkeleton />
            </>
          ) : repostedPosts.length === 0 ? (
            <EmptyState
              icon={<Repeat2 size={22} />}
              title="No reposts yet"
              description={
                isOwnProfile
                  ? 'Posts you repost or quote with a caption will appear in this section.'
                  : `${fullName} hasn't reposted anything yet.`
              }
            />
          ) : (
            repostedPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      ) : (
        <div>
          {isProfilePostsLoading ? (
            <>
              <PostCardSkeleton />
              <PostCardSkeleton />
            </>
          ) : originalPosts.length === 0 ? (
            <EmptyState
              icon={<FileText size={22} />}
              title="No posts yet"
              description={
                isOwnProfile
                  ? 'Posts you publish will appear right here on your profile.'
                  : `${fullName} hasn't shared any posts yet.`
              }
            />
          ) : (
            originalPosts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}
    </div>
  );
}
