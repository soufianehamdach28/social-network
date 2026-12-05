'use client';

import { useState } from 'react';
import { Chat } from '@/store/useChatStore';
import { useSocketStore } from '@/store/useSocketStore';
import { Avatar } from '../ui/Avatar';
import { formatChatPreview } from './MessageBubble';
import { formatRelativeTime } from '@/lib/utils';

interface ChatListProps {
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
  emptyText?: string;
}

export function ChatList({
  chats,
  activeChatId,
  onSelectChat,
  emptyText = 'No conversations yet.',
}: ChatListProps) {
  const onlineUserIds = useSocketStore((state) => state.onlineUserIds);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (chats.length === 0) {
    return (
      <div
        style={{
          padding: '48px 24px',
          textAlign: 'center',
          color: 'var(--text-secondary)',
          fontSize: 14,
        }}
      >
        {emptyText}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {chats.map((chat) => {
        const isActive = chat.id === activeChatId;
        const isHovered = hoveredId === chat.id;
        const isOnline =
          !chat.isGroup &&
          (chat.participant.isOnline || onlineUserIds.includes(chat.participant.id));

        return (
          <button
            key={chat.id}
            type="button"
            onClick={() => onSelectChat(chat.id)}
            onMouseEnter={() => setHoveredId(chat.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '13px 16px',
              border: 'none',
              borderBottom: '1px solid var(--border)',
              background: isActive
                ? 'var(--bg-surface)'
                : isHovered
                  ? 'var(--bg-hover)'
                  : 'transparent',
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
              fontFamily: 'inherit',
              transition: 'background 140ms ease',
              position: 'relative',
            }}
          >
            {/* Active left accent bar */}
            {isActive && (
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 8,
                  bottom: 8,
                  width: 3,
                  borderRadius: '0 4px 4px 0',
                  background: 'var(--accent)',
                }}
              />
            )}

            {/* Avatar + Online Presence Dot */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <Avatar
                size="md"
                name={chat.participant.name}
                src={chat.participant.avatarUrl}
              />
              {isOnline && (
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
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: 8,
                }}
              >
                <span
                  style={{
                    fontWeight: chat.unreadCount > 0 ? 800 : 600,
                    color: 'var(--text-primary)',
                    fontSize: 15,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    minWidth: 0,
                  }}
                >
                  {chat.participant.name}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    color: chat.unreadCount > 0 ? 'var(--accent)' : 'var(--text-muted)',
                    fontWeight: chat.unreadCount > 0 ? 600 : 400,
                    flexShrink: 0,
                  }}
                >
                  {formatRelativeTime(chat.updatedAt, false)}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 3,
                  minWidth: 0,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    flex: 1,
                    minWidth: 0,
                    fontSize: 13.5,
                    color:
                      chat.unreadCount > 0 && !isActive
                        ? 'var(--text-primary)'
                        : 'var(--text-secondary)',
                    fontWeight: chat.unreadCount > 0 && !isActive ? 600 : 400,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {formatChatPreview(chat.lastMessage)}
                </p>
                {chat.unreadCount > 0 && !isActive && (
                  <span
                    style={{
                      background: 'var(--accent)',
                      color: '#ffffff',
                      fontSize: 11,
                      fontWeight: 700,
                      minWidth: 19,
                      height: 19,
                      padding: '0 6px',
                      borderRadius: 9999,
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
      })}
    </div>
  );
}
