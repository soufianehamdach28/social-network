'use client';

import { useEffect, useState } from 'react';
import { useNotificationStore } from '@/store/useNotificationStore';
import { NotificationItem } from '@/components/notifications/NotificationItem';
import { CheckCheck, Loader2, Bell } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function NotificationsPage() {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const { notifications, unreadCount, markAllAsRead, fetchNotifications, isLoading } =
    useNotificationStore();

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const visibleNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <div>
      <header className="x-sticky-header">
        <div className="x-header-bar">
          <h1 className="x-header-title">Notifications</h1>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--accent)' }}
            >
              <CheckCheck size={16} />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        <div className="x-tabs" role="tablist" aria-label="Notification filters">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            onClick={() => setFilter('all')}
            className={cn('x-tab', filter === 'all' && 'x-tab-active')}
          >
            All
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'unread'}
            onClick={() => setFilter('unread')}
            className={cn('x-tab', filter === 'unread' && 'x-tab-active')}
          >
            Unread{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
        </div>
      </header>

      <section aria-label="Notifications list">
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '56px 0' }}>
            <Loader2 className="animate-spin" size={28} color="var(--accent)" />
          </div>
        ) : visibleNotifications.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '64px 24px', color: 'var(--text-secondary)' }}>
            <Bell size={36} style={{ margin: '0 auto 12px', opacity: 0.6 }} />
            <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
              {filter === 'unread' ? 'You are all caught up' : 'Nothing to see here — yet'}
            </p>
            <p style={{ fontSize: 14, margin: 0 }}>
              Likes, replies, follows, and mentions will appear here.
            </p>
          </div>
        ) : (
          <div>
            {visibleNotifications.map((notification) => (
              <NotificationItem key={notification.id} notification={notification} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
