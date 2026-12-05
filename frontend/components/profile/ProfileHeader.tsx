'use client';

import { UserProfile, useUserStore } from '@/store/useUserStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { Lock, Mail } from 'lucide-react';
import { useState } from 'react';
import { EditProfileModal } from './EditProfileModal';
import { useChatStore } from '@/store/useChatStore';
import { useRouter } from 'next/navigation';

interface ProfileHeaderProps {
  profile: UserProfile;
}

export function ProfileHeader({ profile }: ProfileHeaderProps) {
  const currentUser = useAuthStore((state) => state.user);
  const { followStatuses, toggleFollow, fetchProfile } = useUserStore();
  const followStatus = followStatuses[profile.id] || 'none';

  const isCurrentUser = currentUser?.id === profile.id;
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const router = useRouter();
  const createConversation = useChatStore((state) => state.createConversation);

  const handleMessageClick = async () => {
    try {
      const chatId = await createConversation(profile.id);
      router.push(`/messages/t/${encodeURIComponent(chatId)}`);
    } catch (error) {
      console.error('Failed to start conversation:', error);
    }
  };

  const fullName = `${profile.firstName} ${profile.lastName}`.trim();
  const handle = `@${profile.firstName.toLowerCase()}${profile.lastName.toLowerCase()}`.replace(
    /\s+/g,
    '',
  );

  return (
    <div style={{ borderBottom: '1px solid var(--border)' }}>
      {/* Edge-to-edge Banner */}
      <div className="x-profile-banner" />

      <div style={{ padding: '0 16px 16px', position: 'relative' }}>
        {/* Overlapping Avatar + Action Row */}
        <div className="x-profile-top-row">
          <div className="x-profile-avatar-ring">
            <Avatar
              size="xl"
              name={fullName}
              src={profile.avatarUrl}
              className="x-profile-avatar"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 4 }}>
            {isCurrentUser ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-md"
                  onClick={() => setIsEditModalOpen(true)}
                >
                  Edit profile
                </button>
                <EditProfileModal
                  open={isEditModalOpen}
                  profile={profile}
                  onClose={() => setIsEditModalOpen(false)}
                  onSuccess={() => {
                    fetchProfile(profile.id);
                    router.refresh();
                  }}
                />
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleMessageClick}
                  aria-label="Send direct message"
                  title="Message"
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    background: 'transparent',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <Mail size={18} />
                </button>

                <button
                  type="button"
                  onClick={() => toggleFollow(profile.id)}
                  className={
                    followStatus === 'none' ? 'btn btn-cta btn-md' : 'btn btn-secondary btn-md'
                  }
                >
                  {followStatus === 'following'
                    ? 'Following'
                    : followStatus === 'pending'
                      ? 'Requested'
                      : 'Follow'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Name, Handle, Bio */}
        <h1
          style={{
            fontSize: 20,
            fontWeight: 800,
            color: 'var(--text-primary)',
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span>{fullName}</span>
          {profile.isPrivate && (
            <Lock size={16} color="var(--text-primary)" aria-label="Private account" />
          )}
        </h1>
        <p style={{ color: 'var(--text-secondary)', margin: '2px 0 12px', fontSize: 15 }}>
          {handle}
        </p>

        {profile.bio && (
          <p
            style={{
              color: 'var(--text-primary)',
              margin: '0 0 12px',
              fontSize: 15,
              lineHeight: 1.45,
            }}
          >
            {profile.bio}
          </p>
        )}

        {/* Inline X Following / Followers Counts */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontSize: 14 }}>
          <div>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              {profile.followingCount}
            </span>{' '}
            <span style={{ color: 'var(--text-secondary)' }}>Following</span>
          </div>
          <div>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              {profile.followersCount}
            </span>{' '}
            <span style={{ color: 'var(--text-secondary)' }}>Followers</span>
          </div>
          <div>
            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
              {profile.postsCount}
            </span>{' '}
            <span style={{ color: 'var(--text-secondary)' }}>Posts</span>
          </div>
        </div>
      </div>
    </div>
  );
}
