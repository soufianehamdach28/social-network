'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Search, Users, Hash, TrendingUp, UserPlus, Sparkles } from 'lucide-react';
import api from '@/lib/axios';
import { SearchUserResult, SearchHashtagResult } from '@/store/useSearchStore';
import { Post } from '@/store/usePostStore';
import { Group, mapApiGroup } from '@/store/useGroupStore';
import { useUserStore } from '@/store/useUserStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { PostCard } from '../posts/PostCard';
import { UserCardSkeleton } from '../skeletons/UserCardSkeleton';
import { PostCardSkeleton } from '../skeletons/PostCardSkeleton';
import { GroupCardSkeleton } from '../skeletons/PageSkeletons';
import { FilterPillBar, EmptyState } from '../ui/PagePrimitives';

interface SearchResultsProps {
  users: SearchUserResult[];
  posts: Post[];
  groups?: Group[];
  hashtags?: SearchHashtagResult[];
  isSearching: boolean;
  query: string;
  onSelectTopic?: (topicQuery: string) => void;
}

interface SuggestedDiscovery {
  hashtags: SearchHashtagResult[];
  users: Array<{
    id: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string;
    bio?: string;
    isFollowing?: boolean;
  }>;
  groups: Group[];
}

const DISCOVERY_FRESH_TTL = 45_000;
let discoveryCache: {
  userId?: string;
  data: SuggestedDiscovery;
  fetchedAt: number;
} | null = null;

