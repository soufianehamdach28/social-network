'use client';

import { useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { usePostStore } from '@/store/usePostStore';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Image as ImageIcon, Video, Smile } from 'lucide-react';

export function CreatePost() {
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const user = useAuthStore((state) => state.user);
  const addPost = usePostStore((state) => state.addPost);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await addPost(content);
      setContent('');
    } catch (error) {
      console.error('Failed to post:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ 
      background: 'var(--bg-surface)', 
      border: '1px solid var(--border)', 
      borderRadius: 'var(--radius-lg)', 
      padding: '20px',
      marginBottom: '24px',
      boxShadow: 'var(--shadow-sm)'
    }}>
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', gap: 16 }}>
          <Avatar size="md" name={user?.firstName || 'User'} src={user?.avatarUrl} />
          
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What's on your mind?"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              color: 'var(--text-primary)',
              fontSize: '16px',
              fontFamily: 'inherit',
              resize: 'none',
              outline: 'none',
              minHeight: '60px',
              paddingTop: '8px'
            }}
          />
        </div>

        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          borderTop: '1px solid var(--border)',
          marginTop: '16px',
          paddingTop: '16px'
        }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-ghost btn-icon" style={{ padding: '8px', color: 'var(--text-muted)' }}>
              <ImageIcon size={20} />
            </button>
            <button type="button" className="btn btn-ghost btn-icon" style={{ padding: '8px', color: 'var(--text-muted)' }}>
              <Video size={20} />
            </button>
            <button type="button" className="btn btn-ghost btn-icon" style={{ padding: '8px', color: 'var(--text-muted)' }}>
              <Smile size={20} />
            </button>
          </div>
          
          <Button 
            type="submit" 
            variant="primary" 
            disabled={!content.trim() || isSubmitting}
            style={{ borderRadius: 'var(--radius-full)' }}
          >
            {isSubmitting ? 'Posting...' : 'Post'}
          </Button>
        </div>
      </form>
    </div>
  );
}
