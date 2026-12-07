'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Heart,
  MessageCircle,
  UserPlus,
  UserCheck,
  Users,
  Mail,
  Calendar,
  Bell,
  Repeat2,
  X,
} from 'lucide-react';
import { AppNotification, useNotificationStore } from '@/store/useNotificationStore';
import { useUserStore } from '@/store/useUserStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { formatRelativeTime } from '@/lib/utils';

interface NotificationItemProps {
  notification: AppNotification;
}

function getBadgeVisual(type: AppNotification['type']): {
  bg: string;
  color: string;
  icon: React.ReactNode;
} {
  switch (type) {
    case 'like':
    case 'reaction':
      return {
        bg: 'var(--accent)',
        color: '#ffffff',
        icon: <Heart size={9.5} fill="currentColor" strokeWidth={2.4} />,
      };
    case 'repost':
      return {
        bg: 'var(--success)',
        color: '#ffffff',
        icon: <Repeat2 size={10.5} strokeWidth={2.5} />,
      };
    case 'comment':
      return {
        bg: 'var(--cta-bg)',
        color: 'var(--cta-text)',
        icon: <MessageCircle size={9.5} fill="currentColor" strokeWidth={2} />,
      };
    case 'follow':
    case 'follow_request':
      return {
        bg: 'var(--cta-bg)',
        color: 'var(--cta-text)',
        icon: <UserPlus size={9.5} strokeWidth={2.4} />,
      };
    case 'follow_accepted':
      return {
        bg: 'var(--cta-bg)',
        color: 'var(--cta-text)',
        icon: <UserCheck size={9.5} strokeWidth={2.4} />,
      };
    case 'group_invite':
      return {
        bg: 'var(--bg-elevated)',
        color: 'var(--text-primary)',
        icon: <Users size={9.5} strokeWidth={2.4} />,
      };
    case 'message':
      return {
        bg: 'var(--cta-bg)',
        color: 'var(--cta-text)',
        icon: <Mail size={9.5} strokeWidth={2.4} />,
      };
    case 'event':
      return {
        bg: 'var(--bg-elevated)',
        color: 'var(--text-primary)',
        icon: <Calendar size={9.5} strokeWidth={2.4} />,
      };
    default:
      return {
        bg: 'var(--bg-elevated)',
        color: 'var(--text-primary)',
        icon: <Bell size={9.5} strokeWidth={2.4} />,
      };
  }
}

function getActionCopy(type: AppNotification['type']): string {
  switch (type) {
    case 'like':
      return 'liked your post';
    case 'reaction':
      return 'reacted to your post';
    case 'comment':
      return 'replied to your post';
    case 'repost':
      return 'reposted your post';
    case 'follow':
      return 'started following you';
    case 'follow_request':
      return 'requested to follow you';
    case 'follow_accepted':
      return 'accepted your follow request';
    case 'group_invite':
      return 'invited you to a community';
    case 'message':
      return 'sent you a message';
    case 'event':
      return 'created a community event';
    default:
      return 'interacted with you';
  }
}

function getTargetHref(notification: AppNotification): string {
  switch (notification.type) {
    case 'like':
    case 'reaction':
    case 'comment':
    case 'repost':
      return notification.referenceId ? `/post/${notification.referenceId}` : '/';
    case 'follow':
    case 'follow_request':
    case 'follow_accepted':
      return notification.actorId && notification.actorId !== 'unknown'
        ? `/profile/${notification.actorId}`
        : '/';
    case 'group_invite':
    case 'event':
      return notification.referenceId ? `/groups/${notification.referenceId}` : '/groups';
    case 'message':
      return notification.referenceId
        ? `/messages/t/${encodeURIComponent(notification.referenceId)}`
        : '/messages';
    default:
      return '/';
  }
}

