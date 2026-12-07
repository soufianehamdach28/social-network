'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Search, Lock, Loader2, Users } from 'lucide-react';
import api from '@/lib/axios';
import { useAuthStore } from '@/store/useAuthStore';
import { useUserStore } from '@/store/useUserStore';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';

export type FollowListTab = 'following' | 'followers';

interface FollowListUser {
  id: string;
  first_last_name: string;
  bio?: string | null;
  avatar_url?: string | null;
  is_private?: boolean;
  is_online?: boolean;
  follow_status?: 'self' | 'following' | 'pending' | 'none';
  follow_request_id?: string | null;
}

interface FollowListModalProps {
  profileId: string;
  profileName: string;
  initialTab: FollowListTab;
  followingCount: number;
  followersCount: number;
  open: boolean;
  onClose: () => void;
}

export function FollowListModal({
  profileId,
  profileName,
  initialTab,
  followingCount,
  followersCount,
  open,
  onClose,
}: FollowListModalProps) {
  const currentUser = useAuthStore((state) => state.user);
  const { followStatuses, hydrateFollowStatuses, toggleFollow, fetchProfile } = useUserStore();

  const [tab, setTab] = useState<FollowListTab>(initialTab);
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<FollowListUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setQuery('');
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open || !profileId) return;
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await api.get(`/users/${profileId}/${tab}`);
        const list: FollowListUser[] = Array.isArray(res.data) ? res.data : [];
        if (cancelled) return;
        setUsers(list);
        hydrateFollowStatuses(
          list
            .filter((u) => u.id !== currentUser?.id)
            .map((u) => ({
              id: u.id,
              status: u.follow_status,
              requestId: u.follow_request_id,
            })),
        );
      } catch (err: any) {
        if (cancelled) return;
        const status = err?.response?.status;
        setUsers([]);
        setErrorMsg(
          status === 403
            ? 'This account is private. Only approved followers can see this list.'
            : 'Unable to load this list right now.',
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [open, profileId, tab, currentUser?.id, hydrateFollowStatuses]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const name = (u.first_last_name || '').toLowerCase();
      const handle = name.replace(/[^a-z0-9]/g, '');
      return name.includes(q) || handle.includes(q);
    });
  }, [users, query]);

  const handleToggle = async (targetUserId: string) => {
    if (busyIds[targetUserId]) return;
    setBusyIds((prev) => ({ ...prev, [targetUserId]: true }));
    try {
      await toggleFollow(targetUserId);
      // Keep own profile's following count fresh when toggling from own modal
      if (currentUser?.id === profileId) {
        void fetchProfile(profileId);
      }
    } finally {
      setBusyIds((prev) => ({ ...prev, [targetUserId]: false }));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={profileName} size="md">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Tab Switcher */}
        <div
          role="tablist"
          aria-label="Connections"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            padding: 4,
            borderRadius: 12,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          {(
            [
              { id: 'following', label: 'Following', count: followingCount },
              { id: 'followers', label: 'Followers', count: followersCount },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                style={{
                  height: 36,
                  borderRadius: 9,
                  border: active ? '1px solid var(--border-strong)' : '1px solid transparent',
                  background: active ? 'var(--bg-base)' : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontSize: 13.5,
                  fontWeight: active ? 700 : 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: active ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {item.label}{' '}
                <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>({item.count})</span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 12,
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${tab}...`}
            style={{
              width: '100%',
              height: 38,
              padding: '0 12px 0 36px',
              borderRadius: 10,
              border: '1px solid var(--border)',
              background: 'var(--bg-input)',
              color: 'var(--text-primary)',
              fontSize: 13.5,
              fontFamily: 'inherit',
            }}
          />
        </div>

        {/* List Body */}
        <div
          style={{
            minHeight: 160,
            maxHeight: 380,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            paddingRight: 2,
          }}
        >
          {isLoading ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '44px 0',
                color: 'var(--text-muted)',
                fontSize: 13.5,
              }}
            >
              <Loader2 size={16} className="animate-spin" />
              <span>Loading {tab}...</span>
            </div>
          ) : errorMsg ? (
            <div
              style={{
                padding: '36px 16px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
                color: 'var(--text-secondary)',
                fontSize: 13.5,
              }}
            >
              <Lock size={22} color="var(--text-muted)" />
              <span>{errorMsg}</span>
            </div>
          ) : filtered.length === 0 ? (
            <div
              style={{
                padding: '40px 16px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                color: 'var(--text-muted)',
                fontSize: 13.5,
              }}
            >
              <Users size={22} />
              <span>
                {query.trim()
                  ? 'No matching people found.'
                  : tab === 'following'
                    ? 'Not following anyone yet.'
                    : 'No followers yet.'}
              </span>
            </div>
          ) : (
            filtered.map((person) => {
              const name = person.first_last_name || 'Sayplaza user';
              const handle = `@${name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`;
              const isSelf = currentUser?.id === person.id;
              const status = followStatuses[person.id] ?? (person.follow_status === 'following' || person.follow_status === 'pending' ? person.follow_status : 'none');
              const isBusy = Boolean(busyIds[person.id]);

              return (
                <div
                  key={person.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '9px 10px',
                    borderRadius: 12,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <Link
                    href={`/profile/${person.id}`}
                    onClick={onClose}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      minWidth: 0,
                      flex: 1,
                      textDecoration: 'none',
                    }}
                  >
                    <Avatar
                      size="md"
                      name={name}
                      src={person.avatar_url}
                      online={person.is_online}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 14,
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {name}
                        </span>
                        {person.is_private && (
                          <Lock size={12} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                        )}
                      </div>
                      <div
                        style={{
                          fontSize: 12.5,
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {handle}
                      </div>
                      {person.bio && (
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--text-muted)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            marginTop: 2,
                          }}
                        >
                          {person.bio}
                        </div>
                      )}
                    </div>
                  </Link>

                  {!isSelf && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggle(person.id)}
                      className={
                        status === 'none' ? 'btn btn-cta btn-sm' : 'btn btn-secondary btn-sm'
                      }
                      style={{ height: 32, padding: '0 13px', flexShrink: 0 }}
                    >
                      {status === 'following'
                        ? 'Following'
                        : status === 'pending'
                          ? 'Requested'
                          : 'Follow'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
