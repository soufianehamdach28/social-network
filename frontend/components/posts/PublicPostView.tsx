'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  MessageCircle,
  Repeat2,
  Heart,
  Bookmark,
  Share,
  Lock,
  AlertCircle,
  Check,
  Sparkles,
  X,
} from 'lucide-react';
import { BrandMark } from '../ui/BrandMark';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { formatRelativeTime } from '@/lib/utils';

export interface PublicPostComment {
  id: string;
  content: string;
  created_at: string;
  author: {
    id: string;
    first_last_name: string;
    avatar_url?: string | null;
  } | null;
}

export interface PublicPostData {
  id: string;
  user_id: string;
  content: string;
  image_url?: string | null;
  privacy?: string;
  created_at: string;
  repost_of_id?: string | null;
  repost_of?: {
    id: string;
    user_id: string;
    content: string;
    image_url?: string | null;
    created_at: string;
    users?: {
      id: string;
      first_last_name: string;
      avatar_url?: string | null;
    } | null;
  } | null;
  author: {
    id: string;
    first_last_name: string;
    avatar_url?: string | null;
    bio?: string | null;
  };
  counts: {
    likes: number;
    comments: number;
    reposts: number;
    saves: number;
    views: number;
  };
  comments_preview: PublicPostComment[];
  has_more_comments: boolean;
}

interface PublicPostViewProps {
  post: PublicPostData | null;
  postId: string;
  errorStatus?: 'forbidden' | 'not_found' | null;
}

function makeHandle(name?: string | null): string {
  const clean = (name || 'user').toLowerCase().replace(/[^a-z0-9]/g, '');
  return `@${clean || 'user'}`;
}

function formatCompactCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return n.toLocaleString();
}

