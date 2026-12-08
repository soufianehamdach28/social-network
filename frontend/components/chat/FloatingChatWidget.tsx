'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  X,
  ArrowLeft,
  Maximize2,
  SendHorizontal,
  Search,
  Smile,
  Image as ImageIcon,
  Loader2,
  Reply,
  ChevronUp,
  Timer,
} from 'lucide-react';
import { formatDisappearingShort } from './DisappearingModal';
import api from '@/lib/axios';
import { MessagesIcon } from '../ui/NavIcons';
import { useAuthStore } from '@/store/useAuthStore';
import { ChatMessage, useChatStore } from '@/store/useChatStore';
import { useSocketStore } from '@/store/useSocketStore';
import { Avatar } from '../ui/Avatar';
import {
  MessageBubble,
  formatMediaMessage,
  formatReplyMessage,
  formatChatPreview,
} from './MessageBubble';
import { ChatListSkeleton, ChatSkeleton } from '../skeletons/ChatSkeleton';
import { EmojiPickerPopover } from '../posts/EmojiPickerPopover';
import { GifPickerModal } from '../posts/GifPickerModal';
import { useToast } from '../ui/Toast';
import { formatRelativeTime, formatLastSeen } from '@/lib/utils';

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const GROUP_WINDOW_MS = 3 * 60 * 1000;

