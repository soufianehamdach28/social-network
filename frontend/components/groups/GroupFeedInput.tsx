'use client';

import { useState } from 'react';
import { useGroupStore } from '@/store/useGroupStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import api from '@/lib/axios';

interface GroupFeedInputProps {
  groupId: string;
}

export function GroupFeedInput({ groupId }: GroupFeedInputProps) {
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const user = useAuthStore(state => state.user);
  const { fetchGroupPosts } = useGroupStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setIsLoading(true);
    try {
      await api.post(`/groups/${groupId}/posts`, { content });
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
    <div style={{ 
      background: 'var(--bg-surface)', 
      border: '1px solid var(--border)', 
      borderRadius: 'var(--radius-lg)', 
      padding: '20px',
      marginBottom: '24px'
    }}>
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', gap: '12px' }}>
          <Avatar size="md" name={user.firstName} src={user.avatarUrl} />
          <div style={{ flex: 1 }}>
            <textarea
              placeholder="What's on your mind for this group?"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              style={{
                width: '100%',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: '12px',
                color: 'var(--text-primary)',
                fontSize: '15px',
                minHeight: '100px',
                resize: 'none',
                outline: 'none',
                marginBottom: '12px'
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" disabled={isLoading || !content.trim()}>
                {isLoading ? 'Posting...' : 'Post to Group'}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
