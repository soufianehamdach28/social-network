'use client';

import { useState } from 'react';
import { useGroupStore } from '@/store/useGroupStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { useToast } from '../ui/Toast';
import api from '@/lib/axios';

interface GroupFeedInputProps {
  groupId: string;
}

const POST_MAX = 2000;

export function GroupFeedInput({ groupId }: GroupFeedInputProps) {
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const user = useAuthStore((state) => state.user);
  const { fetchGroupPosts } = useGroupStore();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isLoading) return;

    setIsLoading(true);
    try {
      await api.post(`/groups/${groupId}/posts`, { content: content.trim() });
      setContent('');
      await fetchGroupPosts(groupId, { force: true });
      toast('Posted to community', 'success');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not publish community post.';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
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
            placeholder="Share an update or start a discussion..."
            aria-label="Share an update with this community"
            value={content}
            maxLength={POST_MAX}
            onChange={(e) => setContent(e.target.value)}
            rows={2}
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-primary)',
              fontSize: 16,
              lineHeight: 1.48,
              fontFamily: 'inherit',
              resize: 'none',
              outline: 'none',
              paddingTop: 6,
            }}
          />
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: 10,
              borderTop: '1px solid var(--border)',
            }}
          >
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {content.length > 0 ? `${content.length}/${POST_MAX}` : 'Visible to members'}
            </span>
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
