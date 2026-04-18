'use client';

import { useState } from 'react';
import { UserProfile } from '@/store/useUserStore';
import { Post } from '@/store/usePostStore';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { PostCard } from '../posts/PostCard';
import Link from 'next/link';

interface SearchResultsProps {
  users: UserProfile[];
  posts: Post[];
  isSearching: boolean;
  query: string;
}

export function SearchResults({ users, posts, isSearching, query }: SearchResultsProps) {
  const [activeTab, setActiveTab] = useState<'users' | 'posts'>('users');

  if (!query) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <p style={{ fontSize: 18, marginBottom: 8, color: 'var(--text-primary)' }}>Find people and posts</p>
        <p>Type above to start searching</p>
      </div>
    );
  }

  if (isSearching) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <div className="spinner" style={{ margin: '0 auto 16px', width: 32, height: 32, border: '3px solid var(--border)', borderTopColor: 'var(--primary)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p>Searching for "{query}"...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', marginBottom: 24 }}>
        <button
          onClick={() => setActiveTab('users')}
          style={{
            flex: 1,
            padding: '12px 0',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'users' ? '2px solid var(--primary)' : '2px solid transparent',
            color: activeTab === 'users' ? 'var(--primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'users' ? 600 : 400,
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Users ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('posts')}
          style={{
            flex: 1,
            padding: '12px 0',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'posts' ? '2px solid var(--primary)' : '2px solid transparent',
            color: activeTab === 'posts' ? 'var(--primary)' : 'var(--text-secondary)',
            fontWeight: activeTab === 'posts' ? 600 : 400,
            cursor: 'pointer',
            transition: 'all 0.2s'
          }}
        >
          Posts ({posts.length})
        </button>
      </div>

      {/* Content */}
      <div>
        {activeTab === 'users' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {users.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                No users found matching "{query}".
              </div>
            ) : (
              users.map(user => (
                <div key={user.id} style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between',
                  background: 'var(--bg-surface)',
                  padding: 16,
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid var(--border)'
                }}>
                  <Link href={`/profile/${user.id}`} style={{ display: 'flex', gap: 12, alignItems: 'center', textDecoration: 'none', flex: 1 }}>
                    <Avatar size="md" name={`${user.firstName} ${user.lastName}`} src={user.avatarUrl} />
                    <div>
                      <h3 style={{ margin: 0, fontSize: 16, color: 'var(--text-primary)' }}>{user.firstName} {user.lastName}</h3>
                      <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
                        @{user.firstName?.toLowerCase() || ''}{user.lastName?.toLowerCase() || ''}
                      </p>
                    </div>
                  </Link>
                  <Link href={`/profile/${user.id}`} style={{ textDecoration: 'none' }}>
                    <Button variant="secondary" size="sm">View Profile</Button>
                  </Link>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'posts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {posts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                No posts found matching "{query}".
              </div>
            ) : (
              posts.map(post => (
                <PostCard key={post.id} post={post} />
              ))
            )}
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
