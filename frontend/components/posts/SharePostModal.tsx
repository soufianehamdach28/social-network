'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Copy,
  Check,
  Search,
  Send,
  Share2,
  Mail,
  MessageCircle,
  Loader2,
  Lock,
  ExternalLink,
} from 'lucide-react';
import api from '@/lib/axios';
import { Post } from '@/store/usePostStore';
import { useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { formatSharedPostMessage } from '../chat/MessageBubble';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';
import { useToast } from '../ui/Toast';

interface SharePostModalProps {
  post: Post;
  open: boolean;
  onClose: () => void;
}

interface SearchUserItem {
  id: string;
  first_last_name: string;
  avatar_url?: string | null;
}

interface RecipientRow {
  key: string;
  chatId?: string;
  userId?: string;
  name: string;
  avatarUrl?: string;
  subtitle: string;
  isOnline?: boolean;
}

interface SocialPlatform {
  id: string;
  name: string;
  bg: string;
  color: string;
  getUrl: (url: string, text: string) => string;
  icon: React.ReactNode;
}

const SOCIAL_PLATFORMS: SocialPlatform[] = [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    bg: '#25D366',
    color: '#ffffff',
    getUrl: (url, text) =>
      `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`,
    icon: <MessageCircle size={18} />,
  },
  {
    id: 'x',
    name: 'X',
    bg: '#111113',
    color: '#ffffff',
    getUrl: (url, text) =>
      `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    id: 'facebook',
    name: 'Facebook',
    bg: '#1877F2',
    color: '#ffffff',
    getUrl: (url) =>
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
      </svg>
    ),
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    bg: '#0A66C2',
    color: '#ffffff',
    getUrl: (url) =>
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z" />
      </svg>
    ),
  },
  {
    id: 'telegram',
    name: 'Telegram',
    bg: '#229ED9',
    color: '#ffffff',
    getUrl: (url, text) =>
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
      </svg>
    ),
  },
  {
    id: 'reddit',
    name: 'Reddit',
    bg: '#FF4500',
    color: '#ffffff',
    getUrl: (url, text) =>
      `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text)}`,
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M14.238 15.348c.085.084.085.221 0 .306-.465.462-1.194.687-2.231.687l-.008-.002-.008.002c-1.036 0-1.766-.225-2.231-.688-.085-.084-.085-.221 0-.305.084-.084.222-.084.307 0 .379.377 1.008.561 1.924.561l.008.002.008-.002c.915 0 1.544-.184 1.924-.561.085-.084.223-.084.307 0zm-3.44-2.418c0-.507-.414-.919-.922-.919-.509 0-.923.412-.923.919 0 .506.414.918.923.918.508.001.922-.411.922-.918zm4.252-.919c-.509 0-.923.412-.923.919 0 .506.414.918.923.918.508 0 .922-.412.922-.918 0-.507-.414-.919-.922-.919zM12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm5.862 11.333c.015.149.024.3.024.452 0 2.309-2.695 4.183-6.018 4.183-3.324 0-6.019-1.874-6.019-4.183 0-.152.009-.303.024-.452a1.48 1.48 0 0 1-.823-1.326c0-.817.665-1.481 1.484-1.481.4 0 .763.16 1.031.419 1.019-.73 2.416-1.199 3.967-1.248l.754-3.541a.31.31 0 0 1 .369-.241l2.495.53a1.04 1.04 0 1 1-.128.613l-2.223-.473-.665 3.124c1.522.063 2.893.53 3.896 1.253.268-.259.631-.419 1.031-.419.819 0 1.484.664 1.484 1.481 0 .574-.329 1.072-.823 1.326z" />
      </svg>
    ),
  },
  {
    id: 'email',
    name: 'Email',
    bg: 'var(--bg-elevated)',
    color: 'var(--text-primary)',
    getUrl: (url, text) =>
      `mailto:?subject=${encodeURIComponent('Check out this post on Sayplaza')}&body=${encodeURIComponent(`${text}\n\n${url}`)}`,
    icon: <Mail size={17} />,
  },
];

export function SharePostModal({ post, open, onClose }: SharePostModalProps) {
  const currentUser = useAuthStore((state) => state.user);
  const { chats, fetchChats, createConversation, sendMessage } = useChatStore();
  const { toast } = useToast();

  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchUserItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [sendingKeys, setSendingKeys] = useState<Record<string, boolean>>({});
  const [sentMap, setSentMap] = useState<Record<string, string>>({});
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      setCanNativeShare(true);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setNote('');
      setCopied(false);
      setSentMap({});
      setSendingKeys({});
      setSearchResults([]);
      return;
    }
    if (chats.length === 0) {
      void fetchChats();
    }
  }, [open, chats.length, fetchChats]);

  // Search users across Sayplaza when typing in recipient search
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await api.get('/search', {
          params: { q: trimmed, type: 'users' },
        });
        const users: SearchUserItem[] = Array.isArray(res.data?.users)
          ? res.data.users
          : [];
        if (!cancelled) {
          setSearchResults(users.filter((u) => u.id !== currentUser?.id));
        }
      } catch {
        if (!cancelled) setSearchResults([]);
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query, currentUser?.id]);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return `/post/${post.id}`;
    return `${window.location.origin}/post/${post.id}`;
  }, [post.id]);

  const shareText = useMemo(() => {
    const clean = post.content.trim().replace(/\s+/g, ' ');
    const snippet = clean.length > 120 ? `${clean.slice(0, 117)}...` : clean;
    return snippet
      ? `${post.userName} on Sayplaza: "${snippet}"`
      : `Check out ${post.userName}'s post on Sayplaza`;
  }, [post.content, post.userName]);

  const recipients = useMemo<RecipientRow[]>(() => {
    const q = query.trim().toLowerCase();
    const rows: RecipientRow[] = [];
    const seenParticipantIds = new Set<string>();

    for (const chat of chats) {
      if (q && !chat.participant.name.toLowerCase().includes(q)) continue;
      if (!chat.isGroup && chat.participant.id) {
        seenParticipantIds.add(chat.participant.id);
      }
      rows.push({
        key: `chat:${chat.id}`,
        chatId: chat.id,
        userId: chat.isGroup ? undefined : chat.participant.id,
        name: chat.participant.name,
        avatarUrl: chat.participant.avatarUrl,
        subtitle: chat.isGroup ? 'Group chat' : chat.participant.isOnline ? 'Active now' : 'Recent chat',
        isOnline: chat.participant.isOnline,
      });
    }

    for (const user of searchResults) {
      if (seenParticipantIds.has(user.id)) continue;
      rows.push({
        key: `user:${user.id}`,
        userId: user.id,
        name: user.first_last_name || 'Sayplaza user',
        avatarUrl: user.avatar_url || undefined,
        subtitle: 'Start conversation',
      });
    }

    return rows;
  }, [chats, query, searchResults]);

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      toast('Post link copied to clipboard', 'success');
      setTimeout(() => setCopied(false), 2400);
    } catch {
      toast('Could not copy link. Try copying it manually.', 'error');
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: `${post.userName} on Sayplaza`,
        text: shareText,
        url: shareUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleSendToRecipient = async (recipient: RecipientRow) => {
    if (sendingKeys[recipient.key] || sentMap[recipient.key]) return;

    setSendingKeys((prev) => ({ ...prev, [recipient.key]: true }));
    try {
      let targetChatId = recipient.chatId;
      if (!targetChatId && recipient.userId) {
        targetChatId = await createConversation(recipient.userId);
      }
      if (!targetChatId) throw new Error('Unable to resolve conversation');

      const messageBody = formatSharedPostMessage(
        {
          id: post.id,
          authorName: post.userName,
          authorId: post.userId,
          excerpt: post.content.trim(),
          imageUrl: post.imageUrl,
        },
        note,
      );

      await sendMessage(targetChatId, messageBody);
      setSentMap((prev) => ({ ...prev, [recipient.key]: targetChatId! }));
      toast(`Shared post with ${recipient.name}`, 'success');
    } catch {
      toast(`Failed to send post to ${recipient.name}`, 'error');
    } finally {
      setSendingKeys((prev) => ({ ...prev, [recipient.key]: false }));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Share post" size="md">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Compact Post Preview */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '10px 12px',
            borderRadius: 12,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          {post.imageUrl ? (
            <img
              src={post.imageUrl}
              alt=""
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                objectFit: 'cover',
                flexShrink: 0,
                border: '1px solid var(--border)',
              }}
            />
          ) : (
            <Avatar size="sm" name={post.userName} src={post.userAvatar} />
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 13.5,
                fontWeight: 700,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {post.userName}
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
              {post.content.trim() || 'Photo post'}
            </div>
          </div>
          <Link
            href={`/post/${post.id}`}
            onClick={onClose}
            title="Open post"
            style={{
              color: 'var(--text-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              padding: 6,
              borderRadius: 8,
            }}
          >
            <ExternalLink size={15} />
          </Link>
        </div>

        {post.privacy === 'private' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '9px 12px',
              borderRadius: 10,
              background: 'var(--warning-muted)',
              color: 'var(--warning)',
              fontSize: 12.5,
              fontWeight: 500,
            }}
          >
            <Lock size={14} style={{ flexShrink: 0 }} />
            <span>This post is set to Only me — others will not be able to open the link.</span>
          </div>
        )}

        {/* Section 1: Send via Direct Message */}
        <div>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: 8,
            }}
          >
            Send in Messages
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  color: 'var(--text-muted)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search friends or people..."
                style={{
                  width: '100%',
                  height: 38,
                  padding: '0 12px 0 36px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-input)',
                  color: 'var(--text-primary)',
                  fontSize: 13.5,
                  fontFamily: 'inherit',
                }}
              />
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={240}
              placeholder="Add an optional message..."
              style={{
                width: '100%',
                height: 36,
                padding: '0 12px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontSize: 13,
                fontFamily: 'inherit',
              }}
            />
          </div>

          <div
            style={{
              maxHeight: 196,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              paddingRight: 2,
            }}
          >
            {isSearching && recipients.length === 0 ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '18px 0',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                }}
              >
                <Loader2 size={15} className="animate-spin" />
                <span>Searching people...</span>
              </div>
            ) : recipients.length === 0 ? (
              <div
                style={{
                  padding: '16px 8px',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: 13,
                }}
              >
                {query.trim()
                  ? 'No matching people found.'
                  : 'Type a name above to find someone to message.'}
              </div>
            ) : (
              recipients.slice(0, 12).map((recipient) => {
                const isSending = Boolean(sendingKeys[recipient.key]);
                const sentChatId = sentMap[recipient.key];

                return (
                  <div
                    key={recipient.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '7px 8px',
                      borderRadius: 10,
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <Avatar
                        size="sm"
                        name={recipient.name}
                        src={recipient.avatarUrl}
                        online={recipient.isOnline}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 13.5,
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {recipient.name}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {recipient.subtitle}
                        </div>
                      </div>
                    </div>

                    {sentChatId ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 12,
                            fontWeight: 700,
                            color: 'var(--success)',
                            padding: '5px 10px',
                            borderRadius: 999,
                            background: 'var(--success-muted)',
                          }}
                        >
                          <Check size={13} />
                          Sent
                        </span>
                        <Link
                          href={`/messages/t/${sentChatId}`}
                          onClick={onClose}
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: 'var(--text-secondary)',
                            textDecoration: 'underline',
                          }}
                        >
                          View
                        </Link>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendToRecipient(recipient)}
                        disabled={isSending}
                        className="btn btn-cta btn-sm"
                        style={{ height: 30, padding: '0 12px', gap: 5, flexShrink: 0 }}
                      >
                        {isSending ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Send size={12.5} />
                        )}
                        <span>{isSending ? 'Sending' : 'Send'}</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Section 2: Copy Link */}
        <div>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: 8,
            }}
          >
            Copy link
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '5px 5px 5px 12px',
              borderRadius: 12,
              background: 'var(--bg-input)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="Post link"
              style={{
                flex: 1,
                minWidth: 0,
                border: 'none',
                background: 'transparent',
                color: 'var(--text-secondary)',
                fontSize: 13,
                fontFamily: 'var(--font-mono)',
              }}
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="btn btn-cta btn-sm"
              style={{ height: 32, padding: '0 13px', gap: 5, flexShrink: 0 }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? 'Copied' : 'Copy link'}</span>
            </button>
          </div>
        </div>

        {/* Section 3: Share to Public Social Media */}
        <div>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              marginBottom: 10,
            }}
          >
            Share externally
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
              gap: 10,
            }}
          >
            {SOCIAL_PLATFORMS.map((platform) => (
              <a
                key={platform.id}
                href={platform.getUrl(shareUrl, shareText)}
                target={platform.id === 'email' ? undefined : '_blank'}
                rel={platform.id === 'email' ? undefined : 'noopener noreferrer'}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  padding: '10px 6px',
                  borderRadius: 12,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  textDecoration: 'none',
                  color: 'var(--text-primary)',
                  transition: 'border-color 150ms ease, transform 150ms ease',
                }}
              >
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    background: platform.bg,
                    color: platform.color,
                    border:
                      platform.id === 'email' || platform.id === 'x'
                        ? '1px solid var(--border-strong)'
                        : 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {platform.icon}
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {platform.name}
                </span>
              </a>
            ))}

            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  padding: '10px 6px',
                  borderRadius: 12,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: '50%',
                    background: 'var(--accent-muted)',
                    color: 'var(--accent)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Share2 size={17} />
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  More
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
