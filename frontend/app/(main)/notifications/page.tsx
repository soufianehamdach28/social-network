'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { CheckCheck, Bell, UserPlus, Check, X, Loader2 } from 'lucide-react';
import { AppNotification, useNotificationStore } from '@/store/useNotificationStore';
import { NotificationItem } from '@/components/notifications/NotificationItem';
import { NotificationSkeleton } from '@/components/skeletons/PageSkeletons';
import { Avatar } from '@/components/ui/Avatar';
import { useToast } from '@/components/ui/Toast';
import { formatRelativeTime } from '@/lib/utils';

type NotificationFilter = 'all' | 'unread' | 'activity' | 'follows';

const ACTIVITY_TYPES = new Set(['like', 'reaction', 'comment', 'repost']);
const FOLLOW_TYPES = new Set(['follow', 'follow_request', 'follow_accepted']);

function groupNotificationsByDate(items: AppNotification[]): Array<{
  label: string;
  items: AppNotification[];
}> {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;

  const today: AppNotification[] = [];
  const thisWeek: AppNotification[] = [];
  const earlier: AppNotification[] = [];

  for (const item of items) {
    const ts = new Date(item.createdAt).getTime();
    if (ts >= startOfToday) {
      today.push(item);
    } else if (ts >= startOfWeek) {
      thisWeek.push(item);
    } else {
      earlier.push(item);
    }
  }

  return [
    { label: 'Today', items: today },
    { label: 'This week', items: thisWeek },
    { label: 'Earlier', items: earlier },
  ].filter((g) => g.items.length > 0);
}

