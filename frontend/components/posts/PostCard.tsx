'use client';

import { useState, useEffect, useRef } from 'react';
import { Post, usePostStore } from '@/store/usePostStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { Heart, MessageCircle, Bookmark, Trash2, Users, Lock, Share2, Repeat2, Eye } from 'lucide-react';
import Link from 'next/link';
import { CommentSection } from './CommentSection';
import { SharePostModal } from './SharePostModal';
import { RepostModal } from './RepostModal';
import { cn, formatRelativeTime } from '@/lib/utils';

interface PostCardProps {
  post: Post;
  defaultShowComments?: boolean;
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

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export function PostCard({ post, defaultShowComments = false }: PostCardProps) {
  const [showComments, setShowComments] = useState(defaultShowComments);
  const [shareOpen, setShareOpen] = useState(false);
  const [repostOpen, setRepostOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const toggleLike = usePostStore((state) => state.toggleLike);
  const toggleSave = usePostStore((state) => state.toggleSave);
  const deletePost = usePostStore((state) => state.deletePost);
  const recordPostView = usePostStore((state) => state.recordPostView);
  const currentUser = useAuthStore((state) => state.user);

  // Record 1 unique view per user once the post stays >=50% in viewport for 500ms
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !currentUser?.id || !post.id) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          if (!timer) {
            timer = setTimeout(() => {
              recordPostView(post.id);
              observer.disconnect();
            }, 500);
          }
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: 0.5 },
    );

    observer.observe(el);
    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [post.id, currentUser?.id, recordPostView]);

  const isOwnPost = Boolean(currentUser?.id && currentUser.id === post.userId);
  const handle = `@${post.userName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`;
  const isRepost = Boolean(post.repostOf || post.repostOfId);
  const originalHandle = post.repostOf
    ? `@${post.repostOf.userName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`
    : '';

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
    <article ref={cardRef} className="x-post">
      <Link
        href={`/profile/${post.userId}`}
        style={{ flexShrink: 0, textDecoration: 'none', alignSelf: 'flex-start' }}
      >
        <Avatar size="md" name={post.userName} src={post.userAvatar} />
      </Link>

      <div className="x-post-body">
        {/* Repost Attribution Strip */}
        {isRepost && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 600,
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            <Repeat2 size={14} style={{ color: 'var(--success)' }} />
            <span>
              {post.content.trim().length > 0
                ? `${post.userName} reposted`
                : `Reposted by ${post.userName}`}
            </span>
          </div>
        )}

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
            <Link
              href={`/post/${post.id}`}
              style={{ color: 'var(--text-secondary)', fontSize: 14, textDecoration: 'none' }}
              title="Open post"
            >
              {formatRelativeTime(post.createdAt, false)}
            </Link>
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

        {/* Embedded Original Post Card for Reposts & Quote-Reposts */}
        {isRepost && (
          <div style={{ marginTop: post.content.trim().length > 0 ? 10 : 6 }}>
            {post.repostOf ? (
              <Link
                href={`/post/${post.repostOf.id}`}
                style={{
                  display: 'block',
                  borderRadius: 16,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-surface)',
                  padding: '12px 14px',
                  textDecoration: 'none',
                  color: 'inherit',
                  transition: 'border-color 150ms ease',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginBottom: 6,
                  }}
                >
                  <Avatar
                    size="xs"
                    name={post.repostOf.userName}
                    src={post.repostOf.userAvatar}
                  />
                  <span
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {post.repostOf.userName}
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    {originalHandle}
                  </span>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    · {formatRelativeTime(post.repostOf.createdAt, false)}
                  </span>
                </div>

                {post.repostOf.content.trim().length > 0 && (
                  <p
                    style={{
                      margin: 0,
                      fontSize: 14.5,
                      lineHeight: 1.5,
                      color: 'var(--text-primary)',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {post.repostOf.content}
                  </p>
                )}

                {post.repostOf.imageUrl && (
                  <div
                    style={{
                      marginTop: post.repostOf.content.trim().length > 0 ? 10 : 4,
                      borderRadius: 12,
                      overflow: 'hidden',
                      border: '1px solid var(--border)',
                      background: 'var(--bg-elevated)',
                      position: 'relative',
                    }}
                  >
                    <img
                      src={post.repostOf.imageUrl}
                      alt={`Media by ${post.repostOf.userName}`}
                      style={{
                        width: '100%',
                        maxHeight: 380,
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                    {/\.gif(\?|$)/i.test(post.repostOf.imageUrl) && (
                      <span className="composer-gif-badge">GIF</span>
                    )}
                  </div>
                )}
              </Link>
            ) : (
              <div
                style={{
                  borderRadius: 14,
                  border: '1px dashed var(--border-strong)',
                  background: 'var(--bg-surface)',
                  padding: '12px 14px',
                  fontSize: 13.5,
                  color: 'var(--text-muted)',
                }}
              >
                Original post is no longer available.
              </div>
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
            onClick={() => setRepostOpen(true)}
            className={cn('x-action-btn x-action-repost', post.hasReposted && 'active')}
            aria-label="Repost"
            title="Repost or quote with caption"
          >
            <span className="x-action-icon">
              <Repeat2 size={18} />
            </span>
            <span>{post.repostsCount > 0 ? post.repostsCount : ''}</span>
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

          <span
            className="x-action-btn"
            style={{ cursor: 'default' }}
            title={`${post.viewsCount || 0} unique ${(post.viewsCount || 0) === 1 ? 'view' : 'views'}`}
            aria-label={`${post.viewsCount || 0} unique views`}
          >
            <span className="x-action-icon">
              <Eye size={17} />
            </span>
            <span>{post.viewsCount > 0 ? formatCompactCount(post.viewsCount) : ''}</span>
          </span>

          <button
            type="button"
            onClick={() => toggleSave(post.id, post.hasSaved)}
            className={cn('x-action-btn x-action-bookmark', post.hasSaved && 'active')}
            aria-label={post.hasSaved ? 'Remove bookmark' : 'Bookmark post'}
          >
            <span className="x-action-icon">
              <Bookmark size={18} fill={post.hasSaved ? 'currentColor' : 'none'} />
            </span>
            <span>{post.savesCount > 0 ? formatCompactCount(post.savesCount) : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="x-action-btn x-action-share"
            aria-label="Share post"
            title="Share post"
          >
            <span className="x-action-icon">
              <Share2 size={17} />
            </span>
          </button>
        </div>

        {/* Inline Replies Drawer */}
        {showComments && <CommentSection postId={post.id} comments={post.comments || []} />}
      </div>

      <SharePostModal post={post} open={shareOpen} onClose={() => setShareOpen(false)} />
      <RepostModal post={post} open={repostOpen} onClose={() => setRepostOpen(false)} />
    </article>
  );
}
