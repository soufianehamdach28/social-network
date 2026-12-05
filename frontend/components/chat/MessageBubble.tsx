'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Download } from 'lucide-react';
import { ChatMessage } from '@/store/useChatStore';

const MEDIA_PREFIX_REGEX = /^\[media:(https?:\/\/[^\]]+)\](?:\n([\s\S]*))?$/i;
const DIRECT_MEDIA_URL_REGEX =
  /^https?:\/\/[^\s]+(?:\.(?:webp|png|jpe?g|gif)(?:\?[^\s]*)?|\/media\/file\/[a-f0-9-]+\.(?:webp|png|jpg|gif))$/i;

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
  const parsed = parseMediaMessage(content);
  if (!parsed.mediaUrl) return content;
  if (parsed.isGif) return parsed.text ? `GIF · ${parsed.text}` : 'Sent a GIF';
  return parsed.text ? `Photo · ${parsed.text}` : 'Sent a photo';
}

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
}

export function MessageBubble({ message, isOwn }: MessageBubbleProps) {
  const { mediaUrl, isGif, text } = parseMediaMessage(message.content);
  const [lightboxOpen, setLightboxOpen] = useState(false);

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

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isOwn ? 'flex-end' : 'flex-start',
        marginBottom: 10,
      }}
    >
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
            maxWidth: '72%',
            padding: '10px 15px',
            borderRadius: 20,
            borderBottomRightRadius: isOwn ? 4 : 20,
            borderBottomLeftRadius: isOwn ? 20 : 4,
            background: isOwn ? 'var(--bubble-own-bg)' : 'var(--bubble-other-bg)',
            color: isOwn ? 'var(--bubble-own-text)' : 'var(--bubble-other-text)',
            fontSize: 15,
            lineHeight: 1.4,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {text}
        </div>
      )}

      <span
        style={{
          fontSize: 11,
          color: 'var(--text-secondary)',
          marginTop: 4,
          padding: '0 4px',
        }}
      >
        {new Date(message.createdAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}
      </span>

      {/* Instagram-style In-Page Centered Media Lightbox */}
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
            {/* Top-right Controls */}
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

            {/* Centered Media Frame */}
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
