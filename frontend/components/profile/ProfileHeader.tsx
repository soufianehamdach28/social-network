'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Calendar, Share2, Check, X, MoreHorizontal, VolumeX, Ban } from 'lucide-react';
import api from '@/lib/axios';
import { UserProfile, useUserStore } from '@/store/useUserStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useChatStore } from '@/store/useChatStore';
import { useSocketStore } from '@/store/useSocketStore';
import { Avatar } from '../ui/Avatar';
import { EditProfileModal } from './EditProfileModal';
import { FollowListModal, FollowListTab } from './FollowListModal';
import { useToast } from '../ui/Toast';
import { formatLastSeen } from '@/lib/utils';

interface ProfileHeaderProps {
  profile: UserProfile;
}

function formatJoinedDate(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function ProfileHeader({ profile }: ProfileHeaderProps) {
  const currentUser = useAuthStore((state) => state.user);
  const { followStatuses, toggleFollow, fetchProfile } = useUserStore();
  const onlineUserIds = useSocketStore((state) => state.onlineUserIds);
  const createConversation = useChatStore((state) => state.createConversation);
  const { toast } = useToast();
  const router = useRouter();

  const followStatus = followStatuses[profile.id] || 'none';
  const isCurrentUser = currentUser?.id === profile.id;
  const canViewConnections = isCurrentUser || !profile.isPrivate || followStatus === 'following';

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [followListTab, setFollowListTab] = useState<FollowListTab | null>(null);
  const [avatarLightboxOpen, setAvatarLightboxOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [moreMenuOpen]);

  const handleMuteUser = async () => {
    setMoreMenuOpen(false);
    try {
      await api.post(`/users/${profile.id}/mute`);
      toast(`Muted ${fullName}. You can manage muted accounts in Settings.`, 'info');
    } catch {
      toast('Could not mute user right now.', 'error');
    }
  };

  const handleBlockUser = async () => {
    setMoreMenuOpen(false);
    try {
      await api.post(`/users/${profile.id}/block`);
      toast(`Blocked ${fullName}.`, 'info');
      router.push('/');
    } catch {
      toast('Could not block user right now.', 'error');
    }
  };

  useEffect(() => {
    if (!avatarLightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAvatarLightboxOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [avatarLightboxOpen]);

  const handleMessageClick = async () => {
    try {
      const chatId = await createConversation(profile.id);
      router.push(`/messages/t/${encodeURIComponent(chatId)}`);
    } catch (error) {
      console.error('Failed to start conversation:', error);
    }
  };

  const handleCopyProfileLink = async () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/profile/${profile.id}`;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedLink(true);
      toast('Profile link copied', 'success');
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      toast('Could not copy profile link', 'error');
    }
  };

  const fullName = `${profile.firstName} ${profile.lastName}`.trim();
  const handle = `@${profile.firstName.toLowerCase()}${profile.lastName.toLowerCase()}`.replace(
    /\s+/g,
    '',
  );
  const joinedLabel = formatJoinedDate(profile.createdAt);
  const isLiveOnline = onlineUserIds.includes(profile.id) || Boolean(profile.isOnline);
  const presenceLabel = !isCurrentUser ? formatLastSeen(isLiveOnline, profile.lastSeen) : null;

  return (
    <div style={{ borderBottom: '1px solid var(--border)' }}>
      {/* Editorial Textured Banner */}
      <div className="x-profile-banner" />

      <div style={{ padding: '0 16px 18px', position: 'relative' }}>
        {/* Overlapping Avatar + Action Row */}
        <div className="x-profile-top-row">
          <div className="x-profile-avatar-ring">
            {profile.avatarUrl ? (
              <button
                type="button"
                onClick={() => setAvatarLightboxOpen(true)}
                aria-label={`View ${fullName}'s profile photo`}
                title="View profile photo"
                style={{
                  display: 'block',
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  borderRadius: '50%',
                  cursor: 'zoom-in',
                }}
              >
                <Avatar
                  size="xl"
                  name={fullName}
                  src={profile.avatarUrl}
                  className="x-profile-avatar"
                />
              </button>
            ) : (
              <Avatar
                size="xl"
                name={fullName}
                src={profile.avatarUrl}
                className="x-profile-avatar"
              />
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 4 }}>
            <button
              type="button"
              onClick={handleCopyProfileLink}
              aria-label="Copy profile link"
              title="Copy profile link"
              style={{
                width: 38,
                height: 38,
                borderRadius: '50%',
                background: 'transparent',
                border: '1px solid var(--border-strong)',
                color: copiedLink ? 'var(--success)' : 'var(--text-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {copiedLink ? <Check size={17} /> : <Share2 size={17} />}
            </button>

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
                <div ref={moreMenuRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setMoreMenuOpen((v) => !v)}
                    aria-label="More profile actions"
                    aria-haspopup="menu"
                    aria-expanded={moreMenuOpen}
                    title="More options"
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      background: moreMenuOpen ? 'var(--bg-hover-pill)' : 'transparent',
                      border: '1px solid var(--border-strong)',
                      color: 'var(--text-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <MoreHorizontal size={18} />
                  </button>

                  {moreMenuOpen && (
                    <div
                      role="menu"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 6px)',
                        right: 0,
                        minWidth: 196,
                        padding: 6,
                        borderRadius: 14,
                        background: 'var(--bg-base)',
                        border: '1px solid var(--border-strong)',
                        boxShadow: 'var(--shadow-lg)',
                        zIndex: 60,
                      }}
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleMuteUser}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '9px 11px',
                          borderRadius: 9,
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--text-primary)',
                          fontSize: 13.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                        }}
                      >
                        <VolumeX size={15} style={{ color: 'var(--text-secondary)' }} />
                        <span>Mute {profile.firstName}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleBlockUser}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '9px 11px',
                          borderRadius: 9,
                          border: 'none',
                          background: 'transparent',
                          color: 'var(--danger)',
                          fontSize: 13.5,
                          fontWeight: 600,
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                        }}
                      >
                        <Ban size={15} />
                        <span>Block {profile.firstName}</span>
                      </button>
                    </div>
                  )}
                </div>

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
            <Lock size={15} color="var(--text-secondary)" aria-label="Private account" />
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
              lineHeight: 1.48,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {profile.bio}
          </p>
        )}

        {/* Joined Date & Live Presence Metadata */}
        {(joinedLabel || presenceLabel) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '6px 16px',
              fontSize: 13.5,
              color: 'var(--text-secondary)',
              marginBottom: 12,
            }}
          >
            {joinedLabel && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={14} style={{ color: 'var(--text-muted)' }} />
                <span>Joined {joinedLabel}</span>
              </span>
            )}
            {presenceLabel && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: isLiveOnline ? 'var(--success)' : 'var(--text-muted)',
                  }}
                />
                <span style={{ color: isLiveOnline ? 'var(--success)' : 'var(--text-secondary)' }}>
                  {presenceLabel}
                </span>
              </span>
            )}
          </div>
        )}

        {/* Inline Following / Followers Interactive Stats */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 14 }}>
          {canViewConnections ? (
            <>
              <button
                type="button"
                className="profile-stat-link"
                onClick={() => setFollowListTab('following')}
              >
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {profile.followingCount}
                </span>{' '}
                <span style={{ color: 'var(--text-secondary)' }}>Following</span>
              </button>
              <button
                type="button"
                className="profile-stat-link"
                onClick={() => setFollowListTab('followers')}
              >
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {profile.followersCount}
                </span>{' '}
                <span style={{ color: 'var(--text-secondary)' }}>Followers</span>
              </button>
            </>
          ) : (
            <>
              <div title="Follow this private account to see their following list">
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {profile.followingCount}
                </span>{' '}
                <span style={{ color: 'var(--text-secondary)' }}>Following</span>
              </div>
              <div title="Follow this private account to see their followers list">
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                  {profile.followersCount}
                </span>{' '}
                <span style={{ color: 'var(--text-secondary)' }}>Followers</span>
              </div>
            </>
          )}
        </div>
      </div>

      {canViewConnections && (
        <FollowListModal
          profileId={profile.id}
          profileName={fullName}
          initialTab={followListTab || 'following'}
          followingCount={profile.followingCount}
          followersCount={profile.followersCount}
          open={followListTab !== null}
          onClose={() => setFollowListTab(null)}
        />
      )}

      {/* Frosted Avatar Lightbox */}
      {avatarLightboxOpen &&
        profile.avatarUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${fullName}'s profile photo`}
            onClick={() => setAvatarLightboxOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 140,
              background: 'rgba(17, 17, 19, 0.38)',
              backdropFilter: 'blur(5px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 24,
              animation: 'fadeIn 150ms ease-out',
            }}
          >
            <button
              type="button"
              onClick={() => setAvatarLightboxOpen(false)}
              aria-label="Close photo preview"
              style={{
                position: 'fixed',
                top: 18,
                right: 20,
                width: 38,
                height: 38,
                borderRadius: '50%',
                border: '1px solid color-mix(in srgb, var(--border-strong) 60%, transparent)',
                background: 'color-mix(in srgb, var(--bg-base) 70%, transparent)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                color: 'var(--text-primary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={19} />
            </button>
            <img
              src={profile.avatarUrl}
              alt={fullName}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 'min(360px, 82vw)',
                height: 'min(360px, 82vw)',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '3px solid color-mix(in srgb, var(--bg-base) 80%, transparent)',
                boxShadow: '0 22px 60px rgba(0, 0, 0, 0.28)',
                animation: 'scaleIn 160ms ease-out',
              }}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
