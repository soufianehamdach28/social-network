'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import api from '@/lib/axios';
import { Chat, useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSocketStore } from '@/store/useSocketStore';
import { Avatar } from '../ui/Avatar';
import { MessageBubble, formatMediaMessage } from './MessageBubble';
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
} from 'lucide-react';

const MAX_FILE_SIZE = 8 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

interface ChatWindowProps {
  chat: Chat | null;
  onBack?: () => void;
  onNewChat?: () => void;
}

export function ChatWindow({ chat, onBack, onNewChat }: ChatWindowProps) {
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [pendingMediaUrl, setPendingMediaUrl] = useState('');
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [, setPresenceTick] = useState(0);

  const currentUser = useAuthStore((state) => state.user);
  const { messages: allMessages, fetchMessages, sendMessage, markAsRead } = useChatStore();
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

  const hasLoadedMessages = chat ? Object.prototype.hasOwnProperty.call(allMessages, chat.id) : false;
  const messages = chat ? allMessages[chat.id] || [] : [];
  const activeTypers = chat
    ? (typingUsers[chat.id] || []).filter((id) => id !== currentUser?.id)
    : [];

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const prevChatIdRef = useRef<string | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Re-evaluate relative "Active X minutes ago" every 30s
  useEffect(() => {
    const id = setInterval(() => setPresenceTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  // Clean up object URL on unmount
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

  // Load messages when switching conversations
  useEffect(() => {
    if (!chat?.id) return;
    setShowEmoji(false);
    setShowGifPicker(false);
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

  // Scroll cleanly: instant on thread switch, smooth on new messages
  useEffect(() => {
    if (!chat?.id || !hasLoadedMessages) return;
    const switched = prevChatIdRef.current !== chat.id;
    prevChatIdRef.current = chat.id;
    messagesEndRef.current?.scrollIntoView({ behavior: switched ? 'auto' : 'smooth' });
  }, [chat?.id, hasLoadedMessages, messages.length]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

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
            fontSize: 22,
            fontWeight: 800,
            color: 'var(--text-primary)',
            margin: '0 0 8px',
          }}
        >
          Your messages
        </h2>
        <p style={{ margin: '0 0 20px', color: 'var(--text-secondary)', maxWidth: 320, fontSize: 14.5 }}>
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

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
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
    const el = inputRef.current;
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
    try {
      await sendMessage(chat.id, formatMediaMessage(gifUrl));
    } catch {
      toast('Failed to send GIF', 'error');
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;

    const payload = pendingMediaUrl
      ? formatMediaMessage(pendingMediaUrl, inputValue)
      : inputValue.trim();

    setIsSending(true);
    setShowEmoji(false);
    try {
      await sendMessage(chat.id, payload);
      setInputValue('');
      clearPendingMedia();
      emitTypingStop(chat.id);
    } catch (error) {
      console.error('Failed to send message:', error);
      toast('Failed to send message', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const activePreview = localPreviewUrl || pendingMediaUrl;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-base)' }}>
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
        <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 10 }}>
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
      </header>

      {/* Messages Stream */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px 16px',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {!hasLoadedMessages ? (
          <ChatSkeleton />
        ) : messages.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--text-secondary)',
              marginTop: 'auto',
              marginBottom: 'auto',
              fontSize: 14.5,
            }}
          >
            Start a conversation with <strong style={{ color: 'var(--text-primary)' }}>{chat.participant.name}</strong>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isOwn={msg.senderId === currentUser.id}
            />
          ))
        )}
        {activeTypers.length > 0 && (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 8px' }}>
            Typing...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Pending Image Attachment Preview */}
      {activePreview && (
        <div
          style={{
            padding: '10px 14px 0',
            borderTop: '1px solid var(--border)',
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

      {/* Pill DM Input with Upward Emoji, GIF & Image */}
      <div
        style={{
          padding: '10px 14px',
          borderTop: activePreview ? 'none' : '1px solid var(--border)',
          background: 'var(--bg-base)',
          position: 'relative',
        }}
      >
        <form
          onSubmit={handleSend}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-full)',
            padding: '5px 12px 5px 8px',
          }}
        >
          {/* Upward-Floating Emoji Picker Trigger */}
          <div style={{ position: 'relative', display: 'inline-flex' }}>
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

          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            onPaste={handlePaste}
            placeholder={activePreview ? 'Add a caption...' : 'Message...'}
            aria-label={`Message ${chat.participant.name}`}
            style={{
              flex: 1,
              minWidth: 0,
              height: 32,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: 15,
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
            }}
          >
            <ImageIcon size={19} />
          </button>

          {/* GIF Picker (Instagram-style upward popover) */}
          <div style={{ position: 'relative', display: 'inline-flex' }}>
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
              background: 'none',
              border: 'none',
              cursor: canSend ? 'pointer' : 'default',
              color: canSend ? 'var(--accent)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 4,
              flexShrink: 0,
            }}
          >
            <SendHorizontal size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