export function SearchResults({
  users,
  posts,
  groups = [],
  hashtags = [],
  isSearching,
  query,
  onSelectTopic,
}: SearchResultsProps) {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const initialDiscovery =
    discoveryCache && discoveryCache.userId === currentUserId
      ? discoveryCache.data
      : { hashtags: [], users: [], groups: [] };

  const [activeTab, setActiveTab] = useState<'people' | 'posts' | 'communities'>('people');
  const [discovery, setDiscovery] = useState<SuggestedDiscovery>(initialDiscovery);
  const [isLoadingDiscovery, setIsLoadingDiscovery] = useState(false);

  const { followStatuses, hydrateFollowStatuses, toggleFollow } = useUserStore();

  // Hydrate follow statuses whenever search user results load
  useEffect(() => {
    if (users.length === 0) return;
    hydrateFollowStatuses(
      users
        .filter((u) => u.id !== currentUserId)
        .map((u) => ({
          id: u.id,
          status: u.isFollowing ? 'following' : 'none',
        })),
    );
  }, [users, currentUserId, hydrateFollowStatuses]);

  // Populate live Explore discovery when no query is active (stale-while-revalidate)
  useEffect(() => {
    if (query) return;
    const now = Date.now();
    const hasWarmCache =
      discoveryCache &&
      discoveryCache.userId === currentUserId &&
      now - discoveryCache.fetchedAt < DISCOVERY_FRESH_TTL;

    if (hasWarmCache && discoveryCache) {
      setDiscovery(discoveryCache.data);
      return;
    }

    let cancelled = false;
    if (!discoveryCache || discoveryCache.userId !== currentUserId) {
      setIsLoadingDiscovery(true);
    }

    Promise.all([
      api.get('/search/suggest', { params: { q: '' } }).catch(() => null),
      api.get('/groups').catch(() => null),
    ])
      .then(([suggestRes, groupsRes]) => {
        if (cancelled) return;
        const rawTags = Array.isArray(suggestRes?.data?.hashtags) ? suggestRes.data.hashtags : [];
        const rawUsers = Array.isArray(suggestRes?.data?.users) ? suggestRes.data.users : [];
        const rawGroups = Array.isArray(groupsRes?.data)
          ? groupsRes.data
          : Array.isArray(suggestRes?.data?.groups)
            ? suggestRes.data.groups
            : [];

        const mappedUsers = rawUsers
          .filter((u: any) => u.id !== currentUserId)
          .slice(0, 6)
          .map((u: any) => {
            const [firstName, ...rest] = (u.first_last_name || '').trim().split(' ');
            return {
              id: u.id,
              firstName: firstName || 'User',
              lastName: rest.join(' ') || '',
              avatarUrl: u.avatar_url || undefined,
              bio: u.bio || '',
              isFollowing: Boolean(u.is_following),
            };
          });

        hydrateFollowStatuses(
          mappedUsers.map((u: any) => ({
            id: u.id,
            status: u.isFollowing ? 'following' : 'none',
          })),
        );

        const nextDiscovery: SuggestedDiscovery = {
          hashtags: rawTags.slice(0, 10).map((t: any) => ({
            id: t.id || t.name,
            name: t.name,
            usageCount: t.usage_count ?? 0,
          })),
          users: mappedUsers,
          groups: rawGroups.slice(0, 5).map(mapApiGroup),
        };

        discoveryCache = {
          userId: currentUserId,
          data: nextDiscovery,
          fetchedAt: Date.now(),
        };
        setDiscovery(nextDiscovery);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDiscovery(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, currentUserId, hydrateFollowStatuses]);

  // Smart default tab based on search intent
  useEffect(() => {
    if (!query || isSearching) return;
    if (query.trim().startsWith('#') && posts.length > 0) {
      setActiveTab('posts');
    } else if (users.length === 0 && posts.length > 0) {
      setActiveTab('posts');
    } else if (users.length === 0 && posts.length === 0 && groups.length > 0) {
      setActiveTab('communities');
    } else if (users.length > 0 && !query.trim().startsWith('#')) {
      setActiveTab('people');
    }
  }, [query, isSearching, users.length, posts.length, groups.length]);

  // Rich Explore Landing Discovery View when query is empty
  if (!query) {
    if (isLoadingDiscovery) {
      return (
        <div>
          <UserCardSkeleton />
          <UserCardSkeleton />
          <GroupCardSkeleton count={2} />
        </div>
      );
    }

    const hasAnyDiscovery =
      discovery.hashtags.length > 0 ||
      discovery.users.length > 0 ||
      discovery.groups.length > 0;

    if (!hasAnyDiscovery) {
      return (
        <EmptyState
          icon={<Search size={22} />}
          title="Explore Sayplaza"
          description="Search for people, #hashtags, posts, or communities."
        />
      );
    }

    return (
      <div style={{ padding: '16px 0 36px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Trending Topics */}
        {discovery.hashtags.length > 0 && (
          <section style={{ padding: '0 16px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 13,
                fontWeight: 700,
                color: 'var(--text-primary)',
                marginBottom: 10,
              }}
            >
              <TrendingUp size={15} style={{ color: 'var(--accent)' }} />
              <span>Trending topics</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {discovery.hashtags.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => onSelectTopic?.(`#${tag.name}`)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 13px',
                    borderRadius: 999,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  <Hash size={13} style={{ color: 'var(--accent)' }} />
                  <span>{tag.name}</span>
                  {tag.usageCount > 0 && (
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {tag.usageCount}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Suggested People */}
        {discovery.users.length > 0 && (
          <section>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                padding: '0 18px 8px',
                fontSize: 13,
                fontWeight: 700,
                color: 'var(--text-primary)',
              }}
            >
              <UserPlus size={15} style={{ color: 'var(--accent)' }} />
              <span>People to follow</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '0 8px' }}>
              {discovery.users.map((person) => {
                const fullName = `${person.firstName} ${person.lastName}`.trim();
                const handle = `@${person.firstName.toLowerCase()}${person.lastName.toLowerCase()}`.replace(
                  /\s+/g,
                  '',
                );
                const status = followStatuses[person.id] || 'none';
                return (
                  <div
                    key={person.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      padding: '11px 12px',
                      borderRadius: 14,
                      background: 'transparent',
                    }}
                  >
                    <Link
                      href={`/profile/${person.id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        minWidth: 0,
                        flex: 1,
                        textDecoration: 'none',
                      }}
                    >
                      <Avatar size="md" name={fullName} src={person.avatarUrl} />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 14.5,
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {fullName}
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{handle}</div>
                        {person.bio && (
                          <div
                            style={{
                              fontSize: 12.5,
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

                    <button
                      type="button"
                      onClick={() => toggleFollow(person.id)}
                      className={status === 'none' ? 'btn btn-cta btn-sm' : 'btn btn-secondary btn-sm'}
                      style={{ borderRadius: 999, flexShrink: 0 }}
                    >
                      {status === 'following'
                        ? 'Following'
                        : status === 'pending'
                          ? 'Requested'
                          : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Featured Communities */}
        {discovery.groups.length > 0 && (
          <section>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 18px 8px',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                }}
              >
                <Sparkles size={15} style={{ color: 'var(--accent)' }} />
                <span>Communities</span>
              </span>
              <Link
                href="/groups"
                style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent)', textDecoration: 'none' }}
              >
                See all
              </Link>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '0 10px' }}>
              {discovery.groups.map((group) => (
                <Link
                  key={group.id}
                  href={`/groups/${group.id}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '11px 12px',
                    borderRadius: 14,
                    border: '1px solid var(--border)',
                    background: 'var(--bg-surface)',
                    textDecoration: 'none',
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: 'var(--cta-bg)',
                      color: 'var(--cta-text)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Users size={20} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 14.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {group.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                      {group.isMember ? ' · Joined' : ''}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  if (isSearching) {
    return (
      <div>
        {activeTab === 'posts' ? (
          <>
            <PostCardSkeleton withMedia />
            <PostCardSkeleton withMedia={false} />
          </>
        ) : activeTab === 'communities' ? (
          <GroupCardSkeleton count={4} />
        ) : (
          <>
            <UserCardSkeleton />
            <UserCardSkeleton />
            <UserCardSkeleton />
            <UserCardSkeleton />
          </>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Unified Pill Filter Bar */}
      <div style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
        <FilterPillBar
          ariaLabel="Search categories"
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'people', label: 'People', count: users.length },
            { id: 'posts', label: 'Posts', count: posts.length },
            { id: 'communities', label: 'Communities', count: groups.length },
          ]}
        />
      </div>

      {hashtags.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 16px',
            overflowX: 'auto',
            borderBottom: '1px solid var(--border)',
          }}
        >
          {hashtags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => onSelectTopic?.(`#${tag.name}`)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '5px 12px',
                borderRadius: 9999,
                border: '1px solid var(--border)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontFamily: 'inherit',
              }}
            >
              <Hash size={13} style={{ color: 'var(--accent)' }} />
              <span>{tag.name}</span>
              {tag.usageCount > 0 && (
                <span style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginLeft: 2 }}>
                  {tag.usageCount}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'people' && (
        <div style={{ padding: '6px 8px' }}>
          {users.length === 0 ? (
            <EmptyState
              icon={<Users size={22} />}
              title="No people found"
              description={`No accounts matched "${query}". Try another name or @handle.`}
            />
          ) : (
            users.map((user) => {
              const fullName = `${user.firstName} ${user.lastName}`.trim();
              const handle = `@${user.firstName.toLowerCase()}${user.lastName.toLowerCase()}`.replace(
                /\s+/g,
                '',
              );
              const isSelf = currentUserId === user.id;
              const status = followStatuses[user.id] ?? (user.isFollowing ? 'following' : 'none');
              const relBadge =
                status === 'following'
                  ? 'Following'
                  : user.followsYou
                    ? 'Follows you'
                    : (user.mutualCount || 0) > 0
                      ? `${user.mutualCount} mutual`
                      : null;

              return (
                <div
                  key={user.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 12px',
                    borderRadius: 14,
                  }}
                >
                  <Link
                    href={`/profile/${user.id}`}
                    style={{
                      display: 'flex',
                      gap: 12,
                      alignItems: 'center',
                      textDecoration: 'none',
                      flex: 1,
                      minWidth: 0,
                    }}
                  >
                    <Avatar size="md" name={fullName} src={user.avatarUrl} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {fullName}
                        </span>
                        {relBadge && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              fontSize: 11,
                              fontWeight: 600,
                              color: 'var(--text-secondary)',
                              background: 'var(--bg-surface)',
                              border: '1px solid var(--border)',
                              padding: '1px 7px',
                              borderRadius: 9999,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {relBadge}
                          </span>
                        )}
                      </span>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{handle}</div>
                      {user.bio && (
                        <div
                          style={{
                            fontSize: 13,
                            color: 'var(--text-muted)',
                            marginTop: 2,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {user.bio}
                        </div>
                      )}
                    </div>
                  </Link>

                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => toggleFollow(user.id)}
                      className={status === 'none' ? 'btn btn-cta btn-sm' : 'btn btn-secondary btn-sm'}
                      style={{ borderRadius: 999, flexShrink: 0 }}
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
      )}

      {activeTab === 'posts' && (
        <div>
          {posts.length === 0 ? (
            <EmptyState
              icon={<Search size={22} />}
              title="No posts found"
              description={`No public posts matched "${query}".`}
            />
          ) : (
            posts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}

      {activeTab === 'communities' && (
        <div style={{ padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {groups.length === 0 ? (
            <EmptyState
              icon={<Users size={22} />}
              title="No communities found"
              description={`No communities matched "${query}".`}
            />
          ) : (
            groups.map((group) => (
              <Link
                key={group.id}
                href={`/groups/${group.id}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 14px',
                  borderRadius: 14,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-surface)',
                  textDecoration: 'none',
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 12,
                    background: 'var(--cta-bg)',
                    color: 'var(--cta-text)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Users size={20} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {group.title}
                  </div>
                  {group.description && (
                    <div
                      style={{
                        fontSize: 13.5,
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {group.description}
                    </div>
                  )}
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
