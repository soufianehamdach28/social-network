'use client';

import { useState } from 'react';
import { Post, usePostStore } from '@/store/usePostStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { Heart, MessageCircle, Bookmark, Trash2, Users, Lock } from 'lucide-react';
import Link from 'next/link';
import { CommentSection } from './CommentSection';
import { cn, formatRelativeTime } from '@/lib/utils';

interface PostCardProps {
  post: Post;
}

function renderContentWithHashtags(text: string) {
  const parts = text.split(/(#[a-zA-Z0-9_]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('#') && part.length > 1) {
      const tag = part.slice(1);
      return (
        <Link
          key={idx}
          href={`/search?q=${encodeURIComponent(tag)}`}
          style={{ color: 'var(--accent)' }}
        >
          {part}
        </Link>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function PostCard({ post }: PostCardProps) {
  const [showComments, setShowComments] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const toggleLike = usePostStore((state) => state.toggleLike);
  const toggleSave = usePostStore((state) => state.toggleSave);
  const deletePost = usePostStore((state) => state.deletePost);
  const currentUser = useAuthStore((state) => state.user);

  const isOwnPost = Boolean(currentUser?.id && currentUser.id === post.userId);
  const handle = `@${post.userName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`;

  const handleDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await deletePost(post.id);
    } catch (error) {
      console.error('Failed to delete post:', error);
      setIsDeleting(false);
    }
  };

  return (
    <article className="x-post">
      <Link
        href={`/profile/${post.userId}`}
        style={{ flexShrink: 0, textDecoration: 'none', alignSelf: 'flex-start' }}
      >
        <Avatar size="md" name={post.userName} src={post.userAvatar} />
      </Link>

      <div className="x-post-body">
        {/* Inline X Header Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 2,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              minWidth: 0,
              flexWrap: 'wrap',
              fontSize: 15,
            }}
          >
            <Link
              href={`/profile/${post.userId}`}
              style={{
                fontWeight: 700,
                color: 'var(--text-primary)',
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {post.userName}
            </Link>
            <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{handle}</span>
            <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>·</span>
            <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
              {formatRelativeTime(post.createdAt, false)}
            </span>
            {post.privacy === 'friends' && (
              <span
                title="Followers only"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  color: 'var(--text-muted)',
                  fontSize: 12,
                }}
              >
                <Users size={12} />
              </span>
            )}
            {post.privacy === 'private' && (
              <span
                title="Only me"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  color: 'var(--text-muted)',
                  fontSize: 12,
                }}
              >
                <Lock size={12} />
              </span>
            )}
          </div>

          {isOwnPost && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              aria-label="Delete post"
              title="Delete post"
              className="x-action-btn x-action-delete"
              style={{ padding: 0 }}
            >
              <span className="x-action-icon" style={{ width: 30, height: 30 }}>
                <Trash2 size={16} />
              </span>
            </button>
          )}
        </div>

        {/* Post Text */}
        {post.content.trim().length > 0 && (
          <p
            style={{
              fontSize: 15,
              color: 'var(--text-primary)',
              lineHeight: 1.52,
              margin: 0,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {renderContentWithHashtags(post.content)}
          </p>
        )}

        {/* Edge-Rounded Media Frame */}
        {post.imageUrl && (
          <div
            style={{
              marginTop: post.content.trim().length > 0 ? 12 : 6,
              borderRadius: 16,
              overflow: 'hidden',
              border: '1px solid var(--border)',
              background: 'var(--bg-surface)',
              position: 'relative',
            }}
          >
            <img
              src={post.imageUrl}
              alt="Post media"
              style={{ width: '100%', maxHeight: 500, objectFit: 'cover', display: 'block' }}
            />
            {/\.gif(\?|$)/i.test(post.imageUrl) && (
              <span className="composer-gif-badge">GIF</span>
            )}
          </div>
        )}

        {/* X Engagement Action Bar */}
        <div className="x-post-actions">
          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            className="x-action-btn x-action-reply"
            aria-label="Reply"
          >
            <span className="x-action-icon">
              <MessageCircle size={18} />
            </span>
            <span>{post.commentsCount > 0 ? post.commentsCount : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleLike(post.id, post.hasLiked)}
            className={cn('x-action-btn x-action-like', post.hasLiked && 'active')}
            aria-label={post.hasLiked ? 'Unlike post' : 'Like post'}
          >
            <span className="x-action-icon">
              <Heart
                size={18}
                fill={post.hasLiked ? 'currentColor' : 'none'}
                className={post.hasLiked ? 'animate-like-pop' : undefined}
              />
            </span>
            <span>{post.likesCount > 0 ? post.likesCount : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => toggleSave(post.id, post.hasSaved)}
            className={cn('x-action-btn x-action-bookmark', post.hasSaved && 'active')}
            aria-label={post.hasSaved ? 'Remove bookmark' : 'Bookmark post'}
          >
            <span className="x-action-icon">
              <Bookmark size={18} fill={post.hasSaved ? 'currentColor' : 'none'} />
            </span>
          </button>
        </div>

        {/* Inline Replies Drawer */}
        {showComments && <CommentSection postId={post.id} comments={post.comments || []} />}
      </div>
    </article>
  );
}