export default function NotificationsPage() {
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [busyRequestIds, setBusyRequestIds] = useState<Record<string, 'accept' | 'decline'>>({});
  const { toast } = useToast();

  const {
    notifications,
    followRequests,
    unreadCount,
    markAllAsRead,
    fetchNotifications,
    fetchFollowRequests,
    acceptFollowRequest,
    declineFollowRequest,
    isLoading,
  } = useNotificationStore();

  useEffect(() => {
    void fetchNotifications();
    void fetchFollowRequests();
  }, [fetchNotifications, fetchFollowRequests]);

  const visibleNotifications = useMemo(() => {
    switch (filter) {
      case 'unread':
        return notifications.filter((n) => !n.isRead);
      case 'activity':
        return notifications.filter((n) => ACTIVITY_TYPES.has(n.type));
      case 'follows':
        return notifications.filter((n) => FOLLOW_TYPES.has(n.type));
      default:
        return notifications;
    }
  }, [notifications, filter]);

  const grouped = useMemo(
    () => groupNotificationsByDate(visibleNotifications),
    [visibleNotifications],
  );

  const showFollowRequestsCard =
    followRequests.length > 0 && (filter === 'all' || filter === 'follows');

  const handleRequestAction = async (
    requestId: string,
    userName: string,
    action: 'accept' | 'decline',
  ) => {
    if (busyRequestIds[requestId]) return;
    setBusyRequestIds((prev) => ({ ...prev, [requestId]: action }));
    try {
      if (action === 'accept') {
        await acceptFollowRequest(requestId);
        toast(`Accepted ${userName}'s follow request`, 'success');
      } else {
        await declineFollowRequest(requestId);
        toast(`Declined ${userName}'s follow request`, 'info');
      }
    } catch {
      toast('Could not update follow request. Please try again.', 'error');
    } finally {
      setBusyRequestIds((prev) => {
        const next = { ...prev };
        delete next[requestId];
        return next;
      });
    }
  };

  const filterPills: { id: NotificationFilter; label: string; count?: number }[] = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: 'Unread', count: unreadCount > 0 ? unreadCount : undefined },
    { id: 'activity', label: 'Activity' },
    {
      id: 'follows',
      label: 'Follows',
      count: followRequests.length > 0 ? followRequests.length : undefined,
    },
  ];

  return (
    <div style={{ paddingBottom: 32 }}>
      {/* Calm Sticky Header with Rounded Filter Pills */}
      <header
        className="x-sticky-header"
        style={{
          borderBottom: '1px solid var(--border)',
          paddingBottom: 12,
        }}
      >
        <div className="x-header-bar" style={{ paddingBottom: 8 }}>
          <h1 className="x-header-title">Notifications</h1>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllAsRead}
              className="btn btn-ghost btn-sm"
              style={{
                color: 'var(--text-secondary)',
                fontSize: 13,
                fontWeight: 600,
                gap: 6,
              }}
            >
              <CheckCheck size={15} />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Notification filters"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '0 16px',
            overflowX: 'auto',
          }}
        >
          {filterPills.map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(pill.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  height: 32,
                  padding: '0 14px',
                  borderRadius: 999,
                  border: active ? '1px solid transparent' : '1px solid var(--border)',
                  background: active ? 'var(--cta-bg)' : 'transparent',
                  color: active ? 'var(--cta-text)' : 'var(--text-secondary)',
                  fontSize: 13,
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                  transition: 'background 150ms ease, color 150ms ease, border-color 150ms ease',
                }}
              >
                <span>{pill.label}</span>
                {pill.count !== undefined && (
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '0 6px',
                      height: 17,
                      minWidth: 17,
                      borderRadius: 999,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: active
                        ? 'color-mix(in srgb, var(--cta-text) 16%, transparent)'
                        : 'var(--accent-muted)',
                      color: active ? 'var(--cta-text)' : 'var(--accent)',
                    }}
                  >
                    {pill.count > 99 ? '99+' : pill.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Elevated Rounded Follow Requests Card */}
      {showFollowRequestsCard && (
        <section
          aria-label="Follow requests"
          style={{
            margin: '16px 16px 4px',
            borderRadius: 16,
            border: '1px solid var(--border-strong)',
            background: 'var(--bg-surface)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px 10px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 13.5,
                fontWeight: 700,
                color: 'var(--text-primary)',
              }}
            >
              <UserPlus size={15} style={{ color: 'var(--accent)' }} />
              <span>Follow requests</span>
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: '1px 7px',
                  borderRadius: 999,
                  background: 'var(--accent-muted)',
                  color: 'var(--accent)',
                }}
              >
                {followRequests.length}
              </span>
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {followRequests.map((req) => {
              const busyAction = busyRequestIds[req.requestId];
              return (
                <div
                  key={req.requestId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '11px 16px',
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <Link
                    href={`/profile/${req.user.id}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 11,
                      minWidth: 0,
                      flex: 1,
                      textDecoration: 'none',
                    }}
                  >
                    <Avatar
                      size="md"
                      name={req.user.name}
                      src={req.user.avatarUrl}
                      online={req.user.isOnline}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {req.user.name}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        Requested to follow · {formatRelativeTime(req.createdAt, false)}
                      </div>
                    </div>
                  </Link>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handleRequestAction(req.requestId, req.user.name, 'accept')}
                      className="btn btn-cta btn-sm"
                      style={{ height: 32, padding: '0 13px', gap: 5 }}
                    >
                      {busyAction === 'accept' ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Check size={14} />
                      )}
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyAction)}
                      onClick={() => handleRequestAction(req.requestId, req.user.name, 'decline')}
                      className="btn btn-secondary btn-sm"
                      aria-label={`Decline ${req.user.name}'s follow request`}
                      title="Decline"
                      style={{ height: 32, width: 32, padding: 0 }}
                    >
                      {busyAction === 'decline' ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <X size={15} />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Airy Time-Grouped Notifications */}
      <section aria-label="Notifications list">
        {isLoading && notifications.length === 0 ? (
          <NotificationSkeleton count={6} />
        ) : grouped.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '72px 24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                color: 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 4,
              }}
            >
              <Bell size={22} />
            </span>
            <p style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              {filter === 'unread'
                ? "You're all caught up"
                : filter === 'activity'
                  ? 'No post activity yet'
                  : filter === 'follows'
                    ? 'No follow updates yet'
                    : 'No notifications yet'}
            </p>
            <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0, maxWidth: 300, lineHeight: 1.5 }}>
              Likes, replies, reposts, and new followers will appear here in real time.
            </p>
          </div>
        ) : (
          <div style={{ paddingTop: 6 }}>
            {grouped.map((group) => (
              <div key={group.label} style={{ marginBottom: 8 }}>
                <div
                  style={{
                    padding: '16px 20px 8px',
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                    color: 'var(--text-primary)',
                  }}
                >
                  {group.label}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {group.items.map((notification) => (
                    <NotificationItem key={notification.id} notification={notification} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
