'use client';

import { useState, useEffect } from 'react';
import { Avatar } from '../ui/Avatar';
import { Comment, usePostStore } from '@/store/usePostStore';
import { useAuthStore } from '@/store/useAuthStore';
import { formatRelativeTime } from '@/lib/utils';
import Link from 'next/link';

interface CommentSectionProps {
  postId: string;
  comments: Comment[];
}

export function CommentSection({ postId, comments = [] }: CommentSectionProps) {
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
      await addComment(postId, newComment.trim());
      setNewComment('');
    } catch (error) {
      console.error('Failed to comment:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
      {/* Reply Composer */}
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          gap: 10,
          alignItems: 'center',
          marginBottom: comments.length > 0 ? 14 : 0,
        }}
      >
        <Avatar
          size="sm"
          name={user ? `${user.firstName} ${user.lastName}` : 'User'}
          src={user?.avatarUrl}
        />
        <input
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="Post your reply"
          aria-label="Post your reply"
          style={{
            flex: 1,
            height: 36,
            padding: '0 14px',
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-full)',
            color: 'var(--text-primary)',
            fontSize: 14,
            outline: 'none',
          }}
        />
        <button
          type="submit"
          disabled={!newComment.trim() || isSubmitting}
          className={`btn btn-primary btn-sm ${
            !newComment.trim() || isSubmitting ? 'btn-disabled' : ''
          }`}
        >
          {isSubmitting ? '...' : 'Reply'}
        </button>
      </form>

      {/* Replies List */}
      {comments.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {comments.map((comment) => (
            <div
              key={comment.id}
              style={{
                display: 'flex',
                gap: 10,
                paddingLeft: 10,
                borderLeft: '2px solid var(--border)',
              }}
            >
              <Link href={`/profile/${comment.userId}`} style={{ flexShrink: 0 }}>
                <Avatar size="sm" name={comment.userName} src={comment.userAvatar} />
              </Link>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                  <Link
                    href={`/profile/${comment.userId}`}
                    style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}
                  >
                    {comment.userName}
                  </Link>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    · {formatRelativeTime(comment.createdAt, false)}
                  </span>
                </div>
                <p
                  style={{
                    fontSize: 14,
                    color: 'var(--text-primary)',
                    margin: 0,
                    lineHeight: 1.4,
                    wordBreak: 'break-word',
                  }}
                >
                  {comment.content}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
