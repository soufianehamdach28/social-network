'use client';

import { useEffect, useState } from 'react';
import { useGroupStore } from '@/store/useGroupStore';
import { Users, Plus, Search, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { CreateGroupModal } from '@/components/groups/CreateGroupModal';

export default function GroupsPage() {
  const { groups, fetchGroups, isLoading } = useGroupStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const normalizedQuery = searchQuery.toLowerCase();
  const filteredGroups = groups.filter(
    (group) =>
      (group.title ?? '').toLowerCase().includes(normalizedQuery) ||
      (group.description ?? '').toLowerCase().includes(normalizedQuery),
  );

  return (
    <div>
      {/* Sticky X Communities Header */}
      <header className="x-sticky-header">
        <div className="x-header-bar">
          <h1 className="x-header-title">Communities</h1>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="btn btn-cta btn-sm"
          >
            <Plus size={16} />
            <span>Create</span>
          </button>
        </div>

        <div style={{ padding: '0 16px 12px' }}>
          <div className="searchbar">
            <Search size={17} className="searchbar-icon" />
            <input
              type="search"
              placeholder="Search communities"
              aria-label="Search communities"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="searchbar-input"
            />
          </div>
        </div>
      </header>

      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}>
          <Loader2 className="animate-spin" size={28} color="var(--accent)" />
        </div>
      ) : filteredGroups.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '64px 24px', color: 'var(--text-secondary)' }}>
          <Users size={36} style={{ margin: '0 auto 12px', opacity: 0.55 }} />
          <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
            No communities found
          </p>
          <p style={{ fontSize: 14, margin: 0 }}>
            Try another keyword or create a new community.
          </p>
        </div>
      ) : (
        <div>
          {filteredGroups.map((group) => (
            <Link
              key={group.id}
              href={`/groups/${group.id}`}
              className="x-post"
              style={{ textDecoration: 'none', alignItems: 'center' }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 14,
                  background: 'var(--brand-gradient)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  flexShrink: 0,
                }}
              >
                <Users size={24} />
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h2
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      margin: 0,
                    }}
                  >
                    {group.title}
                  </h2>
                  {group.isMember && (
                    <span className="badge badge-primary badge-sm">Joined</span>
                  )}
                </div>

                {group.description && (
                  <p
                    style={{
                      fontSize: 14,
                      color: 'var(--text-secondary)',
                      margin: '3px 0 4px',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {group.description}
                  </p>
                )}

                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  <strong style={{ color: 'var(--text-primary)' }}>{group.memberCount}</strong>{' '}
                  {group.memberCount === 1 ? 'Member' : 'Members'}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <CreateGroupModal open={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} />
    </div>
  );
}
