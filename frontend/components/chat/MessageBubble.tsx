'use client';

import { ChatMessage } from '@/store/useChatStore';

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
}

export function MessageBubble({ message, isOwn }: MessageBubbleProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isOwn ? 'flex-end' : 'flex-start',
        marginBottom: 10,
      }}
    >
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
          wordBreak: 'break-word',
        }}
      >
        {message.content}
      </div>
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
    </div>
  );
}
