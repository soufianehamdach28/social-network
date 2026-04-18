'use client';

import { useState, useEffect } from 'react';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { formatDistanceToNow } from 'date-fns';
import { Comment, usePostStore } from '@/store/usePostStore';
import { useAuthStore } from '@/store/useAuthStore';

interface CommentSectionProps {
  postId: string;
  comments: Comment[];
}

export function CommentSection({ postId, comments }: CommentSectionProps) {
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { addComment, fetchComments } = usePostStore();
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    fetchComments(postId);
  }, [postId, fetchComments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting) return;
    
    setIsSubmitting(true);
    try {
      await addComment(postId, newComment);
      setNewComment('');
    } catch (error) {
      console.error('Failed to comment:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
      {/* Comments List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 16 }}>
        {comments.map((comment) => (
          <div key={comment.id} style={{ display: 'flex', gap: 12 }}>
            <Avatar size="sm" name={comment.userName} src={comment.userAvatar} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ background: 'var(--bg-elevated)', padding: '10px 14px', borderRadius: 'var(--radius-lg)' }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {comment.userName}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                  </span>
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0, wordBreak: 'break-word' }}>
                  {comment.content}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add Comment Input */}
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Avatar size="sm" name={user?.firstName || 'User'} src={user?.avatarUrl} />
        <input
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Write a comment..."
          style={{
            flex: 1,
            height: 40,
            padding: '0 16px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-full)',
            color: 'var(--text-primary)',
            fontSize: 14,
            outline: 'none',
          }}
        />
        <Button 
          type="submit" 
          variant="primary" 
          size="sm" 
          disabled={!newComment.trim()}
          style={{ borderRadius: 'var(--radius-full)' }}
        >
          Post
        </Button>
      </form>
    </div>
  );
}
