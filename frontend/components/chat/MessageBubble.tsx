'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  X,
  Download,
  ArrowUpRight,
  Check,
  CheckCheck,
  Copy,
  Trash2,
  AlertCircle,
  RotateCcw,
  Clock,
  Reply,
  Lock,
  Timer,
} from 'lucide-react';
import { ChatMessage } from '@/store/useChatStore';
import { isEncryptedEnvelope } from '@/lib/e2ee';
import { formatRemainingExpiry } from './DisappearingModal';

const REPLY_PREFIX_REGEX = /^\[reply:([^\]]+)\](?:\n([\s\S]*))?$/i;
const MEDIA_PREFIX_REGEX = /^\[media:(https?:\/\/[^\]]+)\](?:\n([\s\S]*))?$/i;
const POST_PREFIX_REGEX = /^\[post:([^\]]+)\](?:\n([\s\S]*))?$/i;
const DIRECT_MEDIA_URL_REGEX =
  /^https?:\/\/[^\s]+(?:\.(?:webp|png|jpe?g|gif)(?:\?[^\s]*)?|\/media\/file\/[a-f0-9-]+\.(?:webp|png|jpg|gif))$/i;

const SYSTEM_START_MESSAGES = new Set(['Conversation started', 'Group conversation started']);

export interface ReplyPayload {
  id: string;
  senderName: string;
  excerpt: string;
}

export function formatReplyMessage(reply: ReplyPayload, body: string): string {
  const compact: ReplyPayload = {
    id: reply.id,
    senderName: (reply.senderName || 'Message').slice(0, 60),
    excerpt: (reply.excerpt || '').trim().slice(0, 140),
  };
  const encoded = encodeURIComponent(JSON.stringify(compact));
  return `[reply:${encoded}]\n${body}`;
}

export function parseReplyMessage(content: string): {
  reply: ReplyPayload | null;
  body: string;
} {
  const trimmed = (content || '').trim();
  const match = trimmed.match(REPLY_PREFIX_REGEX);
  if (!match) return { reply: null, body: content };

  try {
    const parsed = JSON.parse(decodeURIComponent(match[1])) as Partial<ReplyPayload>;
    if (!parsed || typeof parsed.id !== 'string' || !parsed.id) {
      return { reply: null, body: content };
    }
    return {
      reply: {
        id: parsed.id,
        senderName: typeof parsed.senderName === 'string' ? parsed.senderName : 'Message',
        excerpt: typeof parsed.excerpt === 'string' ? parsed.excerpt : '',
      },
      body: (match[2] || '').trim(),
    };
  } catch {
    return { reply: null, body: content };
  }
}

export interface SharedPostPayload {
  id: string;
  authorName: string;
  authorId?: string;
  excerpt: string;
  imageUrl?: string;
}

export function formatSharedPostMessage(
  payload: SharedPostPayload,
  note?: string,
): string {
  const compact: SharedPostPayload = {
    id: payload.id,
    authorName: payload.authorName.slice(0, 80),
    ...(payload.authorId ? { authorId: payload.authorId } : {}),
    excerpt: (payload.excerpt || '').trim().slice(0, 220),
    ...(payload.imageUrl ? { imageUrl: payload.imageUrl } : {}),
  };
  const encoded = encodeURIComponent(JSON.stringify(compact));
  const cleanNote = (note || '').trim();
  return cleanNote ? `[post:${encoded}]\n${cleanNote}` : `[post:${encoded}]`;
}

