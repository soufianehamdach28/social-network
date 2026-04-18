'use client';

import { useEffect } from 'react';
import { useNotificationStore } from '@/store/useNotificationStore';
import { NotificationList } from '@/components/notifications/NotificationList';
import { CheckCheck, Loader2 } from 'lucide-react';

export default function NotificationsPage() {
  const { unreadCount, markAllAsRead, fetchNotifications, isLoading } = useNotificationStore();

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '24px 16px' }}>
      <header style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        marginBottom: 24 
      }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
          Notifications
          {unreadCount > 0 && (
            <span style={{ 
              background: 'var(--primary)', 
              color: 'white', 
              fontSize: '0.875rem', 
              padding: '2px 8px', 
              borderRadius: 'var(--radius-full)',
              marginLeft: 12,
              verticalAlign: 'middle'
            }}>
              {unreadCount} new
            </span>
          )}
        </h1>

        {unreadCount > 0 && (
          <button 
            onClick={markAllAsRead}
            className="btn btn-ghost" 
            style={{ padding: '6px 12px', fontSize: 14, color: 'var(--text-secondary)' }}
          >
            <CheckCheck size={18} style={{ marginRight: 6 }} />
            Mark all as read
          </button>
        )}
      </header>

      <main>
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '40px 0' }}>
            <Loader2 className="animate-spin" size={32} color="var(--primary)" />
          </div>
        ) : (
          <NotificationList />
        )}
      </main>
    </div>
  );
}
