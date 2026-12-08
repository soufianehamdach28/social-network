'use client';

import { useState, useRef, useEffect, Fragment } from 'react';
import Link from 'next/link';
import api from '@/lib/axios';
import { Chat, ChatMessage, useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSocketStore } from '@/store/useSocketStore';
import { useE2eeStore } from '@/store/useE2eeStore';
import { Avatar } from '../ui/Avatar';
import {
  MessageBubble,
  formatMediaMessage,
  formatReplyMessage,
  formatChatPreview,
} from './MessageBubble';
import { EncryptionModal } from './EncryptionModal';
import {
  DisappearingModal,
  formatDisappearingShort,
  formatDisappearingFull,
} from './DisappearingModal';
import { ChatSkeleton } from '../skeletons/ChatSkeleton';
import { MessagesIcon } from '../ui/NavIcons';
import { EmojiPickerPopover } from '../posts/EmojiPickerPopover';
import { GifPickerModal } from '../posts/GifPickerModal';
import { useToast } from '../ui/Toast';
import { formatLastSeen } from '@/lib/utils';
import {
  SendHorizontal,
  ArrowLeft,
  Smile,
  Image as ImageIcon,
  X,
  Loader2,
  MoreHorizontal,
  User as UserIcon,
  VolumeX,
  Ban,
  ArrowDown,
  WifiOff,
  ChevronUp,
  Reply,
  Lock,
  ShieldCheck,
  KeyRound,
  Timer,
} from 'lucide-react';

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const GROUP_WINDOW_MS = 3 * 60 * 1000;

interface ChatWindowProps {
  chat: Chat | null;
  onBack?: () => void;
  onNewChat?: () => void;
}

function getDateKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayDivider(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const todayKey = getDateKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = getDateKey(yesterday.toISOString());
  const key = getDateKey(iso);

  if (key === todayKey) return 'Today';
  if (key === yesterdayKey) return 'Yesterday';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

function TypingBubble() {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', marginTop: 4, marginBottom: 8 }}>
      <div
        aria-label="Typing"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '10px 14px',
          borderRadius: 20,
          borderBottomLeftRadius: 5,
          background: 'var(--bubble-other-bg)',
        }}
      >
        {[0, 1, 2].map((idx) => (
          <span
            key={idx}
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: 'var(--text-muted)',
              animation: `typingDot 1.2s ease-in-out ${idx * 160}ms infinite`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function ChatWindow({ chat, onBack, onNewChat }: ChatWindowProps) {
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [encryptionModalOpen, setEncryptionModalOpen] = useState(false);
  const [disappearingModalOpen, setDisappearingModalOpen] = useState(false);
  const [pendingMediaUrl, setPendingMediaUrl] = useState('');
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [unreadBelowCount, setUnreadBelowCount] = useState(0);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);
  const [, setPresenceTick] = useState(0);

  const currentUser = useAuthStore((state) => state.user);
  const {
    messages: allMessages,
    hasMoreMessages,
    isLoadingOlder,
    fetchMessages,
    fetchOlderMessages,
    fetchChats,
    sendMessage,
    retryMessage,
    deleteMessage,
    markAsRead,
    pruneExpiredMessages,
  } = useChatStore();
  const {
    isConnected,
    onlineUserIds,
    joinConversation,
    leaveConversation,
    emitTypingStart,
    emitTypingStop,
    typingUsers,
  } = useSocketStore();
  const { toast } = useToast();
  const e2eeStatus = useE2eeStore((s) => s.status);
  const peerKeys = useE2eeStore((s) => s.peerKeys);
  const fetchPeerKey = useE2eeStore((s) => s.fetchPeerKey);

  const peerKeyEntry =
    chat && !chat.isGroup && chat.participant.id ? peerKeys[chat.participant.id] : undefined;
  const isE2eeActive = Boolean(!chat?.isGroup && e2eeStatus === 'ready' && peerKeyEntry?.hasKey);

  useEffect(() => {
    if (chat && !chat.isGroup && chat.participant.id && chat.participant.id !== 'unknown') {
      void fetchPeerKey(chat.participant.id);
    }
  }, [chat?.id, chat?.isGroup, chat?.participant.id, fetchPeerKey]);

  const hasLoadedMessages = chat ? Object.prototype.hasOwnProperty.call(allMessages, chat.id) : false;
  const messages = chat ? allMessages[chat.id] || [] : [];
  const hasMore = chat ? Boolean(hasMoreMessages[chat.id]) : false;
  const loadingOlder = chat ? Boolean(isLoadingOlder[chat.id]) : false;
  const activeTypers = chat
    ? (typingUsers[chat.id] || []).filter((id) => id !== currentUser?.id)
    : [];

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const prevChatIdRef = useRef<string | null>(null);
  const prevMsgCountRef = useRef(0);
  const isNearBottomRef = useRef(true);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Re-evaluate relative "Active X minutes ago" every 30s & prune expired disappearing messages every 10s
  useEffect(() => {
    const presenceId = setInterval(() => setPresenceTick((t) => t + 1), 30_000);
    const expiryId = setInterval(() => pruneExpiredMessages(), 10_000);
    return () => {
      clearInterval(presenceId);
      clearInterval(expiryId);
    };
  }, [pruneExpiredMessages]);

  // Close header overflow menu on outside click
  useEffect(() => {
    if (!showHeaderMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowHeaderMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showHeaderMenu]);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [inputValue]);

  const clearPendingMedia = () => {
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl('');
    setPendingMediaUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Load messages when switching conversations
  useEffect(() => {
    if (!chat?.id) return;
    setShowEmoji(false);
    setShowGifPicker(false);
    setShowHeaderMenu(false);
    setShowScrollDown(false);
    setUnreadBelowCount(0);
    setReplyingTo(null);
    setHighlightedMsgId(null);
    isNearBottomRef.current = true;
    clearPendingMedia();
    void fetchMessages(chat.id).then(() => {
      void markAsRead(chat.id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?.id, fetchMessages, markAsRead]);

  // Join Socket.IO room whenever chat OR connection status becomes ready
  useEffect(() => {
    if (!chat?.id || !isConnected) return;
    joinConversation(chat.id);
    return () => {
      leaveConversation(chat.id);
    };
  }, [chat?.id, isConnected, joinConversation, leaveConversation]);

  // Smart scroll: jump on thread switch; only smooth-scroll on new tail messages if user is near bottom or sent it
  useEffect(() => {
    if (!chat?.id || !hasLoadedMessages) return;
    const switched = prevChatIdRef.current !== chat.id;
    const prevCount = prevMsgCountRef.current;
    prevChatIdRef.current = chat.id;
    prevMsgCountRef.current = messages.length;

    if (switched) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      return;
    }

    const addedCount = messages.length - prevCount;
    if (addedCount <= 0) return;

    const lastMsg = messages[messages.length - 1];
    const sentByMe = lastMsg?.senderId === currentUser?.id;

    if (sentByMe || isNearBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setUnreadBelowCount(0);
    } else if (addedCount > 0 && addedCount <= 5) {
      setUnreadBelowCount((n) => n + addedCount);
    }
  }, [chat?.id, hasLoadedMessages, messages, currentUser?.id]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distFromBottom < 140;
    isNearBottomRef.current = nearBottom;
    setShowScrollDown(!nearBottom);
    if (nearBottom && unreadBelowCount > 0) {
      setUnreadBelowCount(0);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    setUnreadBelowCount(0);
    setShowScrollDown(false);
    isNearBottomRef.current = true;
  };

  const handleLoadOlder = async () => {
    if (!chat?.id || loadingOlder || !hasMore) return;
    const el = scrollContainerRef.current;
    const prevScrollHeight = el?.scrollHeight || 0;
    await fetchOlderMessages(chat.id);
    if (el) {
      requestAnimationFrame(() => {
        const diff = el.scrollHeight - prevScrollHeight;
        if (diff > 0) el.scrollTop += diff;
      });
    }
  };

  if (!chat || !currentUser) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          background: 'var(--bg-base)',
          padding: 32,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            color: 'var(--text-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 18,
          }}
        >
          <MessagesIcon size={30} />
        </div>
        <h2
          style={{
            fontSize: 21,
            fontWeight: 800,
            color: 'var(--text-primary)',
            margin: '0 0 8px',
            letterSpacing: '-0.02em',
          }}
        >
          Your messages
        </h2>
        <p style={{ margin: '0 0 20px', color: 'var(--text-secondary)', maxWidth: 320, fontSize: 14 }}>
          Select a conversation on the left or start a new private message.
        </p>
        {onNewChat && (
          <button type="button" onClick={onNewChat} className="btn btn-cta btn-md">
            Send message
          </button>
        )}
      </div>
    );
  }

  const isOnline =
    !chat.isGroup &&
    (chat.participant.isOnline || onlineUserIds.includes(chat.participant.id));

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadImage(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          void uploadImage(file);
          return;
        }
      }
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    if (!el) {
      setInputValue((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? inputValue.length;
    const end = el.selectionEnd ?? inputValue.length;
    const next = inputValue.slice(0, start) + emoji + inputValue.slice(end);
    setInputValue(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + emoji.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleSelectGif = async (gifUrl: string) => {
    setShowGifPicker(false);
    if (isSending) return;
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
                  : activeReply.senderName || chat.participant.name,
              excerpt: formatChatPreview(activeReply.content),
            },
            mediaPayload,
          )
        : mediaPayload;
      await sendMessage(chat.id, finalPayload);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to send GIF';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleInputChange = (value: string) => {
    setInputValue(value);
    emitTypingStart(chat.id);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStop(chat.id);
    }, 1500);
  };

  const canSend =
    (Boolean(inputValue.trim()) || Boolean(pendingMediaUrl)) && !isSending && !isUploading;

  const submitCurrentMessage = async () => {
    if (!canSend) return;

    const basePayload = pendingMediaUrl
      ? formatMediaMessage(pendingMediaUrl, inputValue)
      : inputValue.trim();

    const activeReply = replyingTo;
    const payload = activeReply
      ? formatReplyMessage(
          {
            id: activeReply.id,
            senderName:
              activeReply.senderId === currentUser.id
                ? 'You'
                : activeReply.senderName || chat.participant.name,
            excerpt: formatChatPreview(activeReply.content),
          },
          basePayload,
        )
      : basePayload;

    setInputValue('');
    setReplyingTo(null);
    clearPendingMedia();
    setShowEmoji(false);
    emitTypingStop(chat.id);
    setIsSending(true);

    try {
      await sendMessage(chat.id, payload);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to send message';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleReplySelect = (msg: ChatMessage) => {
    setReplyingTo(msg);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleJumpToMessage = (messageId: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-message-id="${messageId}"]`);
    if (!target) {
      toast('Original message is further up — click "Load older messages".', 'info');
      return;
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMsgId(messageId);
    setTimeout(() => {
      setHighlightedMsgId((cur) => (cur === messageId ? null : cur));
    }, 1500);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    void submitCurrentMessage();
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && replyingTo) {
      e.preventDefault();
      e.stopPropagation();
      setReplyingTo(null);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitCurrentMessage();
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      await deleteMessage(chat.id, messageId);
      toast('Message unsent', 'info');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not unsend message';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    }
  };

  const handleRetryMessage = async (msg: ChatMessage) => {
    try {
      await retryMessage(chat.id, msg.id);
    } catch (err: any) {
      const msgText = err?.response?.data?.message || 'Retry failed';
      toast(Array.isArray(msgText) ? msgText[0] : String(msgText), 'error');
    }
  };

  const handleMuteUser = async () => {
    setShowHeaderMenu(false);
    try {
      await api.post(`/users/${chat.participant.id}/mute`);
      toast(`Muted ${chat.participant.name}`, 'info');
    } catch {
      toast('Could not mute user', 'error');
    }
  };

  const handleBlockUser = async () => {
    setShowHeaderMenu(false);
    try {
      await api.post(`/users/${chat.participant.id}/block`);
      toast(`Blocked ${chat.participant.name}`, 'info');
      void fetchChats({ force: true });
      onBack?.();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not block user';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    }
  };

  const activePreview = localPreviewUrl || pendingMediaUrl;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: 'var(--bg-base)',
        position: 'relative',
      }}
    >
      {/* Hidden device image picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        style={{ display: 'none' }}
        aria-hidden="true"
      />

      {/* Sticky Glass Thread Header */}
      <header className="x-sticky-header">
        <div className="x-header-bar" style={{ justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="modal-close x-messages-back"
                aria-label="Back to conversations"
              >
                <ArrowLeft size={19} />
              </button>
            )}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <Avatar size="sm" name={chat.participant.name} src={chat.participant.avatarUrl} />
              {isOnline && (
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
              {chat.isGroup ? (
                <div
                  style={{
                    fontSize: 15.5,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {chat.participant.name}
                </div>
              ) : (
                <Link
                  href={`/profile/${chat.participant.id}`}
                  style={{
                    display: 'block',
                    fontSize: 15.5,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    textDecoration: 'none',
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {chat.participant.name}
                </Link>
              )}
              <div
                style={{
                  fontSize: 12,
                  color:
                    activeTypers.length > 0
                      ? 'var(--accent)'
                      : isOnline
                        ? '#22c55e'
                        : 'var(--text-secondary)',
                  lineHeight: 1.2,
                  marginTop: 2,
                }}
              >
                {activeTypers.length > 0
                  ? 'Typing...'
                  : chat.isGroup
                    ? 'Group conversation'
                    : formatLastSeen(Boolean(isOnline), chat.participant.lastSeen)}
              </div>
            </div>
          </div>

          {/* Thread actions: Disappearing timer pill + E2EE Lock badge + Overflow menu */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            {chat.disappearingAfterSeconds && (
              <button
                type="button"
                onClick={() => setDisappearingModalOpen(true)}
                title={`Disappearing messages: ${formatDisappearingFull(chat.disappearingAfterSeconds)}`}
                aria-label="Disappearing messages timer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  height: 30,
                  padding: '0 9px',
                  borderRadius: 999,
                  border: '1px solid var(--border)',
                  background: 'var(--accent-muted)',
                  color: 'var(--accent)',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                <Timer size={12} />
                <span>{formatDisappearingShort(chat.disappearingAfterSeconds)}</span>
              </button>
            )}

            {!chat.isGroup && (
              <button
                type="button"
                onClick={() => setEncryptionModalOpen(true)}
                title={
                  isE2eeActive
                    ? 'End-to-end encrypted — view safety number'
                    : e2eeStatus === 'needs_recovery'
                      ? 'Unlock encrypted messages'
                      : 'Encryption info'
                }
                aria-label="Encryption status and safety number"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  height: 30,
                  padding: '0 10px',
                  borderRadius: 999,
                  border: '1px solid var(--border)',
                  background: isE2eeActive
                    ? 'var(--bg-surface)'
                    : e2eeStatus === 'needs_recovery'
                      ? 'var(--accent-muted)'
                      : 'transparent',
                  color:
                    e2eeStatus === 'needs_recovery'
                      ? 'var(--accent)'
                      : isE2eeActive
                        ? 'var(--text-primary)'
                        : 'var(--text-muted)',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {e2eeStatus === 'needs_recovery' ? (
                  <>
                    <KeyRound size={12} />
                    <span>Unlock</span>
                  </>
                ) : isE2eeActive ? (
                  <>
                    <Lock size={12} style={{ color: 'var(--accent)' }} />
                    <span>E2EE</span>
                  </>
                ) : (
                  <Lock size={12} />
                )}
              </button>
            )}

            <div ref={menuRef} style={{ position: 'relative', flexShrink: 0 }}>
              <button
                type="button"
                onClick={() => setShowHeaderMenu((v) => !v)}
                className="modal-close"
                aria-label="Conversation options"
                aria-expanded={showHeaderMenu}
              >
                <MoreHorizontal size={18} />
              </button>

              {showHeaderMenu && (
                <div
                  role="menu"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    width: 224,
                    background: 'var(--bg-base)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 14,
                    boxShadow: 'var(--shadow-lg)',
                    padding: 6,
                    zIndex: 60,
                    animation: 'scaleIn 120ms ease-out',
                  }}
                >
                  {!chat.isGroup && (
                    <Link
                      href={`/profile/${chat.participant.id}`}
                      role="menuitem"
                      onClick={() => setShowHeaderMenu(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '9px 10px',
                        borderRadius: 10,
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        textDecoration: 'none',
                      }}
                    >
                      <UserIcon size={15} />
                      <span>View profile</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderMenu(false);
                      setDisappearingModalOpen(true);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '9px 10px',
                      borderRadius: 10,
                      border: 'none',
                      background: 'transparent',
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                      <Timer size={15} />
                      <span>Disappearing</span>
                    </span>
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 700,
                        color: chat.disappearingAfterSeconds ? 'var(--accent)' : 'var(--text-muted)',
                      }}
                    >
                      {formatDisappearingShort(chat.disappearingAfterSeconds) || 'Off'}
                    </span>
                  </button>
                  {!chat.isGroup && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowHeaderMenu(false);
                          setEncryptionModalOpen(true);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '9px 10px',
                          borderRadius: 10,
                          border: 'none',
                          background: 'transparent',
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          textAlign: 'left',
                        }}
                      >
                        <ShieldCheck size={15} />
                        <span>Encryption &amp; PIN</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleMuteUser}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '9px 10px',
                          borderRadius: 10,
                          border: 'none',
                          background: 'transparent',
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          textAlign: 'left',
                        }}
                      >
                        <VolumeX size={15} />
                        <span>Mute notifications</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleBlockUser}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '9px 10px',
                          borderRadius: 10,
                          border: 'none',
                          background: 'transparent',
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: 'var(--danger, #dc2626)',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          textAlign: 'left',
                        }}
                      >
                        <Ban size={15} />
                        <span>Block user</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* New-device key recovery banner */}
        {!chat.isGroup && e2eeStatus === 'needs_recovery' && (
          <button
            type="button"
            onClick={() => setEncryptionModalOpen(true)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '7px 14px',
              background: 'var(--accent-muted)',
              border: 'none',
              borderTop: '1px solid var(--border)',
              fontSize: 12.5,
              fontWeight: 600,
              color: 'var(--accent)',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            <KeyRound size={13} />
            <span>Encrypted history is locked on this browser — Enter recovery PIN</span>
          </button>
        )}

        {/* Subtle disconnect notice */}
        {!isConnected && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '5px 12px',
              background: 'var(--bg-surface)',
              borderTop: '1px solid var(--border)',
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            <WifiOff size={12} />
            <span>Reconnecting to live chat...</span>
          </div>
        )}
      </header>

      {/* Messages Stream */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '18px 16px',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {hasLoadedMessages && !hasMore && isE2eeActive && (
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
            <button
              type="button"
              onClick={() => setEncryptionModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
                fontSize: 12,
                cursor: 'pointer',
                fontFamily: 'inherit',
                maxWidth: 380,
                textAlign: 'center',
              }}
            >
              <Lock size={12} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <span>Messages are end-to-end encrypted. Tap to verify safety number.</span>
            </button>
          </div>
        )}

        {hasLoadedMessages && !hasMore && chat.disappearingAfterSeconds && (
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <button
              type="button"
              onClick={() => setDisappearingModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--accent-muted)',
                color: 'var(--accent)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              <Timer size={12} />
              <span>
                Disappearing messages on ({formatDisappearingFull(chat.disappearingAfterSeconds)})
              </span>
            </button>
          </div>
        )}

        {hasLoadedMessages && hasMore && (
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}>
            <button
              type="button"
              disabled={loadingOlder}
              onClick={handleLoadOlder}
              className="btn btn-secondary btn-sm"
              style={{ borderRadius: 999, gap: 6 }}
            >
              {loadingOlder ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <ChevronUp size={14} />
              )}
              <span>{loadingOlder ? 'Loading...' : 'Load older messages'}</span>
            </button>
          </div>
        )}

        {!hasLoadedMessages ? (
          <ChatSkeleton />
        ) : messages.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--text-secondary)',
              marginTop: 'auto',
              marginBottom: 'auto',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
              padding: 24,
            }}
          >
            <Avatar size="lg" name={chat.participant.name} src={chat.participant.avatarUrl} />
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
                {chat.participant.name}
              </div>
              <div style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                Say hello to start the conversation.
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const prev = idx > 0 ? messages[idx - 1] : null;
            const next = idx < messages.length - 1 ? messages[idx + 1] : null;
            const currentDay = getDateKey(msg.createdAt);
            const showDateDivider = !prev || getDateKey(prev.createdAt) !== currentDay;

            const isGroupedWithPrev =
              !showDateDivider &&
              Boolean(prev) &&
              prev!.senderId === msg.senderId &&
              new Date(msg.createdAt).getTime() - new Date(prev!.createdAt).getTime() <
                GROUP_WINDOW_MS;

            const nextIsSameDay = next ? getDateKey(next.createdAt) === currentDay : false;
            const isGroupedWithNext =
              nextIsSameDay &&
              Boolean(next) &&
              next!.senderId === msg.senderId &&
              new Date(next!.createdAt).getTime() - new Date(msg.createdAt).getTime() <
                GROUP_WINDOW_MS;

            return (
              <Fragment key={msg.id}>
                {showDateDivider && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      margin: idx === 0 ? '4px 0 14px' : '16px 0 12px',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                        background: 'var(--bg-surface)',
                        border: '1px solid var(--border)',
                        padding: '3px 11px',
                        borderRadius: 999,
                      }}
                    >
                      {formatDayDivider(msg.createdAt)}
                    </span>
                  </div>
                )}

                <MessageBubble
                  message={msg}
                  isOwn={msg.senderId === currentUser.id}
                  showTimestamp={!isGroupedWithNext}
                  isGroupedWithPrev={isGroupedWithPrev}
                  isGroupedWithNext={isGroupedWithNext}
                  showSenderName={chat.isGroup}
                  isHighlighted={highlightedMsgId === msg.id}
                  onReply={handleReplySelect}
                  onJumpToMessage={handleJumpToMessage}
                  onDelete={handleDeleteMessage}
                  onRetry={handleRetryMessage}
                />
              </Fragment>
            );
          })
        )}

        {activeTypers.length > 0 && <TypingBubble />}
        <div ref={messagesEndRef} />
      </div>

      {/* Floating Scroll-to-Bottom Pill */}
      {showScrollDown && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="Scroll to latest messages"
          style={{
            position: 'absolute',
            right: 18,
            bottom: activePreview ? 174 : 78,
            height: 34,
            padding: unreadBelowCount > 0 ? '0 12px' : '0 9px',
            borderRadius: 999,
            border: '1px solid var(--border-strong)',
            background: 'color-mix(in srgb, var(--bg-base) 92%, transparent)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            color: unreadBelowCount > 0 ? 'var(--accent)' : 'var(--text-primary)',
            boxShadow: 'var(--shadow-md)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            zIndex: 25,
            fontFamily: 'inherit',
          }}
        >
          <ArrowDown size={15} />
          {unreadBelowCount > 0 && (
            <span>
              {unreadBelowCount} new {unreadBelowCount === 1 ? 'message' : 'messages'}
            </span>
          )}
        </button>
      )}

      {/* Replying-to preview bar */}
      {replyingTo && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 14px',
            borderTop: '1px solid var(--border)',
            background: 'var(--bg-surface)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              minWidth: 0,
              flex: 1,
              borderLeft: '2.5px solid var(--accent)',
              paddingLeft: 9,
            }}
          >
            <Reply size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                Replying to{' '}
                {replyingTo.senderId === currentUser.id
                  ? 'yourself'
                  : replyingTo.senderName || chat.participant.name}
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
                {formatChatPreview(replyingTo.content)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReplyingTo(null)}
            aria-label="Cancel reply"
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              border: 'none',
              background: 'transparent',
              color: 'var(--text-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* Pending Image Attachment Preview */}
      {activePreview && (
        <div
          style={{
            padding: '10px 14px 0',
            borderTop: replyingTo ? 'none' : '1px solid var(--border)',
            background: 'var(--bg-base)',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: 84,
              height: 84,
              borderRadius: 12,
              overflow: 'hidden',
              border: '1px solid var(--border)',
              background: 'var(--bg-surface)',
            }}
          >
            <img
              src={activePreview}
              alt="Image attachment preview"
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
                <Loader2 size={18} className="animate-spin" />
              </div>
            )}
            <button
              type="button"
              onClick={clearPendingMedia}
              aria-label="Remove attachment"
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                width: 22,
                height: 22,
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
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Multi-line Auto-Growing Pill Composer with Emoji, GIF & Image */}
      <div
        style={{
          padding: '10px 14px',
          borderTop: activePreview || replyingTo ? 'none' : '1px solid var(--border)',
          background: 'var(--bg-base)',
          position: 'relative',
        }}
      >
        <form
          onSubmit={handleSend}
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 6,
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            borderRadius: 22,
            padding: '6px 10px 6px 8px',
          }}
        >
          {/* Upward-Floating Emoji Picker Trigger */}
          <div style={{ position: 'relative', display: 'inline-flex', marginBottom: 1 }}>
            <button
              type="button"
              onClick={() => setShowEmoji((v) => !v)}
              aria-label="Emoji picker"
              aria-expanded={showEmoji}
              title="Emoji"
              style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                border: 'none',
                background: 'transparent',
                color: showEmoji ? 'var(--accent)' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Smile size={19} />
            </button>

            {showEmoji && (
              <EmojiPickerPopover
                placement="up"
                align="left"
                onSelect={handleInsertEmoji}
                onClose={() => setShowEmoji(false)}
              />
            )}
          </div>

          <textarea
            ref={textareaRef}
            rows={1}
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            onPaste={handlePaste}
            placeholder={activePreview ? 'Add a caption...' : 'Message... (Shift+Enter for new line)'}
            aria-label={`Message ${chat.participant.name}`}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 32,
              maxHeight: 120,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              resize: 'none',
              color: 'var(--text-primary)',
              fontSize: 14.5,
              lineHeight: '22px',
              padding: '5px 2px',
              fontFamily: 'inherit',
            }}
          />

          {/* Device Image Picker */}
          <button
            type="button"
            onClick={() => {
              setShowEmoji(false);
              fileInputRef.current?.click();
            }}
            disabled={isUploading}
            aria-label="Send image from device"
            title="Send image"
            style={{
              width: 30,
              height: 30,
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
            <ImageIcon size={19} />
          </button>

          {/* GIF Picker */}
          <div style={{ position: 'relative', display: 'inline-flex', marginBottom: 1 }}>
            <button
              type="button"
              onClick={() => {
                setShowEmoji(false);
                setShowGifPicker((v) => !v);
              }}
              disabled={isUploading || isSending}
              aria-label="Send a GIF"
              aria-expanded={showGifPicker}
              title="Send GIF"
              style={{
                height: 30,
                padding: '0 4px',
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

          {/* Send */}
          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              border: 'none',
              cursor: canSend ? 'pointer' : 'default',
              background: canSend ? 'var(--cta-bg)' : 'transparent',
              color: canSend ? 'var(--cta-text)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'background 140ms ease, color 140ms ease',
            }}
          >
            <SendHorizontal size={16} />
          </button>
        </form>
      </div>
      <DisappearingModal
        open={disappearingModalOpen}
        onClose={() => setDisappearingModalOpen(false)}
        chatId={chat.id}
        currentSeconds={chat.disappearingAfterSeconds}
      />

      {!chat.isGroup && (
        <EncryptionModal
          open={encryptionModalOpen}
          onClose={() => setEncryptionModalOpen(false)}
          peer={{ id: chat.participant.id, name: chat.participant.name }}
          initialView={e2eeStatus === 'needs_recovery' ? 'backup' : 'security'}
        />
      )}
    </div>
  );
}