export function parseSharedPostMessage(content: string): {
  sharedPost: SharedPostPayload | null;
  note: string;
} {
  const trimmed = (content || '').trim();
  const match = trimmed.match(POST_PREFIX_REGEX);
  if (!match) return { sharedPost: null, note: content };

  try {
    const parsed = JSON.parse(decodeURIComponent(match[1])) as Partial<SharedPostPayload>;
    if (!parsed || typeof parsed.id !== 'string' || !parsed.id) {
      return { sharedPost: null, note: content };
    }
    return {
      sharedPost: {
        id: parsed.id,
        authorName: typeof parsed.authorName === 'string' ? parsed.authorName : 'Sayplaza user',
        authorId: typeof parsed.authorId === 'string' ? parsed.authorId : undefined,
        excerpt: typeof parsed.excerpt === 'string' ? parsed.excerpt : '',
        imageUrl: typeof parsed.imageUrl === 'string' ? parsed.imageUrl : undefined,
      },
      note: (match[2] || '').trim(),
    };
  } catch {
    return { sharedPost: null, note: content };
  }
}

export function formatMediaMessage(mediaUrl: string, caption?: string): string {
  const cleanUrl = mediaUrl.trim();
  const cleanCaption = (caption || '').trim();
  return cleanCaption ? `[media:${cleanUrl}]\n${cleanCaption}` : `[media:${cleanUrl}]`;
}

export function parseMediaMessage(content: string): {
  mediaUrl: string | null;
  isGif: boolean;
  text: string;
} {
  const trimmed = (content || '').trim();
  const tagged = trimmed.match(MEDIA_PREFIX_REGEX);
  if (tagged) {
    const url = tagged[1];
    return {
      mediaUrl: url,
      isGif: /\.gif(\?|$)/i.test(url),
      text: (tagged[2] || '').trim(),
    };
  }

  if (DIRECT_MEDIA_URL_REGEX.test(trimmed)) {
    return {
      mediaUrl: trimmed,
      isGif: /\.gif(\?|$)/i.test(trimmed),
      text: '',
    };
  }

  return { mediaUrl: null, isGif: false, text: content };
}

export function formatChatPreview(content: string): string {
  if (isEncryptedEnvelope(content)) {
    return 'Encrypted message';
  }
  const { body } = parseReplyMessage(content || '');
  const trimmed = (body || '').trim();
  if (!trimmed || SYSTEM_START_MESSAGES.has(trimmed)) {
    return 'Start a conversation';
  }
  const postParsed = parseSharedPostMessage(trimmed);
  if (postParsed.sharedPost) {
    if (postParsed.note) return `Shared a post · ${postParsed.note}`;
    return `Shared ${postParsed.sharedPost.authorName}'s post`;
  }
  const parsed = parseMediaMessage(trimmed);
  if (!parsed.mediaUrl) return trimmed;
  if (parsed.isGif) return parsed.text ? `GIF · ${parsed.text}` : 'Sent a GIF';
  return parsed.text ? `Photo · ${parsed.text}` : 'Sent a photo';
}

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  showTimestamp?: boolean;
  isGroupedWithPrev?: boolean;
  isGroupedWithNext?: boolean;
  showSenderName?: boolean;
  isHighlighted?: boolean;
  onReply?: (message: ChatMessage) => void;
  onJumpToMessage?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
  onRetry?: (message: ChatMessage) => void;
}

