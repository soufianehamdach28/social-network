'use client';

import { useNotificationStore } from '@/store/useNotificationStore';
import { NotificationItem } from './NotificationItem';
import { Bell } from 'lucide-react';

export function NotificationList() {
  const notifications = useNotificationStore(state => state.notifications);

  if (notifications.length === 0) {
    return (
      <div style={{ 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center',
        padding: '64px 20px',
        color: 'var(--text-muted)'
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
          <Bell size={32} color="var(--text-muted)" />
        </div>
        <p style={{ fontSize: 16, color: 'var(--text-primary)', fontWeight: 500, margin: '0 0 8px 0' }}>
          You're all caught up!
        </p>
        <p style={{ margin: 0, fontSize: 14 }}>
          No new notifications right now.
        </p>
      </div>
    );
  }

  return (
    <div style={{ 
      background: 'var(--bg-surface)', 
      border: '1px solid var(--border)', 
      borderRadius: 'var(--radius-lg)', 
      overflow: 'hidden',
      boxShadow: 'var(--shadow-sm)'
    }}>
      {notifications.map(notification => (
        <NotificationItem key={notification.id} notification={notification} />
      ))}
    </div>
  );
}
