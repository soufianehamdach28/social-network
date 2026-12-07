'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useSocketStore } from '@/store/useSocketStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useChatStore } from '@/store/useChatStore';
import { useE2eeStore } from '@/store/useE2eeStore';
import { isEncryptedEnvelope } from '@/lib/e2ee';
import { formatChatPreview } from '../chat/MessageBubble';
import { BrandMark } from './BrandMark';

interface LiveAlert {
  id: string;
  kind: 'message' | 'follow' | 'notification';
  sourceLabel: string;
  title: string;
  body: string;
  href: string;
  avatarUrl?: string;
}

function AlertVisual({ avatarUrl, alt }: { avatarUrl?: string; alt: string }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showUserImage = Boolean(avatarUrl && !imgFailed);

  if (!showUserImage) {
    return (
      <span
        style={{
          width: 38,
          height: 38,
          borderRadius: 11,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <BrandMark size={38} />
      </span>
    );
  }

  return (
    <span
      style={{
        position: 'relative',
        width: 38,
        height: 38,
        flexShrink: 0,
        display: 'inline-flex',
      }}
    >
      <img
        src={avatarUrl}
        alt={alt}
        onError={() => setImgFailed(true)}
        style={{
          width: 38,
          height: 38,
          borderRadius: '50%',
          objectFit: 'cover',
          border: '1px solid var(--border)',
        }}
      />
      <span
        style={{
          position: 'absolute',
          right: -3,
          bottom: -3,
          width: 17,
          height: 17,
          borderRadius: 5,
          background: 'var(--bg-base)',
          padding: 1,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.28)',
        }}
      >
        <BrandMark size={15} />
      </span>
    </span>
  );
}

export function LivePushBridge() {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const chatSocket = useSocketStore((state) => state.chatSocket);
  const notificationsSocket = useSocketStore((state) => state.notificationsSocket);

  const [alerts, setAlerts] = useState<LiveAlert[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = (id: string) => {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  const pushAlert = (alert: LiveAlert) => {
    setAlerts((prev) => {
      const next = [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 3);
      return next;
    });
    const timer = setTimeout(() => dismiss(alert.id), 5200);
    timersRef.current.set(alert.id, timer);
  };

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, []);

  // Live in-app alerts for incoming direct messages (when tab is focused & thread isn't currently open)
  useEffect(() => {
    if (!chatSocket || !currentUserId) return;

    const handleNewMessage = async (message: Record<string, any>) => {
      if (!message?.id || !message?.conversation_id) return;
      if (message.sender_id === currentUserId) return;
      if (useChatStore.getState().activeChatId === message.conversation_id) return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

      const chatMatch = useChatStore
        .getState()
        .chats.find((c) => c.id === message.conversation_id);
      const senderName =
        message.users?.first_last_name || chatMatch?.participant.name || 'New message';
      const senderAvatar =
        message.users?.avatar_url || chatMatch?.participant.avatarUrl || undefined;

      let previewBody = formatChatPreview(message.content || '');
      if (isEncryptedEnvelope(message.content) && message.sender_id) {
        const res = await useE2eeStore
          .getState()
          .decryptFromPeer(message.sender_id, message.content);
        previewBody = res.decryptionFailed ? 'Encrypted message' : formatChatPreview(res.text);
      }

      pushAlert({
        id: `msg-${message.id}`,
        kind: 'message',
        sourceLabel: 'Message',
        title: senderName,
        body: previewBody,
        href: `/messages/t/${encodeURIComponent(message.conversation_id)}`,
        avatarUrl: senderAvatar,
      });
    };

    chatSocket.on('newMessage', handleNewMessage);
    return () => {
      chatSocket.off('newMessage', handleNewMessage);
    };
  }, [chatSocket, currentUserId]);

  // Live in-app alerts for follows, follow requests, replies, likes, and reposts
  useEffect(() => {
    if (!notificationsSocket || !currentUserId) return;

    const handleNotification = (raw: Record<string, any>) => {
      if (!raw?.id || raw.type === 'message') return;
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;

      const actorName = raw.actor?.first_last_name || 'Someone';
      const actorAvatar = raw.actor?.avatar_url || undefined;
      let sourceLabel = 'Activity';
      let body = `${actorName} interacted with you`;
      let href = '/notifications';
      let kind: LiveAlert['kind'] = 'notification';

      if (raw.type === 'follow') {
        sourceLabel = 'New follower';
        body = `${actorName} started following you`;
        href = raw.actor?.id ? `/profile/${raw.actor.id}` : '/notifications';
        kind = 'follow';
      } else if (raw.type === 'follow_request') {
        sourceLabel = 'Follow request';
        body = `${actorName} requested to follow you`;
        href = '/notifications';
        kind = 'follow';
      } else if (raw.type === 'follow_accepted') {
        sourceLabel = 'Follow accepted';
        body = `${actorName} accepted your follow request`;
        href = raw.actor?.id ? `/profile/${raw.actor.id}` : '/notifications';
        kind = 'follow';
      } else if (raw.type === 'comment') {
        sourceLabel = 'Reply';
        body = `${actorName} replied to your post`;
        href = raw.reference_id ? `/post/${raw.reference_id}` : '/notifications';
      } else if (raw.type === 'repost') {
        sourceLabel = 'Repost';
        body = `${actorName} reposted your post`;
        href = raw.reference_id ? `/post/${raw.reference_id}` : '/notifications';
      } else if (raw.type === 'like') {
        sourceLabel = 'Like';
        body = `${actorName} liked your post`;
        href = raw.reference_id ? `/post/${raw.reference_id}` : '/notifications';
      }

      pushAlert({
        id: `notif-${raw.id}`,
        kind,
        sourceLabel,
        title: actorName,
        body,
        href,
        avatarUrl: actorAvatar,
      });
    };

    notificationsSocket.on('notification', handleNotification);
    return () => {
      notificationsSocket.off('notification', handleNotification);
    };
  }, [notificationsSocket, currentUserId]);

  if (alerts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 16,
        right: 16,
        zIndex: 130,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        width: 'min(350px, calc(100vw - 32px))',
        pointerEvents: 'none',
      }}
    >
      {alerts.map((alert) => (
        <div
          key={alert.id}
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '11px 12px',
            borderRadius: 15,
            background: 'color-mix(in srgb, var(--bg-base) 94%, transparent)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--shadow-lg)',
            animation: 'scaleIn 150ms ease-out',
          }}
        >
          <AlertVisual avatarUrl={alert.avatarUrl} alt={alert.title} />

          <Link
            href={alert.href}
            onClick={() => dismiss(alert.id)}
            style={{
              flex: 1,
              minWidth: 0,
              textDecoration: 'none',
            }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.02em',
                color: 'var(--text-muted)',
                marginBottom: 1,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {alert.sourceLabel}
            </div>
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
              {alert.title}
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
              {alert.body}
            </div>
          </Link>

          <button
            type="button"
            onClick={() => dismiss(alert.id)}
            aria-label="Dismiss alert"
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
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
