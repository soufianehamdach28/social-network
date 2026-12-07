'use client';

import { useEffect, useState, useRef } from 'react';
import { useGroupStore, mapApiGroup, Group } from '@/store/useGroupStore';
import { useAuthStore } from '@/store/useAuthStore';
import api from '@/lib/axios';
import { Users, Plus, Search, Loader2, X, Shield, Check } from 'lucide-react';
import Link from 'next/link';
import { CreateGroupModal } from '@/components/groups/CreateGroupModal';
import { GroupCardSkeleton } from '@/components/skeletons/PageSkeletons';
import { FilterPillBar, EmptyState } from '@/components/ui/PagePrimitives';
import { useToast } from '@/components/ui/Toast';

type GroupFilter = 'all' | 'joined';

export default function GroupsPage() {
  const { groups, fetchGroups, joinGroup, leaveGroup, isLoading } = useGroupStore();
  const currentUser = useAuthStore((s) => s.user);
  const { toast } = useToast();

  const [filter, setFilter] = useState<GroupFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [rankedResults, setRankedResults] = useState<Group[] | null>(null);
  const [isSearchingGroups, setIsSearchingGroups] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [busyGroupId, setBusyGroupId] = useState<string | null>(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  // Apply the shared multi-signal backend search algorithm (pg_trgm fuzzy + membership + popularity)
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setRankedResults(null);
      setIsSearchingGroups(false);
      return;
    }

    const reqId = ++reqIdRef.current;
    const timer = setTimeout(async () => {
      setIsSearchingGroups(true);
      try {
        const res = await api.get(`/search?q=${encodeURIComponent(trimmed)}&type=groups`);
        if (reqId !== reqIdRef.current) return;
        const raw = Array.isArray(res.data?.groups) ? res.data.groups : [];
        setRankedResults(raw.map(mapApiGroup));
      } catch {
        if (reqId !== reqIdRef.current) return;
        const lower = trimmed.toLowerCase();
        setRankedResults(
          groups.filter(
            (g) =>
              (g.title ?? '').toLowerCase().includes(lower) ||
              (g.description ?? '').toLowerCase().includes(lower),
          ),
        );
      } finally {
        if (reqId === reqIdRef.current) setIsSearchingGroups(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [searchQuery, groups]);

  // Keep search results in sync with store membership toggles
  const storeGroupMap = new Map(groups.map((g) => [g.id, g]));
  const baseGroups = (rankedResults ?? groups).map((g) => storeGroupMap.get(g.id) ?? g);
  const joinedCount = groups.filter((g) => g.isMember).length;
  const visibleGroups =
    filter === 'joined' ? baseGroups.filter((g) => g.isMember) : baseGroups;

  const handleToggleMembership = async (e: React.MouseEvent, group: Group) => {
    e.preventDefault();
    e.stopPropagation();
    if (busyGroupId) return;

    setBusyGroupId(group.id);
    try {
      if (group.isMember) {
        await leaveGroup(group.id);
        toast(`Left "${group.title}"`, 'info');
      } else {
        await joinGroup(group.id);
        toast(`Joined "${group.title}"`, 'success');
      }
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not update membership.';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setBusyGroupId(null);
    }
  };

  return (
    <div>
      {/* Unified Sticky Communities Header */}
      <header className="x-sticky-header" style={{ paddingBottom: 12 }}>
        <div className="x-header-bar">
          <div>
            <h1 className="x-header-title">Communities</h1>
          </div>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="btn btn-cta btn-sm"
          >
            <Plus size={15} />
            <span>Create</span>
          </button>
        </div>

        <div style={{ padding: '0 16px 10px' }}>
          <div className="searchbar">
            <Search size={17} className="searchbar-icon" />
            <input
              type="text"
              placeholder="Search communities"
              aria-label="Search communities"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="searchbar-input"
            />
            {isSearchingGroups ? (
              <Loader2
                size={15}
                className="animate-spin"
                style={{ color: 'var(--accent)', flexShrink: 0 }}
              />
            ) : searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear community search"
                className="searchbar-clear"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>
        </div>

        <FilterPillBar<GroupFilter>
          ariaLabel="Community filters"
          activeId={filter}
          onChange={setFilter}
          items={[
            { id: 'all', label: 'All', count: groups.length },
            { id: 'joined', label: 'Joined', count: joinedCount },
          ]}
        />
      </header>

      {isLoading || (isSearchingGroups && rankedResults === null) ? (
        <GroupCardSkeleton count={5} />
      ) : visibleGroups.length === 0 ? (
        <EmptyState
          icon={<Users size={22} />}
          title={
            searchQuery.trim()
              ? 'No communities match your search'
              : filter === 'joined'
                ? "You haven't joined any communities yet"
                : 'No communities yet'
          }
          description={
            searchQuery.trim()
              ? 'Try another keyword or start a new community for this topic.'
              : filter === 'joined'
                ? 'Explore all communities to find spaces you want to follow.'
                : 'Start the first community and invite people around a shared interest.'
          }
          action={
            filter === 'joined' && !searchQuery.trim() ? (
              <button
                type="button"
                className="btn btn-cta btn-sm"
                onClick={() => setFilter('all')}
              >
                Browse all communities
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-cta btn-sm"
                onClick={() => setIsCreateModalOpen(true)}
              >
                <Plus size={15} />
                <span>Create community</span>
              </button>
            )
          }
        />
      ) : (
        <div
          style={{
            padding: '10px 12px 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {visibleGroups.map((group) => {
            const isCreator = Boolean(currentUser?.id && group.creatorId === currentUser.id);
            const isBusy = busyGroupId === group.id;
            const initial = (group.title.trim()[0] || 'C').toUpperCase();

            return (
              <Link
                key={group.id}
                href={`/groups/${group.id}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  padding: '13px 14px',
                  borderRadius: 14,
                  textDecoration: 'none',
                  border: '1px solid transparent',
                  transition: 'background 140ms ease, border-color 140ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--bg-hover)';
                  e.currentTarget.style.borderColor = 'var(--border)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.borderColor = 'transparent';
                }}
              >
                {/* Monochrome editorial community tile */}
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: group.isMember ? 'var(--cta-bg)' : 'var(--bg-surface)',
                    color: group.isMember ? 'var(--cta-text)' : 'var(--text-primary)',
                    border: group.isMember ? '1px solid transparent' : '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    fontSize: 18,
                    letterSpacing: '-0.02em',
                    flexShrink: 0,
                  }}
                >
                  {initial}
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h2
                      style={{
                        fontSize: 15.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        margin: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {group.title}
                    </h2>
                    {isCreator && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 999,
                          background: 'var(--accent-muted)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Shield size={11} />
                        Admin
                      </span>
                    )}
                  </div>

                  {group.description && (
                    <p
                      style={{
                        fontSize: 13.5,
                        color: 'var(--text-secondary)',
                        margin: '3px 0 4px',
                        lineHeight: 1.4,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {group.description}
                    </p>
                  )}

                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    <strong style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {group.memberCount}
                    </strong>{' '}
                    {group.memberCount === 1 ? 'member' : 'members'}
                  </div>
                </div>

                {!isCreator && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={(e) => handleToggleMembership(e, group)}
                    className={`btn btn-sm ${group.isMember ? 'btn-secondary' : 'btn-cta'}`}
                    style={{ flexShrink: 0, minWidth: 82 }}
                  >
                    {isBusy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : group.isMember ? (
                      <>
                        <Check size={13} />
                        <span>Joined</span>
                      </>
                    ) : (
                      <span>Join</span>
                    )}
                  </button>
                )}
              </Link>
            );
          })}
        </div>
      )}

      <CreateGroupModal open={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} />
    </div>
  );
}
