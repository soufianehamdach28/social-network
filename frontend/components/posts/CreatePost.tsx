'use client';

import { useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { usePostStore } from '@/store/usePostStore';
import { Avatar } from '../ui/Avatar';
import { Image as ImageIcon, Globe, Users, Lock, X } from 'lucide-react';
import { useToast } from '../ui/Toast';

interface CreatePostProps {
  onPosted?: () => void;
  compact?: boolean;
}

const MAX_CHARS = 500;

export function CreatePost({ onPosted, compact = false }: CreatePostProps) {
  const [content, setContent] = useState('');
  const [showImageInput, setShowImageInput] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [privacy, setPrivacy] = useState<'public' | 'friends' | 'private'>('public');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = useAuthStore((state) => state.user);
  const addPost = usePostStore((state) => state.addPost);
  const { toast } = useToast();

  const remaining = MAX_CHARS - content.length;
  const overLimit = remaining < 0;

  const cyclePrivacy = () => {
    setPrivacy((prev) =>
      prev === 'public' ? 'friends' : prev === 'friends' ? 'private' : 'public',
    );
  };

  const privacyMeta =
    privacy === 'public'
      ? { icon: Globe, label: 'Everyone can see' }
      : privacy === 'friends'
        ? { icon: Users, label: 'Followers only' }
        : { icon: Lock, label: 'Only me' };
  const PrivacyIcon = privacyMeta.icon;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || isSubmitting || overLimit) return;

    setIsSubmitting(true);
    try {
      await addPost(content.trim(), {
        imageUrl: imageUrl.trim() || undefined,
        privacy,
      });
      setContent('');
      setImageUrl('');
      setShowImageInput(false);
      setPrivacy('public');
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
      style={{
        padding: compact ? '4px 0 0' : '14px 16px 12px',
        borderBottom: compact ? 'none' : '1px solid var(--border)',
      }}
    >
      <form onSubmit={handleSubmit}>
        <div style={{ display: 'flex', gap: 12 }}>
          <Avatar
            size="md"
            name={user ? `${user.firstName} ${user.lastName}` : 'User'}
            src={user?.avatarUrl}
          />

          <div style={{ flex: 1, minWidth: 0 }}>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="What would you like to say?"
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

            {showImageInput && (
              <div style={{ marginTop: 8, marginBottom: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Paste an image URL (https://...)"
                    aria-label="Image URL"
                    className="input-field"
                    style={{ height: 36, fontSize: 13 }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl('');
                      setShowImageInput(false);
                    }}
                    aria-label="Remove image URL"
                    className="modal-close"
                  >
                    <X size={16} />
                  </button>
                </div>
                {imageUrl.trim().startsWith('http') && (
                  <div
                    style={{
                      marginTop: 8,
                      borderRadius: 16,
                      overflow: 'hidden',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <img
                      src={imageUrl.trim()}
                      alt="Attachment preview"
                      style={{ width: '100%', maxHeight: 240, objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Audience pill */}
            <div style={{ marginTop: 6, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}>
              <button
                type="button"
                onClick={cyclePrivacy}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--accent)',
                  fontSize: 13,
                  fontWeight: 700,
                  padding: '4px 10px',
                  marginLeft: -10,
                  borderRadius: 'var(--radius-full)',
                  cursor: 'pointer',
                }}
              >
                <PrivacyIcon size={15} />
                <span>{privacyMeta.label}</span>
              </button>
            </div>

            {/* Bottom toolbar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
                <button
                  type="button"
                  onClick={() => setShowImageInput((v) => !v)}
                  aria-label="Attach image URL"
                  title="Attach image URL"
                  className="x-action-btn x-action-reply"
                  style={{ color: 'var(--accent)' }}
                >
                  <span className="x-action-icon">
                    <ImageIcon size={19} />
                  </span>
                </button>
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
                        stroke={overLimit ? 'var(--danger)' : remaining <= 40 ? 'var(--warning)' : 'var(--accent)'}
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
                  disabled={!content.trim() || isSubmitting || overLimit}
                  className={`btn btn-cta btn-sm ${
                    !content.trim() || isSubmitting || overLimit ? 'btn-disabled' : ''
                  }`}
                  style={{ height: 36, padding: '0 18px', fontSize: 15 }}
                >
                  {isSubmitting ? 'Posting...' : 'Post'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
