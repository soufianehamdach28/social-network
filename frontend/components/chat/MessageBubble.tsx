'use client';

import { ChatMessage } from '@/store/useChatStore';

interface MessageBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
}

export function MessageBubble({ message, isOwn }: MessageBubbleProps) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: isOwn ? 'flex-end' : 'flex-start',
      marginBottom: '12px'
    }}>
      <div style={{
        maxWidth: '75%',
        padding: '10px 14px',
        borderRadius: '16px',
        borderBottomRightRadius: isOwn ? '4px' : '16px',
        borderBottomLeftRadius: isOwn ? '16px' : '4px',
        background: isOwn ? 'var(--primary)' : 'var(--bg-elevated)',
        color: isOwn ? 'white' : 'var(--text-primary)',
        fontSize: '15px',
        lineHeight: 1.5,
        wordBreak: 'break-word',
        boxShadow: 'var(--shadow-sm)',
      }}>
        {message.content}
      </div>
      <span style={{
        fontSize: '11px',
        color: 'var(--text-muted)',
        marginTop: '4px',
        padding: '0 4px'
      }}>
        {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
    </div>
  );
}
