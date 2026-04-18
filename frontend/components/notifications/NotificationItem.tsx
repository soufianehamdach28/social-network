'use client';

import { AppNotification, useNotificationStore } from '@/store/useNotificationStore';
import { Avatar } from '../ui/Avatar';
import { Heart, MessageCircle, UserPlus, Users } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';

interface NotificationItemProps {
  notification: AppNotification;
}

export function NotificationItem({ notification }: NotificationItemProps) {
  const markAsRead = useNotificationStore(state => state.markAsRead);

  const getIcon = () => {
    switch (notification.type) {
      case 'like':
        return <Heart size={20} fill="var(--danger)" color="var(--danger)" />;
      case 'comment':
        return <MessageCircle size={20} fill="var(--primary)" color="var(--primary)" />;
      case 'follow':
        return <UserPlus size={20} color="var(--accent)" />;
      case 'group_invite':
        return <Users size={20} color="var(--success)" />;
    }
  };

  const getMessage = () => {
    switch (notification.type) {
      case 'like':
        return <span>liked your post.</span>;
      case 'comment':
        return <span>commented on your post.</span>;
      case 'follow':
        return <span>started following you.</span>;
      case 'group_invite':
        return <span>invited you to join a group.</span>;
    }
  };

  const getLink = () => {
    switch (notification.type) {
      case 'like':
      case 'comment':
        // In a real app, this would link to /post/[id]
        return `/`; 
      case 'follow':
        return `/profile/${notification.actorId}`;
      case 'group_invite':
        return `/groups`;
    }
  };

  const handleClick = () => {
    if (!notification.isRead) {
      markAsRead(notification.id);
    }
  };

  return (
    <Link 
      href={getLink()} 
      onClick={handleClick}
      style={{ 
        display: 'flex', 
        padding: '16px 20px', 
        gap: 16,
        textDecoration: 'none',
        background: notification.isRead ? 'var(--bg-surface)' : 'var(--bg-elevated)',
        borderBottom: '1px solid var(--border)',
        transition: 'background 0.2s',
        position: 'relative'
      }}
      className="hover:bg-[color:var(--bg-elevated)]"
    >
      {!notification.isRead && (
        <div style={{
          position: 'absolute',
          top: 24,
          left: 8,
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: 'var(--primary)'
        }} />
      )}

      <div style={{ position: 'relative', flexShrink: 0 }}>
        <Avatar size="md" name={notification.actorName} src={notification.actorAvatar} />
        <div style={{
          position: 'absolute',
          bottom: -4,
          right: -4,
          background: 'var(--bg-surface)',
          borderRadius: '50%',
          padding: 2,
          display: 'flex'
        }}>
          {getIcon()}
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: '0 0 4px 0', fontSize: 15, color: 'var(--text-primary)', lineHeight: 1.4 }}>
          <span style={{ fontWeight: 600 }}>{notification.actorName}</span>{' '}
          <span style={{ color: 'var(--text-secondary)' }}>{getMessage()}</span>
        </p>
        
        {notification.message && (
          <p style={{ 
            margin: '0 0 4px 0', 
            fontSize: 14, 
            color: 'var(--text-secondary)',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden'
          }}>
            "{notification.message}"
          </p>
        )}
        
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
        </span>
      </div>
    </Link>
  );
}
