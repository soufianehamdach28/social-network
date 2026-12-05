'use client';

import { useState, useRef, useEffect } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { usePostStore } from '@/store/usePostStore';
import api from '@/lib/axios';
import { Avatar } from '../ui/Avatar';
import {
  Image as ImageIcon,
  Smile,
  Globe,
  Users,
  Lock,
  ChevronDown,
  Check,
  X,
  Loader2,
} from 'lucide-react';
import { useToast } from '../ui/Toast';
import { EmojiPickerPopover } from './EmojiPickerPopover';
import { GifPickerModal } from './GifPickerModal';

interface CreatePostProps {
  onPosted?: () => void;
  compact?: boolean;
}

type PrivacyOption = 'public' | 'friends' | 'private';

interface PrivacyMeta {
  value: PrivacyOption;
  label: string;
  description: string;
  icon: typeof Globe;
}

const PRIVACY_OPTIONS: PrivacyMeta[] = [
  {
    value: 'public',
    label: 'Everyone can see',
    description: 'Anyone on Sayplaza can view this post',
    icon: Globe,
  },
  {
    value: 'friends',
    label: 'Followers only',
    description: 'Only people who follow you can see this',
    icon: Users,
  },
  {
    value: 'private',
    label: 'Only me',
    description: 'Only visible to you on your profile',
    icon: Lock,
  },
];

