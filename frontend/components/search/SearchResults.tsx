'use client';

import { useState } from 'react';
import { UserProfile } from '@/store/useUserStore';
import { Post } from '@/store/usePostStore';
import { Group } from '@/store/useGroupStore';
import { Avatar } from '../ui/Avatar';
import { PostCard } from '../posts/PostCard';
import { Loader2, Search, Users } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface SearchResultsProps {
  users: UserProfile[];
  posts: Post[];
  groups?: Group[];
  isSearching: boolean;
  query: string;
}

export function SearchResults({
  users,
  posts,
  groups = [],
  isSearching,
  query,
}: SearchResultsProps) {
  const [activeTab, setActiveTab] = useState<'people' | 'posts' | 'communities'>('people');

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
      <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}>
        <Loader2 className="animate-spin" size={28} color="var(--accent)" />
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
                      <span className="user-card-name">{fullName}</span>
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