export function MessageBubble({
  message,
  isOwn,
  showTimestamp = true,
  isGroupedWithPrev = false,
  isGroupedWithNext = false,
  showSenderName = false,
  isHighlighted = false,
  onReply,
  onJumpToMessage,
  onDelete,
  onRetry,
}: MessageBubbleProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [copied, setCopied] = useState(false);

  // Close lightbox on Escape without closing the underlying chat conversation
  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLightboxOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey, true);
    return () => document.removeEventListener('keydown', handleKey, true);
  }, [lightboxOpen]);

  // Render unreadable E2EE messages cleanly (e.g. before recovery PIN is entered or rotated key)
  if (message.decryptionFailed || isEncryptedEnvelope(message.content)) {
    return (
      <div
        data-message-id={message.id}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: isOwn ? 'flex-end' : 'flex-start',
          marginBottom: isGroupedWithNext ? 3 : 11,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '9px 13px',
            borderRadius: 18,
            border: '1px dashed var(--border-strong)',
            background: 'var(--bg-surface)',
            color: 'var(--text-secondary)',
            fontSize: 13,
            fontStyle: 'italic',
          }}
        >
          <Lock size={13} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <span>Encrypted message · Unlock with recovery PIN</span>
        </div>
        {showTimestamp && (
          <span
            style={{
              fontSize: 11,
              color: 'var(--text-muted)',
              marginTop: 3,
              padding: '0 4px',
            }}
          >
            {new Date(message.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        )}
      </div>
    );
  }

  // Render legacy system start markers cleanly as a subtle centered notice
  if (SYSTEM_START_MESSAGES.has((message.content || '').trim())) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          margin: '12px 0',
        }}
      >
        <span
          style={{
            fontSize: 12,
            color: 'var(--text-muted)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            padding: '4px 12px',
            borderRadius: 999,
          }}
        >
          {message.content.trim()}
        </span>
      </div>
    );
  }

  const { reply, body: unwrappedBody } = parseReplyMessage(message.content);
  const { sharedPost, note: sharedPostNote } = parseSharedPostMessage(unwrappedBody);
  const { mediaUrl, isGif, text: mediaText } = sharedPost
    ? { mediaUrl: null, isGif: false, text: sharedPostNote }
    : parseMediaMessage(unwrappedBody);
  const text = mediaText;

  const isFailed = message.status === 'failed';
  const isSending = message.status === 'sending';

  const handleCopy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  // Compute refined grouped bubble corners
  const topRightRadius = isOwn && isGroupedWithPrev ? 6 : 20;
  const bottomRightRadius = isOwn ? (isGroupedWithNext ? 6 : 5) : 20;
  const topLeftRadius = !isOwn && isGroupedWithPrev ? 6 : 20;
  const bottomLeftRadius = !isOwn ? (isGroupedWithNext ? 6 : 5) : 20;

  const showActions =
    hovered &&
    !isSending &&
    (Boolean(onReply) || Boolean(text) || (isOwn && Boolean(onDelete)));

  return (
    <div
      data-message-id={message.id}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isOwn ? 'flex-end' : 'flex-start',
        marginBottom: isGroupedWithNext ? 3 : 11,
        opacity: isSending ? 0.72 : 1,
        borderRadius: 14,
        padding: isHighlighted ? '4px 6px' : 0,
        marginLeft: isHighlighted ? -6 : 0,
        marginRight: isHighlighted ? -6 : 0,
        animation: isHighlighted ? 'msgHighlight 1.4s ease-out' : undefined,
        transition: 'opacity 140ms ease',
      }}
    >
      {showSenderName && !isOwn && !isGroupedWithPrev && message.senderName && (
        <span
          style={{
            fontSize: 11.5,
            fontWeight: 600,
            color: 'var(--text-secondary)',
            marginBottom: 3,
            paddingLeft: 6,
          }}
        >
          {message.senderName}
        </span>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexDirection: isOwn ? 'row' : 'row-reverse',
          gap: 6,
          maxWidth: '100%',
        }}
      >
        {/* Subtle hover actions (Reply / Copy / Unsend) */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 2,
            opacity: showActions ? 1 : 0,
            pointerEvents: showActions ? 'auto' : 'none',
            transition: 'opacity 120ms ease',
            flexShrink: 0,
          }}
        >
          {onReply && !isFailed && (
            <button
              type="button"
              onClick={() => onReply(message)}
              title="Reply"
              aria-label="Reply to message"
              style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--bg-surface)',
                color: 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Reply size={12} />
            </button>
          )}
          {text && (
            <button
              type="button"
              onClick={handleCopy}
              title={copied ? 'Copied' : 'Copy text'}
              aria-label="Copy message text"
              style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--bg-surface)',
                color: copied ? 'var(--accent)' : 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
            </button>
          )}
          {isOwn && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              title="Unsend message"
              aria-label="Unsend message"
              style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                border: 'none',
                background: 'var(--bg-surface)',
                color: 'var(--text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isOwn ? 'flex-end' : 'flex-start',
            maxWidth: 'min(480px, 76vw)',
          }}
        >
          {/* Quoted reply reference */}
          {reply && (
            <button
              type="button"
              onClick={() => onJumpToMessage?.(reply.id)}
              title="Jump to replied message"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 1,
                maxWidth: '100%',
                padding: '6px 10px',
                marginBottom: 3,
                borderRadius: 12,
                border: '1px solid var(--border)',
                borderLeft: '2.5px solid var(--accent)',
                background: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
                cursor: onJumpToMessage ? 'pointer' : 'default',
                textAlign: 'left',
                fontFamily: 'inherit',
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: 'var(--accent)',
                  lineHeight: 1.2,
                }}
              >
                {reply.senderName}
              </span>
              <span
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  maxWidth: 260,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {reply.excerpt || 'Original message'}
              </span>
            </button>
          )}
          {sharedPost && (
            <Link
              href={`/post/${sharedPost.id}`}
              style={{
                display: 'block',
                width: 'min(275px, 74vw)',
                borderRadius: 16,
                overflow: 'hidden',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                textDecoration: 'none',
                marginBottom: text ? 5 : 0,
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '9px 12px',
                  borderBottom: '1px solid var(--border)',
                  background: 'var(--bg-base)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: 'var(--accent)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.03em',
                    }}
                  >
                    Shared post
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {sharedPost.authorName}
                  </div>
                </div>
                <ArrowUpRight size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
              </div>

              {sharedPost.imageUrl && (
                <img
                  src={sharedPost.imageUrl}
                  alt={`Post by ${sharedPost.authorName}`}
                  loading="lazy"
                  style={{
                    display: 'block',
                    width: '100%',
                    maxHeight: 165,
                    objectFit: 'cover',
                    background: 'var(--bg-elevated)',
                  }}
                />
              )}

              {sharedPost.excerpt && (
                <p
                  style={{
                    margin: 0,
                    padding: '10px 12px',
                    fontSize: 13.5,
                    lineHeight: 1.45,
                    color: 'var(--text-primary)',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {sharedPost.excerpt}
                </p>
              )}
            </Link>
          )}

          {mediaUrl && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label={isGif ? 'View GIF full size' : 'View image full size'}
              style={{
                position: 'relative',
                display: 'block',
                maxWidth: 260,
                padding: 0,
                borderRadius: 16,
                overflow: 'hidden',
                border: '1px solid var(--border)',
                background: 'var(--bg-surface)',
                marginBottom: text ? 4 : 0,
                cursor: 'zoom-in',
              }}
            >
              <img
                src={mediaUrl}
                alt={isGif ? 'GIF message' : 'Image message'}
                loading="lazy"
                style={{
                  display: 'block',
                  width: '100%',
                  maxHeight: 260,
                  objectFit: 'cover',
                }}
              />
              {isGif && <span className="composer-gif-badge">GIF</span>}
            </button>
          )}

          {text && (
            <div
              style={{
                padding: '9px 14px',
                borderTopLeftRadius: topLeftRadius,
                borderTopRightRadius: topRightRadius,
                borderBottomLeftRadius: bottomLeftRadius,
                borderBottomRightRadius: bottomRightRadius,
                background: isOwn ? 'var(--bubble-own-bg)' : 'var(--bubble-other-bg)',
                color: isOwn ? 'var(--bubble-own-text)' : 'var(--bubble-other-text)',
                border: isFailed ? '1px solid var(--danger, #dc2626)' : 'none',
                fontSize: 14.5,
                lineHeight: 1.45,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {text}
            </div>
          )}
        </div>
      </div>

      {/* Failed state with Retry */}
      {isFailed ? (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 4,
            padding: '0 4px',
            fontSize: 11.5,
            color: 'var(--danger, #dc2626)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <AlertCircle size={12} />
            Failed to send
          </span>
          {onRetry && (
            <button
              type="button"
              onClick={() => onRetry(message)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--accent)',
                fontWeight: 700,
                fontSize: 11.5,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              <RotateCcw size={11} />
              Retry
            </button>
          )}
        </div>
      ) : (
        showTimestamp && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontSize: 11,
              color: 'var(--text-muted)',
              marginTop: 3,
              padding: '0 4px',
            }}
          >
            {message.expiresAt && (
              <span
                title={formatRemainingExpiry(message.expiresAt)}
                style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--accent)' }}
              >
                <Timer size={10} />
              </span>
            )}
            {message.isEncrypted && (
              <span
                title="End-to-end encrypted"
                style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--text-muted)' }}
              >
                <Lock size={10} />
              </span>
            )}
            {new Date(message.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
            {isOwn && (
              <span
                title={
                  isSending
                    ? 'Sending'
                    : message.status === 'seen'
                      ? 'Seen'
                      : 'Sent'
                }
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  color: message.status === 'seen' ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {isSending ? (
                  <Clock size={11} />
                ) : message.status === 'seen' ? (
                  <CheckCheck size={13} />
                ) : (
                  <Check size={12} />
                )}
              </span>
            )}
          </span>
        )
      )}

      {/* In-Page Centered Media Lightbox */}
      {lightboxOpen &&
        mediaUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Media preview"
            onClick={() => setLightboxOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 140,
              background: 'rgba(17, 17, 19, 0.38)',
              backdropFilter: 'blur(5px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 24,
              animation: 'fadeIn 150ms ease-out',
            }}
          >
            <div
              style={{
                position: 'fixed',
                top: 18,
                right: 20,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                zIndex: 141,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <a
                href={mediaUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
                title="Download / Open original"
                aria-label="Download image"
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  background: 'color-mix(in srgb, var(--bg-base) 70%, transparent)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  border: '1px solid color-mix(in srgb, var(--border-strong) 60%, transparent)',
                  boxShadow: 'var(--shadow-md)',
                  color: 'var(--text-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textDecoration: 'none',
                }}
              >
                <Download size={17} />
              </a>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close preview"
                title="Close (Esc)"
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '50%',
                  border: '1px solid color-mix(in srgb, var(--border-strong) 60%, transparent)',
                  background: 'color-mix(in srgb, var(--bg-base) 70%, transparent)',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  boxShadow: 'var(--shadow-md)',
                  color: 'var(--text-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={19} />
              </button>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                maxWidth: '90vw',
                maxHeight: '86vh',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
                animation: 'scaleIn 160ms ease-out',
              }}
            >
              <img
                src={mediaUrl}
                alt={isGif ? 'GIF full view' : 'Image full view'}
                style={{
                  maxWidth: '90vw',
                  maxHeight: text ? '78vh' : '86vh',
                  objectFit: 'contain',
                  borderRadius: 16,
                  border: '1px solid color-mix(in srgb, var(--border-strong) 45%, transparent)',
                  boxShadow: '0 18px 48px rgba(0, 0, 0, 0.24)',
                  background: 'transparent',
                  display: 'block',
                }}
              />
              {text && (
                <p
                  style={{
                    margin: 0,
                    padding: '8px 16px',
                    borderRadius: 16,
                    background: 'color-mix(in srgb, var(--bg-base) 58%, transparent)',
                    backdropFilter: 'blur(14px) saturate(160%)',
                    WebkitBackdropFilter: 'blur(14px) saturate(160%)',
                    border: '1px solid color-mix(in srgb, var(--border-strong) 50%, transparent)',
                    color: 'var(--text-primary)',
                    fontSize: 14,
                    fontWeight: 500,
                    textAlign: 'center',
                    maxWidth: '64ch',
                    lineHeight: 1.5,
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
                  }}
                >
                  {text}
                </p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
