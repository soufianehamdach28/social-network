'use client';

import { useState } from 'react';
import { useGroupStore } from '@/store/useGroupStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import api from '@/lib/axios';

interface GroupFeedInputProps {
  groupId: string;
}

export function GroupFeedInput({ groupId }: GroupFeedInputProps) {
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const user = useAuthStore((state) => state.user);
  const { fetchGroupPosts } = useGroupStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isLoading) return;

    setIsLoading(true);
    try {
      await api.post(`/groups/${groupId}/posts`, { content: content.trim() });
      setContent('');
      await fetchGroupPosts(groupId);
    } catch (error) {
      console.error('Failed to post in group:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 12 }}>
        <Avatar
          size="md"
          name={`${user.firstName} ${user.lastName}`}
          src={user.avatarUrl}
        />
        <div style={{ flex: 1 }}>
          <textarea
            placeholder="Share something with this community..."
            aria-label="Share something with this community"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={2}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-primary)',
              fontSize: 18,
              fontFamily: 'inherit',
              resize: 'none',
              outline: 'none',
              paddingTop: 6,
            }}
          />
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              paddingTop: 10,
              borderTop: '1px solid var(--border)',
            }}
          >
            <button
              type="submit"
              disabled={isLoading || !content.trim()}
              className={`btn btn-cta btn-sm ${isLoading || !content.trim() ? 'btn-disabled' : ''}`}
            >
              {isLoading ? 'Posting...' : 'Post'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
