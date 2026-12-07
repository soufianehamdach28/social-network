'use client';

import { useState, useRef, useEffect } from 'react';
import { Repeat2, Globe, Users, Lock, Smile, Loader2, ChevronDown } from 'lucide-react';
import { Post, usePostStore } from '@/store/usePostStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Modal } from '../ui/Modal';
import { Avatar } from '../ui/Avatar';
import { EmojiPickerPopover } from './EmojiPickerPopover';
import { useToast } from '../ui/Toast';
import { formatRelativeTime } from '@/lib/utils';

type Audience = 'public' | 'friends' | 'private';

const AUDIENCE_OPTIONS: { value: Audience; label: string; Icon: typeof Globe }[] = [
  { value: 'public', label: 'Everyone can see', Icon: Globe },
  { value: 'friends', label: 'Followers only', Icon: Users },
  { value: 'private', label: 'Only me', Icon: Lock },
];

interface RepostModalProps {
  post: Post;
  open: boolean;
  onClose: () => void;
}

export function RepostModal({ post, open, onClose }: RepostModalProps) {
  const currentUser = useAuthStore((state) => state.user);
  const repostPost = usePostStore((state) => state.repostPost);
  const { toast } = useToast();

  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState<Audience>('public');
  const [audienceOpen, setAudienceOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const audienceRef = useRef<HTMLDivElement>(null);

  // If reposting a captionless repost, preview the root original post cleanly
  const previewSource =
    post.repostOf && !post.content.trim()
      ? {
          id: post.repostOf.id,
          userName: post.repostOf.userName,
          userAvatar: post.repostOf.userAvatar,
          content: post.repostOf.content,
          imageUrl: post.repostOf.imageUrl,
          createdAt: post.repostOf.createdAt,
        }
      : {
          id: post.id,
          userName: post.userName,
          userAvatar: post.userAvatar,
          content: post.content,
          imageUrl: post.imageUrl,
          createdAt: post.createdAt,
        };

  const previewHandle = `@${previewSource.userName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`;

  useEffect(() => {
    if (!open) {
      setCaption('');
      setPrivacy('public');
      setAudienceOpen(false);
      setEmojiOpen(false);
      setIsSubmitting(false);
      return;
    }
    const id = setTimeout(() => textareaRef.current?.focus(), 60);
    return () => clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!audienceOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (audienceRef.current && !audienceRef.current.contains(e.target as Node)) {
        setAudienceOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [audienceOpen]);

  const handleInsertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    if (!el) {
      setCaption((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? caption.length;
    const end = el.selectionEnd ?? caption.length;
    const next = caption.slice(0, start) + emoji + caption.slice(end);
    setCaption(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await repostPost(post.id, {
        content: caption.trim() || undefined,
        privacy,
      });
      toast(
        caption.trim() ? 'Reposted with your caption!' : 'Reposted to your timeline!',
        'success',
      );
      onClose();
    } catch (error: any) {
      const msg = error?.response?.data?.message || 'Failed to repost. Please try again.';
      toast(Array.isArray(msg) ? msg[0] : msg, 'error');
      setIsSubmitting(false);
    }
  };

  const selectedAudience =
    AUDIENCE_OPTIONS.find((o) => o.value === privacy) || AUDIENCE_OPTIONS[0];
  const AudienceIcon = selectedAudience.Icon;
  const userFullName = currentUser
    ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
    : 'You';

  return (
    <Modal open={open} onClose={onClose} title="Repost" size="md">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Composer Row */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <Avatar size="md" name={userFullName} src={currentUser?.avatarUrl} />

          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Audience Dropdown */}
            <div ref={audienceRef} style={{ position: 'relative', display: 'inline-block', marginBottom: 8 }}>
              <button
                type="button"
                onClick={() => setAudienceOpen((v) => !v)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 10px',
                  borderRadius: 999,
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-surface)',
                  color: 'var(--accent)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                <AudienceIcon size={13} />
                <span>{selectedAudience.label}</span>
                <ChevronDown size={13} />
              </button>

              {audienceOpen && (
                <div
                  role="menu"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    minWidth: 190,
                    padding: 5,
                    borderRadius: 12,
                    background: 'var(--bg-base)',
                    border: '1px solid var(--border-strong)',
                    boxShadow: 'var(--shadow-lg)',
                    zIndex: 60,
                  }}
                >
                  {AUDIENCE_OPTIONS.map((opt) => {
                    const OptIcon = opt.Icon;
                    const active = opt.value === privacy;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPrivacy(opt.value);
                          setAudienceOpen(false);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 9,
                          padding: '8px 10px',
                          borderRadius: 8,
                          border: 'none',
                          background: active ? 'var(--bg-hover-pill)' : 'transparent',
                          color: active ? 'var(--accent)' : 'var(--text-primary)',
                          fontSize: 13,
                          fontWeight: active ? 700 : 500,
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontFamily: 'inherit',
                        }}
                      >
                        <OptIcon size={14} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <textarea
              ref={textareaRef}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Add your thoughts or leave empty to repost directly..."
              style={{
                width: '100%',
                border: 'none',
                background: 'transparent',
                color: 'var(--text-primary)',
                fontSize: 15,
                lineHeight: 1.5,
                resize: 'none',
                fontFamily: 'inherit',
                padding: 0,
              }}
            />
          </div>
        </div>

        {/* Embedded Original Post Preview */}
        <div
          style={{
            borderRadius: 14,
            border: '1px solid var(--border-strong)',
            background: 'var(--bg-surface)',
            padding: '12px 14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <Avatar size="xs" name={previewSource.userName} src={previewSource.userAvatar} />
            <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              {previewSource.userName}
            </span>
            <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{previewHandle}</span>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              · {formatRelativeTime(previewSource.createdAt, false)}
            </span>
          </div>

          {previewSource.content.trim().length > 0 && (
            <p
              style={{
                margin: 0,
                fontSize: 14,
                lineHeight: 1.48,
                color: 'var(--text-primary)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                display: '-webkit-box',
                WebkitLineClamp: 5,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {previewSource.content}
            </p>
          )}

          {previewSource.imageUrl && (
            <div
              style={{
                marginTop: previewSource.content.trim().length > 0 ? 10 : 4,
                borderRadius: 10,
                overflow: 'hidden',
                border: '1px solid var(--border)',
                maxHeight: 200,
              }}
            >
              <img
                src={previewSource.imageUrl}
                alt="Original post media"
                style={{
                  width: '100%',
                  maxHeight: 200,
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 10,
            borderTop: '1px solid var(--border)',
          }}
        >
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              aria-label="Add emoji"
              title="Add emoji"
              className="btn btn-ghost btn-icon"
              style={{ width: 34, height: 34, color: 'var(--accent)' }}
            >
              <Smile size={18} />
            </button>
            {emojiOpen && (
              <EmojiPickerPopover
                placement="up"
                onSelect={handleInsertEmoji}
                onClose={() => setEmojiOpen(false)}
              />
            )}
            {caption.length > 0 && (
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {caption.length}/2000
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-secondary btn-sm"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`btn btn-cta btn-sm ${isSubmitting ? 'btn-disabled' : ''}`}
              style={{ gap: 6, padding: '0 16px', height: 36 }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Reposting...</span>
                </>
              ) : (
                <>
                  <Repeat2 size={15} />
                  <span>{caption.trim() ? 'Repost with caption' : 'Repost'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