export function NotificationItem({ notification }: NotificationItemProps) {
  const markAsRead = useNotificationStore((state) => state.markAsRead);
  const removeNotification = useNotificationStore((state) => state.removeNotification);
  const followStatuses = useUserStore((state) => state.followStatuses);
  const toggleFollow = useUserStore((state) => state.toggleFollow);
  const currentUserId = useAuthStore((state) => state.user?.id);

  const [isFollowBusy, setIsFollowBusy] = useState(false);
  const [hovered, setHovered] = useState(false);

  const badge = getBadgeVisual(notification.type);
  const href = getTargetHref(notification);

  const showFollowBack =
    notification.type === 'follow' &&
    Boolean(notification.actorId && notification.actorId !== 'unknown') &&
    notification.actorId !== currentUserId;

  const currentFollowStatus =
    followStatuses[notification.actorId] ?? notification.actorFollowStatus ?? 'none';

  const handleFollowToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isFollowBusy || !notification.actorId) return;
    setIsFollowBusy(true);
    try {
      await toggleFollow(notification.actorId);
    } finally {
      setIsFollowBusy(false);
    }
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    void removeNotification(notification.id);
  };

  const snippet = notification.postPreview?.excerpt || notification.message;

  return (
    <Link
      href={href}
      onClick={() => {
        if (!notification.isRead) void markAsRead(notification.id);
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '13px 18px',
        margin: '0 8px',
        borderRadius: 14,
        textDecoration: 'none',
        background: hovered
          ? 'var(--bg-hover-pill)'
          : !notification.isRead
            ? 'color-mix(in srgb, var(--accent) 4.5%, transparent)'
            : 'transparent',
        transition: 'background 150ms ease',
      }}
    >
      {/* Subtle Unread Accent Indicator on Left Edge */}
      {!notification.isRead && (
        <span
          aria-label="Unread"
          style={{
            position: 'absolute',
            left: 5,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 3,
            height: 22,
            borderRadius: 999,
            background: 'var(--accent)',
          }}
        />
      )}

      {/* Avatar with Disciplined Corner Type Badge */}
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <Avatar
          size="md"
          name={notification.actorName}
          src={notification.actorAvatar}
          style={{ width: 42, height: 42 }}
        />
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: 19,
            height: 19,
            borderRadius: '50%',
            background: badge.bg,
            color: badge.color,
            border: '2px solid var(--bg-base)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {badge.icon}
        </span>
      </div>

      {/* Main Notification Copy */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p
          style={{
            margin: 0,
            fontSize: 14.5,
            lineHeight: 1.42,
            color: 'var(--text-primary)',
          }}
        >
          <span style={{ fontWeight: 700 }}>{notification.actorName}</span>{' '}
          <span
            style={{
              color: notification.isRead ? 'var(--text-secondary)' : 'var(--text-primary)',
              fontWeight: notification.isRead ? 400 : 500,
            }}
          >
            {getActionCopy(notification.type)}
          </span>
        </p>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginTop: 3,
            fontSize: 12.5,
            color: 'var(--text-muted)',
            minWidth: 0,
          }}
        >
          <span style={{ flexShrink: 0 }}>
            {formatRelativeTime(notification.createdAt, false)}
          </span>
          {snippet && (
            <>
              <span style={{ flexShrink: 0 }}>·</span>
              <span
                style={{
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  color: 'var(--text-secondary)',
                }}
              >
                {snippet}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Clean Right Slot: Media Thumbnail / Follow Back + Hover-Only Dismiss */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        {notification.postPreview?.imageUrl && (
          <img
            src={notification.postPreview.imageUrl}
            alt=""
            style={{
              width: 46,
              height: 46,
              borderRadius: 10,
              objectFit: 'cover',
              border: '1px solid var(--border)',
              background: 'var(--bg-surface)',
              display: 'block',
            }}
          />
        )}

        {showFollowBack && (
          <button
            type="button"
            disabled={isFollowBusy}
            onClick={handleFollowToggle}
            className={
              currentFollowStatus === 'none' ? 'btn btn-cta btn-sm' : 'btn btn-secondary btn-sm'
            }
            style={{ height: 32, padding: '0 14px', fontSize: 12.5, borderRadius: 999 }}
          >
            {currentFollowStatus === 'following'
              ? 'Following'
              : currentFollowStatus === 'pending'
                ? 'Requested'
                : 'Follow back'}
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss notification"
          title="Dismiss"
          style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            border: 'none',
            background: hovered ? 'var(--bg-elevated)' : 'transparent',
            color: 'var(--text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            opacity: hovered ? 1 : 0,
            pointerEvents: hovered ? 'auto' : 'none',
            transition: 'opacity 140ms ease, background 140ms ease',
          }}
        >
          <X size={14} />
        </button>
      </div>
    </Link>
  );
}