function renderFormattedText(text: string) {
  const parts = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('#') || part.startsWith('@')) {
      return (
        <span key={idx} style={{ color: 'var(--accent)', fontWeight: 500 }}>
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function PublicPostView({ post, postId, errorStatus }: PublicPostViewProps) {
  const { toast } = useToast();
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const nextParam = encodeURIComponent(`/post/${postId}`);
  const loginHref = `/login?next=${nextParam}`;
  const registerHref = `/register?next=${nextParam}`;

  const handleCopyShare = async () => {
    try {
      const shareUrl = typeof window !== 'undefined' ? window.location.href : `/post/${postId}`;
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: post ? `${post.author.first_last_name} on Sayplaza` : 'Sayplaza',
          text: post?.content?.slice(0, 120) || 'Check out this post on Sayplaza',
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast('Post link copied', 'success');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // User dismissed native share sheet or clipboard unavailable
    }
  };

  const authorName = post?.author?.first_last_name || 'Sayplaza user';
  const authorHandle = makeHandle(authorName);

  const formattedDate = post
    ? new Date(post.created_at).toLocaleString(undefined, {
        hour: 'numeric',
        minute: '2-digit',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return (
    <div className="public-post-shell">
      <div className="public-post-grid">
        {/* LEFT COLUMN: Brand Mark */}
        <aside className="public-post-left">
          <div style={{ position: 'sticky', top: 14 }}>
            <Link
              href={loginHref}
              aria-label="Sayplaza"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 44,
                height: 44,
                borderRadius: 12,
                textDecoration: 'none',
              }}
            >
              <BrandMark size={34} />
            </Link>
          </div>
        </aside>

        {/* CENTER COLUMN: Sticky Header + Post + Replies Preview + Teaser CTA */}
        <main className="public-post-center">
          <header className="x-sticky-header" style={{ borderBottom: '1px solid var(--border)' }}>
            <div className="x-header-bar" style={{ justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <Link
                  href={loginHref}
                  className="modal-close"
                  aria-label="Go to Sayplaza"
                  style={{ textDecoration: 'none' }}
                >
                  <ArrowLeft size={20} />
                </Link>
                <h1 className="x-header-title">Post</h1>
              </div>

              <div className="public-post-mobile-auth" style={{ alignItems: 'center', gap: 8 }}>
                <Link href={loginHref} className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                  Sign in
                </Link>
                <Link href={registerHref} className="btn btn-cta btn-sm" style={{ textDecoration: 'none' }}>
                  Join
                </Link>
              </div>
            </div>
          </header>

          {/* PROTECTED / PRIVATE OR MISSING POST */}
          {!post ? (
            <div
              style={{
                padding: '72px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  color: errorStatus === 'forbidden' ? 'var(--accent)' : 'var(--text-muted)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {errorStatus === 'forbidden' ? <Lock size={24} /> : <AlertCircle size={24} />}
              </span>
              <h2
                style={{
                  margin: 0,
                  fontSize: 20,
                  fontWeight: 800,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                }}
              >
                {errorStatus === 'forbidden' ? 'This post is private' : 'Post unavailable'}
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: 14,
                  color: 'var(--text-secondary)',
                  maxWidth: 340,
                  lineHeight: 1.5,
                }}
              >
                {errorStatus === 'forbidden'
                  ? 'Sign in to Sayplaza to see posts shared with followers or private accounts.'
                  : 'This post may have been deleted or the link is no longer valid.'}
              </p>
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <Link href={loginHref} className="btn btn-cta btn-md" style={{ textDecoration: 'none' }}>
                  Sign in
                </Link>
                <Link href={registerHref} className="btn btn-secondary btn-md" style={{ textDecoration: 'none' }}>
                  Create account
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* MAIN PUBLIC POST */}
              <article style={{ padding: '16px 16px 12px', borderBottom: '1px solid var(--border)' }}>
                {/* Author Row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <Avatar
                    size="md"
                    name={authorName}
                    src={post.author.avatar_url || undefined}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontSize: 15.5,
                        fontWeight: 800,
                        color: 'var(--text-primary)',
                        lineHeight: 1.25,
                      }}
                    >
                      {authorName}
                    </div>
                    <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                      {authorHandle}
                    </div>
                  </div>
                </div>

                {/* Post Content */}
                {post.content && (
                  <p
                    style={{
                      margin: '0 0 14px',
                      fontSize: 16.5,
                      lineHeight: 1.55,
                      color: 'var(--text-primary)',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {renderFormattedText(post.content)}
                  </p>
                )}

                {/* Post Image */}
                {post.image_url && (
                  <button
                    type="button"
                    onClick={() => setLightboxImage(post.image_url!)}
                    aria-label="View full image"
                    style={{
                      display: 'block',
                      width: '100%',
                      padding: 0,
                      marginBottom: 14,
                      borderRadius: 16,
                      overflow: 'hidden',
                      border: '1px solid var(--border)',
                      background: 'var(--bg-surface)',
                      cursor: 'zoom-in',
                    }}
                  >
                    <img
                      src={post.image_url}
                      alt={`Attachment by ${authorName}`}
                      style={{
                        width: '100%',
                        maxHeight: 520,
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                  </button>
                )}

                {/* Embedded Public Quote Repost */}
                {post.repost_of && (
                  <Link
                    href={`/post/${post.repost_of.id}`}
                    style={{
                      display: 'block',
                      marginBottom: 14,
                      padding: 13,
                      borderRadius: 14,
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-surface)',
                      textDecoration: 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Avatar
                        size="xs"
                        name={post.repost_of.users?.first_last_name || 'User'}
                        src={post.repost_of.users?.avatar_url || undefined}
                      />
                      <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {post.repost_of.users?.first_last_name || 'Sayplaza user'}
                      </span>
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        · {formatRelativeTime(post.repost_of.created_at, false)}
                      </span>
                    </div>
                    {post.repost_of.content && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: 14,
                          lineHeight: 1.45,
                          color: 'var(--text-primary)',
                          whiteSpace: 'pre-wrap',
                        }}
                      >
                        {post.repost_of.content}
                      </p>
                    )}
                    {post.repost_of.image_url && (
                      <img
                        src={post.repost_of.image_url}
                        alt="Quoted post attachment"
                        style={{
                          marginTop: 8,
                          width: '100%',
                          maxHeight: 260,
                          objectFit: 'cover',
                          borderRadius: 10,
                          display: 'block',
                        }}
                      />
                    )}
                  </Link>
                )}

                {/* Timestamp & Views Line */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 6,
                    fontSize: 13.5,
                    color: 'var(--text-secondary)',
                    paddingBottom: 12,
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <span>{formattedDate}</span>
                  {post.counts.views > 0 && (
                    <>
                      <span>·</span>
                      <span>
                        <strong style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                          {formatCompactCount(post.counts.views)}
                        </strong>{' '}
                        {post.counts.views === 1 ? 'View' : 'Views'}
                      </span>
                    </>
                  )}
                </div>

                {/* Action Stats Bar */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: 10,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setAuthPromptReason('reply to this post')}
                    className="x-action-btn"
                    aria-label="Reply"
                  >
                    <MessageCircle size={18} />
                    {post.counts.comments > 0 && (
                      <span>{formatCompactCount(post.counts.comments)}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setAuthPromptReason('repost or quote this post')}
                    className="x-action-btn"
                    aria-label="Repost"
                  >
                    <Repeat2 size={18} />
                    {post.counts.reposts > 0 && (
                      <span>{formatCompactCount(post.counts.reposts)}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setAuthPromptReason('like this post')}
                    className="x-action-btn"
                    aria-label="Like"
                  >
                    <Heart size={18} />
                    {post.counts.likes > 0 && (
                      <span>{formatCompactCount(post.counts.likes)}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setAuthPromptReason('bookmark this post')}
                    className="x-action-btn"
                    aria-label="Save"
                  >
                    <Bookmark size={18} />
                    {post.counts.saves > 0 && (
                      <span>{formatCompactCount(post.counts.saves)}</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyShare}
                    className="x-action-btn"
                    aria-label="Share post"
                    title="Copy link"
                  >
                    {copied ? <Check size={18} style={{ color: 'var(--accent)' }} /> : <Share size={18} />}
                  </button>
                </div>
              </article>

              {/* TOP 3 PUBLIC REPLIES PREVIEW */}
              {post.comments_preview.length > 0 && (
                <div>
                  {post.comments_preview.map((reply) => {
                    const replyName = reply.author?.first_last_name || 'Sayplaza user';
                    const replyHandle = makeHandle(replyName);
                    return (
                      <div
                        key={reply.id}
                        style={{
                          display: 'flex',
                          gap: 12,
                          padding: '14px 16px',
                          borderBottom: '1px solid var(--border)',
                        }}
                      >
                        <Avatar
                          size="sm"
                          name={replyName}
                          src={reply.author?.avatar_url || undefined}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              flexWrap: 'wrap',
                              marginBottom: 3,
                            }}
                          >
                            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                              {replyName}
                            </span>
                            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                              {replyHandle} · {formatRelativeTime(reply.created_at, false)}
                            </span>
                          </div>
                          <p
                            style={{
                              margin: 0,
                              fontSize: 14.5,
                              lineHeight: 1.48,
                              color: 'var(--text-primary)',
                              whiteSpace: 'pre-wrap',
                              wordBreak: 'break-word',
                            }}
                          >
                            {reply.content}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* FADED PLACEHOLDER REPLIES + "SEE ALL REPLIES" CTA */}
              <div style={{ position: 'relative', padding: '14px 16px 40px' }}>
                <div
                  aria-hidden="true"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 18,
                    opacity: 0.45,
                    maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.08) 100%)',
                    WebkitMaskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.08) 100%)',
                    pointerEvents: 'none',
                  }}
                >
                  {[78, 62, 70].map((w, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: '50%',
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border)',
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div
                          style={{
                            height: 11,
                            width: '32%',
                            borderRadius: 6,
                            background: 'var(--bg-surface)',
                          }}
                        />
                        <div
                          style={{
                            height: 11,
                            width: `${w}%`,
                            borderRadius: 6,
                            background: 'var(--bg-surface)',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    marginTop: 12,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 12,
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
                    {post.counts.comments > post.comments_preview.length
                      ? `See all ${post.counts.comments} replies`
                      : 'Join the conversation on Sayplaza'}
                  </div>

                  <Link
                    href={registerHref}
                    className="btn btn-cta btn-md"
                    style={{
                      width: '100%',
                      maxWidth: 420,
                      height: 44,
                      borderRadius: 999,
                      textDecoration: 'none',
                      fontSize: 15,
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                    }}
                  >
                    <span>Continue to Sayplaza</span>
                  </Link>

                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    Already have an account?{' '}
                    <Link
                      href={loginHref}
                      style={{ color: 'var(--accent)', fontWeight: 700, textDecoration: 'none' }}
                    >
                      Sign in
                    </Link>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>

        {/* RIGHT COLUMN: Auth CTA Card + Author Card + Legal Footer */}
        <aside className="public-post-right">
          <div style={{ position: 'sticky', top: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Log in or sign up card */}
            <div
              style={{
                padding: '18px 18px 20px',
                borderRadius: 16,
                border: '1px solid var(--border)',
                background: 'var(--bg-surface)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Sparkles size={16} style={{ color: 'var(--accent)' }} />
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
                  New to Sayplaza?
                </h2>
              </div>
              <p
                style={{
                  margin: '0 0 16px',
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: 'var(--text-secondary)',
                }}
              >
                Sign up to reply, repost, follow people, and message with end-to-end encryption.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <Link
                  href={registerHref}
                  className="btn btn-cta btn-md"
                  style={{
                    width: '100%',
                    borderRadius: 999,
                    textDecoration: 'none',
                    justifyContent: 'center',
                  }}
                >
                  Create account
                </Link>
                <Link
                  href={loginHref}
                  className="btn btn-secondary btn-md"
                  style={{
                    width: '100%',
                    borderRadius: 999,
                    textDecoration: 'none',
                    justifyContent: 'center',
                  }}
                >
                  Sign in
                </Link>
              </div>
            </div>

            {/* Relevant people card */}
            {post && (
              <div
                style={{
                  padding: '16px 18px',
                  borderRadius: 16,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-surface)',
                }}
              >
                <h3
                  style={{
                    margin: '0 0 12px',
                    fontSize: 15,
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                  }}
                >
                  Relevant people
                </h3>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11 }}>
                  <Avatar
                    size="md"
                    name={authorName}
                    src={post.author.avatar_url || undefined}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {authorName}
                        </div>
                        <div
                          style={{
                            fontSize: 12.5,
                            color: 'var(--text-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {authorHandle}
                        </div>
                      </div>
                      <Link
                        href={loginHref}
                        className="btn btn-cta btn-sm"
                        style={{ borderRadius: 999, textDecoration: 'none', flexShrink: 0 }}
                      >
                        Follow
                      </Link>
                    </div>
                    {post.author.bio && (
                      <p
                        style={{
                          margin: '7px 0 0',
                          fontSize: 13,
                          lineHeight: 1.45,
                          color: 'var(--text-secondary)',
                          display: '-webkit-box',
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {post.author.bio}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Compact Legal Footer */}
            <footer
              style={{
                padding: '0 6px',
                display: 'flex',
                flexWrap: 'wrap',
                gap: '6px 12px',
                fontSize: 12,
                color: 'var(--text-muted)',
              }}
            >
              <Link href="/tos" style={{ color: 'inherit', textDecoration: 'none' }}>
                Terms of Service
              </Link>
              <Link href="/privacy" style={{ color: 'inherit', textDecoration: 'none' }}>
                Privacy Policy
              </Link>
              <Link href="/help/cookies" style={{ color: 'inherit', textDecoration: 'none' }}>
                Cookie Policy
              </Link>
              <span>© {new Date().getFullYear()} Sayplaza</span>
            </footer>
          </div>
        </aside>
      </div>

      {/* Prompt Modal when Guest Clicks Like / Reply / Repost / Save */}
      <Modal
        open={Boolean(authPromptReason)}
        onClose={() => setAuthPromptReason(null)}
        title="Join Sayplaza"
        size="sm"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <BrandMark size={38} />
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
              Sign in or create a free account to{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{authPromptReason}</strong>.
            </p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 4 }}>
            <Link
              href={registerHref}
              className="btn btn-cta btn-md"
              style={{ borderRadius: 999, textDecoration: 'none', justifyContent: 'center' }}
            >
              Create account
            </Link>
            <Link
              href={loginHref}
              className="btn btn-secondary btn-md"
              style={{ borderRadius: 999, textDecoration: 'none', justifyContent: 'center' }}
            >
              Sign in
            </Link>
          </div>
        </div>
      </Modal>

      {/* Lightbox for Public Post Image */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 140,
            background: 'rgba(12, 12, 14, 0.72)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close image preview"
            style={{
              position: 'fixed',
              top: 18,
              right: 20,
              width: 38,
              height: 38,
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'rgba(17,17,19,0.72)',
              color: '#fff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={19} />
          </button>
          <img
            src={lightboxImage}
            alt="Full size post attachment"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '92vw',
              maxHeight: '88vh',
              objectFit: 'contain',
              borderRadius: 14,
            }}
          />
        </div>
      )}
    </div>
  );
}