export function FloatingChatWidget() {
  const currentUser = useAuthStore((state) => state.user);
  const {
    chats,
    messages: allMessages,
    hasMoreMessages,
    isLoadingOlder,
    isLoading,
    fetchChats,
    fetchMessages,
    fetchOlderMessages,
    sendMessage,
    retryMessage,
    deleteMessage,
    markAsRead,
    pruneExpiredMessages,
    setActiveChatId: setStoreActiveChatId,
  } = useChatStore();
  const {
    isConnected,
    onlineUserIds,
    typingUsers,
    joinConversation,
    leaveConversation,
    emitTypingStart,
    emitTypingStop,
  } = useSocketStore();

  const [isOpen, setIsOpen] = useState(false);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showQuickEmoji, setShowQuickEmoji] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [pendingMediaUrl, setPendingMediaUrl] = useState('');
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [hoveredChatId, setHoveredChatId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [, setPresenceTick] = useState(0);
  const { toast } = useToast();

  useEffect(() => {
    if (!isOpen || !activeChatId) return;
    const presenceId = setInterval(() => setPresenceTick((t) => t + 1), 30_000);
    const expiryId = setInterval(() => pruneExpiredMessages(), 10_000);
    return () => {
      clearInterval(presenceId);
      clearInterval(expiryId);
    };
  }, [isOpen, activeChatId, pruneExpiredMessages]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [draft]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const clearPendingMedia = () => {
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl('');
    setPendingMediaUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Refresh conversations whenever drawer opens
  useEffect(() => {
    if (isOpen && currentUser?.id) {
      fetchChats();
    }
  }, [isOpen, currentUser?.id, fetchChats]);

  // Close drawer on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (replyingTo) {
          setReplyingTo(null);
        } else if (showQuickEmoji) {
          setShowQuickEmoji(false);
        } else {
          setIsOpen(false);
        }
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, showQuickEmoji, replyingTo]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeChatId) || null,
    [chats, activeChatId],
  );

  // Sync active chat ID with store when floating drawer has an open thread
  useEffect(() => {
    const openId = isOpen ? activeChatId : null;
    setStoreActiveChatId(openId);
    return () => {
      setStoreActiveChatId(null);
    };
  }, [isOpen, activeChatId, setStoreActiveChatId]);

  // Fetch messages when thread opens in drawer
  useEffect(() => {
    if (!isOpen || !activeChatId) return;
    setReplyingTo(null);
    setHighlightedMsgId(null);
    void fetchMessages(activeChatId).then(() => {
      void markAsRead(activeChatId);
    });
  }, [isOpen, activeChatId, fetchMessages, markAsRead]);

  // Join Socket.IO conversation room when drawer thread is open AND socket is connected
  useEffect(() => {
    if (!isOpen || !activeChatId || !isConnected) return;
    joinConversation(activeChatId);
    return () => {
      leaveConversation(activeChatId);
    };
  }, [isOpen, activeChatId, isConnected, joinConversation, leaveConversation]);

  const hasLoadedThread = activeChatId
    ? Object.prototype.hasOwnProperty.call(allMessages, activeChatId)
    : false;
  const threadMessages = activeChatId ? allMessages[activeChatId] || [] : [];
  const hasMore = activeChatId ? Boolean(hasMoreMessages[activeChatId]) : false;
  const loadingOlder = activeChatId ? Boolean(isLoadingOlder[activeChatId]) : false;
  const activeTypers = activeChatId
    ? (typingUsers[activeChatId] || []).filter((id) => id !== currentUser?.id)
    : [];

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (isOpen && activeChatId) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, activeChatId, threadMessages.length]);

  // Focus composer input when entering a thread
  useEffect(() => {
    if (isOpen && activeChatId) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen, activeChatId]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, []);

  const totalUnread = useMemo(
    () => chats.filter((c) => (c.unreadCount || 0) > 0).length,
    [chats],
  );

  const filteredChats = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.participant.name.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q),
    );
  }, [chats, searchTerm]);

  const previewAvatars = useMemo(() => chats.slice(0, 3), [chats]);

  if (!currentUser) return null;

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!activeChatId) return;
    emitTypingStart(activeChatId);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      emitTypingStop(activeChatId);
    }, 1500);
  };

  const uploadImage = async (file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast('Please choose a JPEG, PNG, WebP, or GIF image.', 'error');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast('Image must be 8 MB or smaller.', 'error');
      return;
    }

    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    const preview = URL.createObjectURL(file);
    setLocalPreviewUrl(preview);
    setPendingMediaUrl('');
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (!res.data?.url) throw new Error('Upload failed');
      setPendingMediaUrl(res.data.url);
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to upload image', 'error');
      URL.revokeObjectURL(preview);
      setLocalPreviewUrl('');
      setPendingMediaUrl('');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const el = inputRef.current;
    if (!el) {
      setDraft((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? draft.length;
    const end = el.selectionEnd ?? draft.length;
    const next = draft.slice(0, start) + emoji + draft.slice(end);
    setDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + emoji.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleSelectGif = async (gifUrl: string) => {
    setShowGifPicker(false);
    if (!activeChatId || !activeChat || isSending) return;
    setIsSending(true);
    const activeReply = replyingTo;
    setReplyingTo(null);
    try {
      const mediaPayload = formatMediaMessage(gifUrl);
      const finalPayload = activeReply
        ? formatReplyMessage(
            {
              id: activeReply.id,
              senderName:
                activeReply.senderId === currentUser.id
                  ? 'You'
                  : activeReply.senderName || activeChat.participant.name,
              excerpt: formatChatPreview(activeReply.content),
            },
            mediaPayload,
          )
        : mediaPayload;
      await sendMessage(activeChatId, finalPayload);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to send GIF';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setIsSending(false);
    }
  };

  const canSend =
    (Boolean(draft.trim()) || Boolean(pendingMediaUrl)) && !isSending && !isUploading;

  const submitCurrentMessage = async () => {
    if (!activeChatId || !activeChat || !canSend) return;
    const basePayload = pendingMediaUrl
      ? formatMediaMessage(pendingMediaUrl, draft)
      : draft.trim();
    const activeReply = replyingTo;
    const payload = activeReply
      ? formatReplyMessage(
          {
            id: activeReply.id,
            senderName:
              activeReply.senderId === currentUser.id
                ? 'You'
                : activeReply.senderName || activeChat.participant.name,
            excerpt: formatChatPreview(activeReply.content),
          },
          basePayload,
        )
      : basePayload;

    setDraft('');
    setReplyingTo(null);
    clearPendingMedia();
    setShowQuickEmoji(false);
    emitTypingStop(activeChatId);
    setIsSending(true);
    try {
      await sendMessage(activeChatId, payload);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to send message';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCurrentMessage();
  };

  const handleJumpToMessage = (messageId: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(messageId);
    setTimeout(() => {
      setHighlightedMsgId((cur) => (cur === messageId ? null : cur));
    }, 1500);
  };

  const handleLoadOlder = async () => {
    if (!activeChatId || loadingOlder || !hasMore) return;
    const el = scrollContainerRef.current;
    const prevHeight = el?.scrollHeight || 0;
    await fetchOlderMessages(activeChatId);
    if (el) {
      requestAnimationFrame(() => {
        const diff = el.scrollHeight - prevHeight;
        if (diff > 0) el.scrollTop += diff;
      });
    }
  };

  const activePreview = localPreviewUrl || pendingMediaUrl;

  const isParticipantOnline =
    activeChat &&
    !activeChat.isGroup &&
    (activeChat.participant.isOnline || onlineUserIds.includes(activeChat.participant.id));

  return (
    <>
      <style>{`
        .sp-float-chat-root {
          display: none;
        }
        @media (min-width: 768px) {
          .sp-float-chat-root {
            display: block;
            position: fixed;
            right: 24px;
            bottom: 20px;
            z-index: 80;
          }
        }
        .sp-float-pill {
          height: 54px;
          padding: 0 18px 0 20px;
          border-radius: 9999px;
          background: var(--bg-base);
          border: 1px solid var(--border-strong);
          box-shadow: var(--shadow-lg);
          color: var(--text-primary);
          display: inline-flex;
          align-items: center;
          gap: 14px;
          cursor: pointer;
          font-family: inherit;
          transition: transform 160ms cubic-bezier(0.2, 0, 0, 1),
                      box-shadow 160ms ease,
                      border-color 160ms ease;
        }
        .sp-float-pill:hover {
          transform: translateY(-2px);
          border-color: var(--text-muted);
        }
        .sp-float-pill:active {
          transform: translateY(0) scale(0.985);
        }
        .sp-float-drawer {
          width: 372px;
          height: 520px;
          max-height: calc(100dvh - 44px);
          border-radius: 20px;
          background: var(--bg-base);
          border: 1px solid var(--border-strong);
          box-shadow: var(--shadow-lg);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          animation: spFloatDrawerIn 180ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        .sp-float-icon-btn {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          border: none;
          background: transparent;
          color: var(--text-secondary);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          text-decoration: none;
          transition: background 140ms ease, color 140ms ease;
        }
        .sp-float-icon-btn:hover {
          background: var(--bg-hover-pill);
          color: var(--text-primary);
        }
        @keyframes spFloatDrawerIn {
          from {
            opacity: 0;
            transform: translateY(12px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      <div className="sp-float-chat-root">
        {!isOpen ? (
          /* ── Instagram-style Floating Messages Pill ── */
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Open Messages"
            className="sp-float-pill"
          >
            <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
              <MessagesIcon size={22} active />
              {totalUnread > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: -6,
                    right: -8,
                    minWidth: 18,
                    height: 18,
                    padding: '0 5px',
                    borderRadius: 9999,
                    background: 'var(--accent)',
                    color: '#ffffff',
                    fontSize: 10.5,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '2px solid var(--bg-base)',
                  }}
                >
                  {totalUnread > 9 ? '9+' : totalUnread}
                </span>
              )}
            </span>

            <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em' }}>
              Messages
            </span>

            {previewAvatars.length > 0 && (
              <span style={{ display: 'inline-flex', alignItems: 'center', marginLeft: 4 }}>
                {previewAvatars.map((c, idx) => (
                  <span
                    key={c.id}
                    style={{
                      marginLeft: idx === 0 ? 0 : -8,
                      borderRadius: '50%',
                      border: '2px solid var(--bg-base)',
                      display: 'inline-flex',
                      background: 'var(--bg-base)',
                      zIndex: 3 - idx,
                    }}
                  >
                    <Avatar size="xs" name={c.participant.name} src={c.participant.avatarUrl} />
                  </span>
                ))}
              </span>
            )}
          </button>
        ) : (
          /* ── Expanded Instagram-style Single-Drawer Popover ── */
          <section
            className="sp-float-drawer"
            role="dialog"
            aria-label={activeChat ? `Chat with ${activeChat.participant.name}` : 'Messages'}
          >
            {!activeChat ? (
              /* ── VIEW A: CONVERSATIONS LIST ── */
              <>
                <header
                  style={{
                    height: 56,
                    padding: '0 12px 0 18px',
                    borderBottom: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.01em' }}>
                    Messages
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Link
                      href="/messages"
                      onClick={() => setIsOpen(false)}
                      title="Open full Messages"
                      aria-label="Open full Messages"
                      className="sp-float-icon-btn"
                    >
                      <Maximize2 size={16} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      title="Close Messages"
                      aria-label="Close Messages"
                      className="sp-float-icon-btn"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </header>

                {/* Filter bar */}
                <div style={{ padding: '10px 14px 8px', flexShrink: 0 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      height: 36,
                      padding: '0 12px',
                      borderRadius: 9999,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <Search size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search conversations"
                      aria-label="Search conversations"
                      style={{
                        flex: 1,
                        minWidth: 0,
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: 'var(--text-primary)',
                        fontSize: 13.5,
                        fontFamily: 'inherit',
                      }}
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        aria-label="Clear filter"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          padding: 2,
                          display: 'inline-flex',
                        }}
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Conversation Rows */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '4px 8px 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {isLoading && chats.length === 0 ? (
                    <ChatListSkeleton count={5} />
                  ) : filteredChats.length === 0 ? (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: '48px 24px',
                        color: 'var(--text-secondary)',
                        fontSize: 13.5,
                      }}
                    >
                      {searchTerm
                        ? `No conversations match "${searchTerm}".`
                        : 'No conversations yet. Visit any profile to start chatting!'}
                    </div>
                  ) : (
                    filteredChats.map((chat) => {
                      const online =
                        !chat.isGroup &&
                        (chat.participant.isOnline || onlineUserIds.includes(chat.participant.id));
                      const isHovered = hoveredChatId === chat.id;
                      const preview = formatChatPreview(chat.lastMessage);
                      const sentByMe =
                        chat.lastMessageSenderId === currentUser.id &&
                        preview !== 'Start a conversation';
                      return (
                        <button
                          key={chat.id}
                          type="button"
                          onClick={() => setActiveChatId(chat.id)}
                          onMouseEnter={() => setHoveredChatId(chat.id)}
                          onMouseLeave={() => setHoveredChatId(null)}
                          style={{
                            width: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12,
                            padding: '10px 10px',
                            borderRadius: 12,
                            border: isHovered ? '1px solid var(--border)' : '1px solid transparent',
                            background: isHovered ? 'var(--bg-hover)' : 'transparent',
                            cursor: 'pointer',
                            textAlign: 'left',
                            fontFamily: 'inherit',
                            transition: 'background 140ms ease, border-color 140ms ease',
                          }}
                        >
                          <div style={{ position: 'relative', flexShrink: 0 }}>
                            <Avatar
                              size="md"
                              name={chat.participant.name}
                              src={chat.participant.avatarUrl}
                            />
                            {online && (
                              <span
                                title="Active now"
                                style={{
                                  position: 'absolute',
                                  right: 0,
                                  bottom: 0,
                                  width: 11,
                                  height: 11,
                                  borderRadius: '50%',
                                  background: '#22c55e',
                                  border: '2px solid var(--bg-base)',
                                }}
                              />
                            )}
                          </div>

                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'baseline',
                                justifyContent: 'space-between',
                                gap: 8,
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 14,
                                  fontWeight: chat.unreadCount > 0 ? 700 : 600,
                                  color: 'var(--text-primary)',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {chat.participant.name}
                              </span>
                              <span
                                style={{
                                  fontSize: 11.5,
                                  color: chat.unreadCount > 0 ? 'var(--accent)' : 'var(--text-muted)',
                                  fontWeight: chat.unreadCount > 0 ? 700 : 400,
                                  flexShrink: 0,
                                }}
                              >
                                {formatRelativeTime(chat.updatedAt, false)}
                              </span>
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 8,
                                marginTop: 2,
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 13,
                                  color:
                                    chat.unreadCount > 0
                                      ? 'var(--text-primary)'
                                      : 'var(--text-secondary)',
                                  fontWeight: chat.unreadCount > 0 ? 600 : 400,
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                }}
                              >
                                {sentByMe && (
                                  <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                                    You:{' '}
                                  </span>
                                )}
                                {preview}
                              </span>
                              {chat.unreadCount > 0 && (
                                <span
                                  style={{
                                    minWidth: 18,
                                    height: 18,
                                    padding: '0 5px',
                                    borderRadius: 999,
                                    background: 'var(--accent)',
                                    color: '#fff',
                                    fontSize: 10.5,
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                  }}
                                >
                                  {chat.unreadCount > 99 ? '99+' : chat.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            ) : (
              /* ── VIEW B: ACTIVE CHAT MESSAGES (SAME DRAWER) ── */
              <>
                <header
                  style={{
                    height: 56,
                    padding: '0 10px 0 8px',
                    borderBottom: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexShrink: 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveChatId(null);
                        setShowQuickEmoji(false);
                      }}
                      title="Back to conversations"
                      aria-label="Back to conversations"
                      className="sp-float-icon-btn"
                    >
                      <ArrowLeft size={18} />
                    </button>

                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <Avatar
                        size="sm"
                        name={activeChat.participant.name}
                        src={activeChat.participant.avatarUrl}
                      />
                      {isParticipantOnline && (
                        <span
                          style={{
                            position: 'absolute',
                            right: -1,
                            bottom: -1,
                            width: 10,
                            height: 10,
                            borderRadius: '50%',
                            background: '#22c55e',
                            border: '2px solid var(--bg-base)',
                          }}
                        />
                      )}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      {activeChat.isGroup ? (
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            lineHeight: 1.2,
                          }}
                        >
                          {activeChat.participant.name}
                        </div>
                      ) : (
                        <Link
                          href={`/profile/${activeChat.participant.id}`}
                          onClick={() => setIsOpen(false)}
                          style={{
                            display: 'block',
                            fontSize: 14,
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            textDecoration: 'none',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            lineHeight: 1.2,
                          }}
                        >
                          {activeChat.participant.name}
                        </Link>
                      )}
                      <div
                        style={{
                          fontSize: 11.5,
                          color: isParticipantOnline ? '#22c55e' : 'var(--text-secondary)',
                          lineHeight: 1.2,
                          marginTop: 1,
                        }}
                      >
                        {activeTypers.length > 0
                          ? 'Typing...'
                          : activeChat.isGroup
                            ? 'Group chat'
                            : formatLastSeen(Boolean(isParticipantOnline), activeChat.participant.lastSeen)}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                    {activeChat.disappearingAfterSeconds && (
                      <span
                        title={`Disappearing messages (${formatDisappearingShort(activeChat.disappearingAfterSeconds)})`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          height: 24,
                          padding: '0 7px',
                          borderRadius: 999,
                          background: 'var(--accent-muted)',
                          color: 'var(--accent)',
                          fontSize: 11,
                          fontWeight: 700,
                          marginRight: 2,
                        }}
                      >
                        <Timer size={11} />
                        <span>{formatDisappearingShort(activeChat.disappearingAfterSeconds)}</span>
                      </span>
                    )}
                    <Link
                      href={`/messages/t/${encodeURIComponent(activeChat.id)}`}
                      onClick={() => setIsOpen(false)}
                      title="Open in full Messages"
                      aria-label="Open in full Messages"
                      className="sp-float-icon-btn"
                    >
                      <Maximize2 size={15} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setIsOpen(false)}
                      title="Minimize Messages"
                      aria-label="Minimize Messages"
                      className="sp-float-icon-btn"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </header>

                {/* Messages Stream */}
                <div
                  ref={scrollContainerRef}
                  style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: '14px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  {hasLoadedThread && hasMore && (
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                      <button
                        type="button"
                        disabled={loadingOlder}
                        onClick={handleLoadOlder}
                        className="btn btn-secondary btn-sm"
                        style={{ borderRadius: 999, gap: 5, fontSize: 12 }}
                      >
                        {loadingOlder ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <ChevronUp size={13} />
                        )}
                        <span>{loadingOlder ? 'Loading...' : 'Older messages'}</span>
                      </button>
                    </div>
                  )}

                  {!hasLoadedThread ? (
                    <ChatSkeleton />
                  ) : threadMessages.length === 0 ? (
                    <div
                      style={{
                        margin: 'auto',
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        fontSize: 13.5,
                        padding: '0 20px',
                      }}
                    >
                      Say hello to <strong style={{ color: 'var(--text-primary)' }}>{activeChat.participant.name}</strong>
                    </div>
                  ) : (
                    threadMessages.map((msg, idx) => {
                      const prev = idx > 0 ? threadMessages[idx - 1] : null;
                      const next = idx < threadMessages.length - 1 ? threadMessages[idx + 1] : null;
                      const groupedPrev =
                        Boolean(prev) &&
                        prev!.senderId === msg.senderId &&
                        new Date(msg.createdAt).getTime() - new Date(prev!.createdAt).getTime() <
                          GROUP_WINDOW_MS;
                      const groupedNext =
                        Boolean(next) &&
                        next!.senderId === msg.senderId &&
                        new Date(next!.createdAt).getTime() - new Date(msg.createdAt).getTime() <
                          GROUP_WINDOW_MS;

                      return (
                        <MessageBubble
                          key={msg.id}
                          message={msg}
                          isOwn={msg.senderId === currentUser.id}
                          showTimestamp={!groupedNext}
                          isGroupedWithPrev={groupedPrev}
                          isGroupedWithNext={groupedNext}
                          showSenderName={activeChat.isGroup}
                          isHighlighted={highlightedMsgId === msg.id}
                          onReply={(m) => {
                            setReplyingTo(m);
                            requestAnimationFrame(() => inputRef.current?.focus());
                          }}
                          onJumpToMessage={handleJumpToMessage}
                          onDelete={(id) => {
                            void deleteMessage(activeChat.id, id).catch(() =>
                              toast('Could not unsend message', 'error'),
                            );
                          }}
                          onRetry={(m) => {
                            void retryMessage(activeChat.id, m.id).catch(() =>
                              toast('Retry failed', 'error'),
                            );
                          }}
                        />
                      );
                    })
                  )}
                  {activeTypers.length > 0 && (
                    <div style={{ display: 'flex', alignItems: 'flex-start', marginTop: 4 }}>
                      <div
                        aria-label="Typing"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '9px 12px',
                          borderRadius: 18,
                          borderBottomLeftRadius: 5,
                          background: 'var(--bubble-other-bg)',
                        }}
                      >
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            style={{
                              width: 5,
                              height: 5,
                              borderRadius: '50%',
                              background: 'var(--text-muted)',
                              animation: `typingDot 1.2s ease-in-out ${i * 160}ms infinite`,
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Hidden device file input */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadImage(file);
                  }}
                  style={{ display: 'none' }}
                  aria-hidden="true"
                />

                {/* Replying-to preview bar */}
                {replyingTo && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '6px 12px',
                      borderTop: '1px solid var(--border)',
                      background: 'var(--bg-surface)',
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        minWidth: 0,
                        flex: 1,
                        borderLeft: '2.5px solid var(--accent)',
                        paddingLeft: 8,
                      }}
                    >
                      <Reply size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                          Replying to{' '}
                          {replyingTo.senderId === currentUser.id
                            ? 'yourself'
                            : replyingTo.senderName || activeChat.participant.name}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {formatChatPreview(replyingTo.content)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyingTo(null)}
                      aria-label="Cancel reply"
                      className="sp-float-icon-btn"
                      style={{ width: 24, height: 24 }}
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                {/* Pending Image Preview */}
                {activePreview && (
                  <div
                    style={{
                      padding: '8px 12px 0',
                      borderTop: replyingTo ? 'none' : '1px solid var(--border)',
                      background: 'var(--bg-base)',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: 68,
                        height: 68,
                        borderRadius: 10,
                        overflow: 'hidden',
                        border: '1px solid var(--border)',
                        background: 'var(--bg-surface)',
                      }}
                    >
                      <img
                        src={activePreview}
                        alt="Attachment preview"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      {isUploading && (
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            background: 'rgba(12,12,13,0.55)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                          }}
                        >
                          <Loader2 size={16} className="animate-spin" />
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={clearPendingMedia}
                        aria-label="Remove attachment"
                        style={{
                          position: 'absolute',
                          top: 3,
                          right: 3,
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          border: 'none',
                          background: 'rgba(12,12,13,0.78)',
                          color: '#fff',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                )}

                {/* Compact Multi-line Pill Message Input with Upward Emoji, Image & GIF */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderTop: activePreview || replyingTo ? 'none' : '1px solid var(--border)',
                    background: 'var(--bg-base)',
                    flexShrink: 0,
                    position: 'relative',
                  }}
                >
                  <form
                    onSubmit={handleSend}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-end',
                      gap: 4,
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border)',
                      borderRadius: 20,
                      padding: '5px 8px 5px 6px',
                    }}
                  >
                    <div style={{ position: 'relative', display: 'inline-flex', marginBottom: 1 }}>
                      <button
                        type="button"
                        onClick={() => setShowQuickEmoji((v) => !v)}
                        aria-label="Emoji picker"
                        aria-expanded={showQuickEmoji}
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: '50%',
                          border: 'none',
                          background: 'transparent',
                          color: showQuickEmoji ? 'var(--accent)' : 'var(--text-secondary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <Smile size={18} />
                      </button>

                      {showQuickEmoji && (
                        <EmojiPickerPopover
                          placement="up"
                          align="left"
                          onSelect={handleInsertEmoji}
                          onClose={() => setShowQuickEmoji(false)}
                        />
                      )}
                    </div>

                    <textarea
                      ref={inputRef}
                      rows={1}
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void submitCurrentMessage();
                        }
                      }}
                      placeholder={activePreview ? 'Add caption...' : 'Message...'}
                      aria-label={`Message ${activeChat.participant.name}`}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        minHeight: 30,
                        maxHeight: 96,
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        resize: 'none',
                        color: 'var(--text-primary)',
                        fontSize: 13.5,
                        lineHeight: '20px',
                        padding: '5px 2px',
                        fontFamily: 'inherit',
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => {
                        setShowQuickEmoji(false);
                        fileInputRef.current?.click();
                      }}
                      disabled={isUploading}
                      aria-label="Send image"
                      title="Send image"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        flexShrink: 0,
                        marginBottom: 1,
                      }}
                    >
                      <ImageIcon size={17} />
                    </button>

                    <div style={{ position: 'relative', display: 'inline-flex', marginBottom: 1 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowQuickEmoji(false);
                          setShowGifPicker((v) => !v);
                        }}
                        disabled={isUploading || isSending}
                        aria-label="Send GIF"
                        aria-expanded={showGifPicker}
                        title="Send GIF"
                        style={{
                          height: 28,
                          padding: '0 3px',
                          border: 'none',
                          background: 'transparent',
                          color: showGifPicker ? 'var(--accent)' : 'var(--text-secondary)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}
                      >
                        <span className="composer-gif-icon">GIF</span>
                      </button>

                      {showGifPicker && (
                        <GifPickerModal
                          mode="popover"
                          onSelect={handleSelectGif}
                          onClose={() => setShowGifPicker(false)}
                        />
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={!canSend}
                      aria-label="Send message"
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        border: 'none',
                        cursor: canSend ? 'pointer' : 'default',
                        background: canSend ? 'var(--cta-bg)' : 'transparent',
                        color: canSend ? 'var(--cta-text)' : 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        marginBottom: 1,
                        transition: 'background 140ms ease, color 140ms ease',
                      }}
                    >
                      <SendHorizontal size={14} />
                    </button>
                  </form>
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </>
  );
}
