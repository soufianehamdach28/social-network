'use client';

import React, { useEffect } from 'react';
import { useUserStore } from '@/store/useUserStore';
import { usePostStore } from '@/store/usePostStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { UserStats } from '@/components/profile/UserStats';
import { PostCard } from '@/components/posts/PostCard';
import { PostCardSkeleton } from '@/components/skeletons/PostCardSkeleton';
import { ShieldAlert, Loader2 } from 'lucide-react';

interface ProfilePageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function ProfilePage({ params }: ProfilePageProps) {
  const unwrappedParams = React.use(params);
  const profileId = unwrappedParams.id;
  
  const currentUser = useAuthStore(state => state.user);
  const { profiles, followStatuses, fetchProfile, isLoading: isUserLoading } = useUserStore();
  const { posts, isLoading: isPostsLoading, fetchUserPosts } = usePostStore();

  const profile = profiles[profileId];
  const followStatus = followStatuses[profileId] || 'none';

  useEffect(() => {
    fetchProfile(profileId);
    fetchUserPosts(profileId);
  }, [profileId, fetchProfile, fetchUserPosts]);

  const isOwnProfile = currentUser?.id === profileId;
  const isPrivateAndLocked = profile?.isPrivate && !isOwnProfile && followStatus !== 'following';

  if (isUserLoading && !profile) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '100px 0' }}>
        <Loader2 className="animate-spin" size={40} color="var(--primary)" />
      </div>
    );
  }

  if (!profile && !isUserLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <h1 style={{ color: 'var(--text-primary)' }}>User not found</h1>
        <p style={{ color: 'var(--text-muted)' }}>The profile you are looking for does not exist.</p>
      </div>
    );
  }

  // At this point profile exists
  const userPosts = posts.filter(post => post.userId === profileId);

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '24px 16px' }}>
      <ProfileHeader profile={profile} />
      <UserStats profile={profile} />

      <div style={{ marginTop: 32 }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 16 }}>
          Posts
        </h2>

        {isPrivateAndLocked ? (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center',
            padding: '64px 20px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            textAlign: 'center'
          }}>
            <div style={{ 
              width: 64, 
              height: 64, 
              borderRadius: '50%', 
              background: 'var(--bg-elevated)', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              marginBottom: 16
            }}>
              <ShieldAlert size={32} color="var(--text-muted)" />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 8px 0' }}>
              This account is private
            </h3>
            <p style={{ color: 'var(--text-secondary)', margin: 0, maxWidth: 300 }}>
              Follow this account to see their photos and videos.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {isPostsLoading ? (
              <>
                <PostCardSkeleton />
                <PostCardSkeleton />
              </>
            ) : userPosts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                No posts to display.
              </div>
            ) : (
              userPosts.map(post => (
                <PostCard key={post.id} post={post} />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