const MAX_CHARS = 500;
const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function CreatePost({ onPosted, compact = false }: CreatePostProps) {
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [localPreviewUrl, setLocalPreviewUrl] = useState('');
  const [mediaIsGif, setMediaIsGif] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [privacy, setPrivacy] = useState<PrivacyOption>('public');
  const [showPrivacyMenu, setShowPrivacyMenu] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const privacyMenuRef = useRef<HTMLDivElement>(null);

  const user = useAuthStore((state) => state.user);
  const addPost = usePostStore((state) => state.addPost);
  const { toast } = useToast();

  // Revoke object URL on cleanup
  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  // Close privacy dropdown on click outside / Escape
  useEffect(() => {
    if (!showPrivacyMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (privacyMenuRef.current && !privacyMenuRef.current.contains(e.target as Node)) {
        setShowPrivacyMenu(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPrivacyMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [showPrivacyMenu]);

  const remaining = MAX_CHARS - content.length;
  const overLimit = remaining < 0;
  const activePrivacy = PRIVACY_OPTIONS.find((p) => p.value === privacy) || PRIVACY_OPTIONS[0];
  const PrivacyIcon = activePrivacy.icon;

  const displayPreview = localPreviewUrl || mediaUrl;
  const canSubmit =
    (Boolean(content.trim()) || Boolean(mediaUrl)) &&
    !isSubmitting &&
    !isUploading &&
    !overLimit;

  const clearMedia = () => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    setLocalPreviewUrl('');
    setMediaUrl('');
    setMediaIsGif(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const uploadFile = async (file: File) => {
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
    setMediaIsGif(file.type === 'image/gif');
    setMediaUrl('');
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await api.post('/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploadedUrl = response.data?.url;
      if (!uploadedUrl) {
        throw new Error('Upload did not return a valid URL');
      }
      setMediaUrl(uploadedUrl);
      if (response.data?.mime_type === 'image/gif') {
        setMediaIsGif(true);
      }
    } catch (error: any) {
      toast(error?.response?.data?.message || 'Failed to upload image', 'error');
      URL.revokeObjectURL(preview);
      setLocalPreviewUrl('');
      setMediaUrl('');
      setMediaIsGif(false);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void uploadFile(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith('image/')) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          void uploadFile(file);
          return;
        }
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void uploadFile(file);
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const next = content.slice(0, start) + emoji + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + emoji.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleSelectGif = (gifUrl: string) => {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
      setLocalPreviewUrl('');
    }
    setMediaUrl(gifUrl);
    setMediaIsGif(true);
    setShowGifPicker(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setIsSubmitting(true);
    try {
      await addPost(content.trim(), {
        imageUrl: mediaUrl || undefined,
        privacy,
      });
      setContent('');
      clearMedia();
      setPrivacy('public');
      setShowEmojiPicker(false);
      setShowGifPicker(false);
      setShowPrivacyMenu(false);
      onPosted?.();
    } catch (error: any) {
      toast(error?.response?.data?.message || 'Failed to publish post', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const progress = Math.min(1, content.length / MAX_CHARS);
  const radius = 10;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      className={isDragging ? 'composer-drop-active' : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
      style={{
        padding: compact ? '4px 0 0' : '14px 16px 12px',
        borderBottom: compact ? 'none' : '1px solid var(--border)',
        position: 'relative',
      }}
    >
      {/* Hidden native gallery/computer file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        style={{ display: 'none' }}
        aria-hidden="true"
      />

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', gap: 12 }}>
          <Avatar
            size="md"
            name={user ? `${user.firstName} ${user.lastName}` : 'User'}
            src={user?.avatarUrl}
          />

          <div style={{ flex: 1, minWidth: 0 }}>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onPaste={handlePaste}
              placeholder="What's happening?"
              aria-label="Create a new post"
              rows={compact ? 4 : 2}
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: 19,
                lineHeight: 1.4,
                fontFamily: 'inherit',
                resize: 'none',
                outline: 'none',
                paddingTop: 6,
              }}
            />

            {/* Media / GIF preview */}
            {displayPreview && (
              <div className="composer-media-preview">
                <img
                  src={displayPreview}
                  alt={mediaIsGif ? 'Selected GIF preview' : 'Selected image preview'}
                />

                {isUploading && (
                  <div className="composer-media-uploading">
                    <Loader2 size={18} className="animate-spin" />
                    <span>Uploading...</span>
                  </div>
                )}

                {mediaIsGif && !isUploading && (
                  <span className="composer-gif-badge">GIF</span>
                )}

                <button
                  type="button"
                  onClick={clearMedia}
                  aria-label="Remove attachment"
                  title="Remove attachment"
                  className="composer-media-remove"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            {/* Audience / Privacy Select Dropdown */}
            <div
              style={{
                marginTop: 6,
                paddingBottom: 10,
                borderBottom: '1px solid var(--border)',
              }}
            >
              <div ref={privacyMenuRef} className="composer-audience-wrap">
                <button
                  type="button"
                  onClick={() => setShowPrivacyMenu((v) => !v)}
                  aria-haspopup="listbox"
                  aria-expanded={showPrivacyMenu}
                  aria-label="Choose who can see this post"
                  className="composer-audience-trigger"
                >
                  <PrivacyIcon size={15} />
                  <span>{activePrivacy.label}</span>
                  <ChevronDown
                    size={14}
                    style={{
                      transition: 'transform 150ms ease',
                      transform: showPrivacyMenu ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                  />
                </button>

                {showPrivacyMenu && (
                  <div
                    className="composer-audience-menu"
                    role="listbox"
                    aria-label="Post audience options"
                  >
                    <div className="composer-audience-header">
                      <span className="composer-audience-title">Who can see this post?</span>
                      <span className="composer-audience-sub">
                        Choose your audience before posting.
                      </span>
                    </div>

                    {PRIVACY_OPTIONS.map((opt) => {
                      const OptIcon = opt.icon;
                      const selected = opt.value === privacy;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            setPrivacy(opt.value);
                            setShowPrivacyMenu(false);
                          }}
                          className={`composer-audience-option ${selected ? 'selected' : ''}`}
                        >
                          <span className="composer-audience-icon">
                            <OptIcon size={16} />
                          </span>
                          <span className="composer-audience-copy">
                            <span className="composer-audience-label">{opt.label}</span>
                            <span className="composer-audience-desc">{opt.description}</span>
                          </span>
                          {selected && (
                            <Check size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* X-style Bottom Toolbar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: 10,
                position: 'relative',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginLeft: -8 }}>
                {/* Upload from Device (Gallery / Computer) */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  aria-label="Add image from device"
                  title="Media (photo or GIF from device)"
                  className="x-action-btn x-action-reply"
                  style={{ color: 'var(--accent)' }}
                >
                  <span className="x-action-icon">
                    <ImageIcon size={19} />
                  </span>
                </button>

                {/* GIF Picker */}
                <button
                  type="button"
                  onClick={() => {
                    setShowEmojiPicker(false);
                    setShowGifPicker(true);
                  }}
                  disabled={isUploading}
                  aria-label="Add a GIF"
                  title="GIF"
                  className="x-action-btn x-action-reply"
                  style={{ color: 'var(--accent)' }}
                >
                  <span className="x-action-icon">
                    <span className="composer-gif-icon">GIF</span>
                  </span>
                </button>

                {/* Emoji Picker */}
                <div style={{ position: 'relative' }}>
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    aria-label="Add emoji"
                    aria-expanded={showEmojiPicker}
                    title="Emoji"
                    className="x-action-btn x-action-reply"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span className="x-action-icon">
                      <Smile size={19} />
                    </span>
                  </button>

                  {showEmojiPicker && (
                    <EmojiPickerPopover
                      onSelect={handleInsertEmoji}
                      onClose={() => setShowEmojiPicker(false)}
                    />
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {content.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {remaining <= 40 && (
                      <span
                        style={{
                          fontSize: 12,
                          color: overLimit ? 'var(--danger)' : 'var(--warning)',
                          fontWeight: 600,
                        }}
                      >
                        {remaining}
                      </span>
                    )}
                    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                      <circle
                        cx="12"
                        cy="12"
                        r={radius}
                        fill="none"
                        stroke="var(--border)"
                        strokeWidth="2.5"
                      />
                      <circle
                        cx="12"
                        cy="12"
                        r={radius}
                        fill="none"
                        stroke={
                          overLimit
                            ? 'var(--danger)'
                            : remaining <= 40
                              ? 'var(--warning)'
                              : 'var(--accent)'
                        }
                        strokeWidth="2.5"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        transform="rotate(-90 12 12)"
                      />
                    </svg>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!canSubmit}
                  className={`btn btn-cta btn-sm ${!canSubmit ? 'btn-disabled' : ''}`}
                  style={{ height: 36, padding: '0 18px', fontSize: 15 }}
                >
                  {isSubmitting ? 'Posting...' : isUploading ? 'Uploading...' : 'Post'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>

      {showGifPicker && (
        <GifPickerModal
          onSelect={handleSelectGif}
          onClose={() => setShowGifPicker(false)}
        />
      )}
    </div>
  );
}
