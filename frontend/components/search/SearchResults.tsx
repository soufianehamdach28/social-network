'use client';

import { useState, useEffect } from 'react';
import { SearchUserResult, SearchHashtagResult } from '@/store/useSearchStore';
import { Post } from '@/store/usePostStore';
import { Group } from '@/store/useGroupStore';
import { Avatar } from '../ui/Avatar';
import { PostCard } from '../posts/PostCard';
import { UserCardSkeleton } from '../skeletons/UserCardSkeleton';
import { PostCardSkeleton } from '../skeletons/PostCardSkeleton';
import { GroupCardSkeleton } from '../skeletons/PageSkeletons';
import { Search, Users, Hash } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface SearchResultsProps {
  users: SearchUserResult[];
  posts: Post[];
  groups?: Group[];
  hashtags?: SearchHashtagResult[];
  isSearching: boolean;
  query: string;
  onSelectTopic?: (topicQuery: string) => void;
}

export function SearchResults({
  users,
  posts,
  groups = [],
  hashtags = [],
  isSearching,
  query,
  onSelectTopic,
}: SearchResultsProps) {
  const [activeTab, setActiveTab] = useState<'people' | 'posts' | 'communities'>('people');

  // Smart default tab: if user explicitly searched a #hashtag or People has 0 matches, focus Posts/Communities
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

  if (!query) {
    return (
      <div style={{ textAlign: 'center', padding: '72px 24px', color: 'var(--text-secondary)' }}>
        <Search size={36} style={{ margin: '0 auto 12px', opacity: 0.55 }} />
        <p style={{ fontSize: 20, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
          Explore Sayplaza
        </p>
        <p style={{ fontSize: 14, margin: 0 }}>
          Search for people, #hashtags, posts, or communities.
        </p>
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
      <div className="x-tabs" role="tablist" aria-label="Search categories">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'people'}
          onClick={() => setActiveTab('people')}
          className={cn('x-tab', activeTab === 'people' && 'x-tab-active')}
        >
          People ({users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'posts'}
          onClick={() => setActiveTab('posts')}
          className={cn('x-tab', activeTab === 'posts' && 'x-tab-active')}
        >
          Posts ({posts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'communities'}
          onClick={() => setActiveTab('communities')}
          className={cn('x-tab', activeTab === 'communities' && 'x-tab-active')}
        >
          Communities ({groups.length})
        </button>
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
        <div>
          {users.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-secondary)' }}>
              No people found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            users.map((user) => {
              const fullName = `${user.firstName} ${user.lastName}`.trim();
              const handle = `@${user.firstName.toLowerCase()}${user.lastName.toLowerCase()}`.replace(
                /\s+/g,
                '',
              );
              const relBadge = user.isFollowing
                ? 'Following'
                : user.followsYou
                  ? 'Follows you'
                  : (user.mutualCount || 0) > 0
                    ? `${user.mutualCount} mutual`
                    : null;

              return (
                <div key={user.id} className="user-card">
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
                    <div className="user-card-info">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span className="user-card-name">{fullName}</span>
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
                      <span className="user-card-bio">{handle}</span>
                      {user.bio && (
                        <span
                          style={{
                            fontSize: 14,
                            color: 'var(--text-primary)',
                            marginTop: 4,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {user.bio}
                        </span>
                      )}
                    </div>
                  </Link>
                  <Link href={`/profile/${user.id}`} className="btn btn-cta btn-sm">
                    View
                  </Link>
                </div>
              );
            })
          )}
        </div>
      )}

      {activeTab === 'posts' && (
        <div>
          {posts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-secondary)' }}>
              No posts found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            posts.map((post) => <PostCard key={post.id} post={post} />)
          )}
        </div>
      )}

      {activeTab === 'communities' && (
        <div>
          {groups.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-secondary)' }}>
              No communities found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            groups.map((group) => (
              <Link
                key={group.id}
                href={`/groups/${group.id}`}
                className="x-post"
                style={{ textDecoration: 'none', alignItems: 'center' }}
              >
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: 'var(--brand-gradient)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    color: '#fff',
                  }}
                >
                  <Users size={22} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {group.title}
                  </div>
                  {group.description && (
                    <div
                      style={{
                        fontSize: 14,
                        color: 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {group.description}
                    </div>
                  )}
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {group.memberCount} members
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
