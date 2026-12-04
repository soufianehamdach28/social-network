'use client';

import { AppNotification, useNotificationStore } from '@/store/useNotificationStore';
import { Avatar } from '../ui/Avatar';
import { Heart, MessageCircle, UserPlus, UserCheck, Users, Mail, Calendar, Bell } from 'lucide-react';
import Link from 'next/link';
import { formatRelativeTime } from '@/lib/utils';

interface NotificationItemProps {
  notification: AppNotification;
}

export function NotificationItem({ notification }: NotificationItemProps) {
  const markAsRead = useNotificationStore((state) => state.markAsRead);

  const getIcon = () => {
    switch (notification.type) {
      case 'like':
      case 'reaction':
        return <Heart size={22} fill="var(--danger)" color="var(--danger)" />;
      case 'comment':
        return <MessageCircle size={22} color="var(--accent)" />;
      case 'follow':
      case 'follow_request':
        return <UserPlus size={22} color="var(--accent)" />;
      case 'follow_accepted':
        return <UserCheck size={22} color="var(--success)" />;
      case 'group_invite':
        return <Users size={22} color="var(--success)" />;
      case 'message':
        return <Mail size={22} color="var(--accent)" />;
      case 'event':
        return <Calendar size={22} color="var(--warning)" />;
      default:
        return <Bell size={22} color="var(--text-secondary)" />;
    }
  };

  const getMessage = () => {
    switch (notification.type) {
      case 'like':
        return 'liked your post';
      case 'reaction':
        return 'reacted to your post';
      case 'comment':
        return 'replied to your post';
      case 'follow':
        return 'followed you';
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
  };

  const getLink = (): string => {
    switch (notification.type) {
      case 'like':
      case 'reaction':
      case 'comment':
        return '/';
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
        return '/messages';
      default:
        return '/';
    }
  };

  return (
    <Link
      href={getLink()}
      onClick={() => {
        if (!notification.isRead) markAsRead(notification.id);
      }}
      className="x-post"
      style={{
        textDecoration: 'none',
        background: notification.isRead ? 'transparent' : 'var(--bg-unread)',
      }}
    >
      <div style={{ width: 32, display: 'flex', justifyContent: 'flex-end', paddingTop: 4, flexShrink: 0 }}>
        {getIcon()}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <Avatar size="sm" name={notification.actorName} src={notification.actorAvatar} />
          {!notification.isRead && (
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: 'var(--accent)',
              }}
            />
          )}
        </div>

        <p style={{ margin: '0 0 4px', fontSize: 15, color: 'var(--text-primary)', lineHeight: 1.4 }}>
          <strong style={{ fontWeight: 700 }}>{notification.actorName}</strong>{' '}
          <span style={{ color: 'var(--text-secondary)' }}>{getMessage()}</span>
        </p>

        {notification.message && (
          <p style={{ margin: '0 0 4px', fontSize: 14, color: 'var(--text-secondary)' }}>
            {notification.message}
          </p>
        )}

        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          {formatRelativeTime(notification.createdAt, false)}
        </span>
      </div>
    </Link>
  );
}
