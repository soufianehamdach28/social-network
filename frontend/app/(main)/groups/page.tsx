'use client';

import { useEffect, useState } from 'react';
import { useGroupStore } from '@/store/useGroupStore';
import { Button } from '@/components/ui/Button';
import { Users, Plus, LayoutGrid, Search } from 'lucide-react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { CreateGroupModal } from '@/components/groups/CreateGroupModal';

export default function GroupsPage() {
  const { groups, fetchGroups, isLoading } = useGroupStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const filteredGroups = groups.filter(group => 
    group.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    group.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '24px 16px' }}>
      <header style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        marginBottom: 32 
      }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 4px 0' }}>
            Groups
          </h1>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Find and join communities you're interested in.
          </p>
        </div>
        <Button variant="primary" onClick={() => setIsCreateModalOpen(true)}>
          <Plus size={20} style={{ marginRight: 8 }} />
          Create Group
        </Button>
      </header>

      {/* Search & Filter Bar */}
      <div style={{ 
        display: 'flex', 
        gap: 12, 
        marginBottom: 24,
        background: 'var(--bg-surface)',
        padding: '12px',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)'
      }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search 
            size={18} 
            style={{ 
              position: 'absolute', 
              left: 12, 
              top: '50%', 
              transform: 'translateY(-50%)', 
              color: 'var(--text-muted)' 
            }} 
          />
          <input 
            type="text" 
            placeholder="Search groups..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              padding: '10px 12px 10px 40px',
              color: 'var(--text-primary)',
              fontSize: 14,
              outline: 'none'
            }}
          />
        </div>
      </div>

      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}>
          <Loader2 className="animate-spin" size={40} color="var(--primary)" />
        </div>
      ) : filteredGroups.length === 0 ? (
        <div style={{ 
          textAlign: 'center', 
          padding: '64px 20px', 
          background: 'var(--bg-surface)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border)'
        }}>
          <div style={{ 
            width: 64, 
            height: 64, 
            borderRadius: '50%', 
            background: 'var(--bg-elevated)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            margin: '0 auto 16px'
          }}>
            <LayoutGrid size={32} color="var(--text-muted)" />
          </div>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 8px 0' }}>
            No groups found
          </h3>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            Try adjusting your search or create a new group.
          </p>
        </div>
      ) : (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', 
          gap: 20 
        }}>
          {filteredGroups.map(group => (
            <Link 
              key={group.id} 
              href={`/groups/${group.id}`}
              style={{ textDecoration: 'none' }}
            >
              <div className="group-card" style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                transition: 'transform 0.2s, box-shadow 0.2s',
                cursor: 'pointer'
              }}>
                <div style={{ height: 100, background: 'linear-gradient(45deg, var(--primary), var(--accent))' }} />
                <div style={{ padding: 16 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 4px 0' }}>
                    {group.title}
                  </h3>
                  <p style={{ 
                    fontSize: 14, 
                    color: 'var(--text-secondary)', 
                    margin: '0 0 16px 0',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    height: 42
                  }}>
                    {group.description}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: 'var(--text-muted)' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Users size={16} />
                      {group.memberCount || 0} members
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      <CreateGroupModal 
        open={isCreateModalOpen} 
        onClose={() => setIsCreateModalOpen(false)} 
      />
    </div>
  );
}
