'use client';

import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { Chat } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSocketStore } from '@/store/useSocketStore';
import { Avatar } from '../ui/Avatar';
import { EmptyState } from '../ui/PagePrimitives';
import { formatChatPreview } from './MessageBubble';
import { formatRelativeTime } from '@/lib/utils';

interface ChatListProps {
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
  emptyTitle?: string;
  emptyText?: string;
  emptyAction?: React.ReactNode;
}

export function ChatList({
  chats,
  activeChatId,
  onSelectChat,
  emptyTitle = 'No conversations',
  emptyText = 'Start a new private message to begin chatting.',
  emptyAction,
}: ChatListProps) {
  const currentUserId = useAuthStore((state) => state.user?.id);
  const onlineUserIds = useSocketStore((state) => state.onlineUserIds);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (chats.length === 0) {
    return (
      <EmptyState
        icon={<MessageCircle size={22} />}
        title={emptyTitle}
        description={emptyText}
        action={emptyAction}
      />
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        padding: '8px 10px 24px',
      }}
    >
      {chats.map((chat) => {
        const isActive = chat.id === activeChatId;
        const isHovered = hoveredId === chat.id;
        const hasUnread = chat.unreadCount > 0 && !isActive;
        const isOnline =
          !chat.isGroup &&
          (chat.participant.isOnline || onlineUserIds.includes(chat.participant.id));
        const preview = formatChatPreview(chat.lastMessage);
        const sentByMe =
          Boolean(currentUserId && chat.lastMessageSenderId === currentUserId) &&
          preview !== 'Start a conversation';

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
              padding: '11px 12px',
              borderRadius: 14,
              border: isActive
                ? '1px solid var(--border-strong)'
                : isHovered
                  ? '1px solid var(--border)'
                  : '1px solid transparent',
              background: isActive
                ? 'var(--bg-surface)'
                : isHovered
                  ? 'var(--bg-hover)'
                  : 'transparent',
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
              fontFamily: 'inherit',
              transition: 'background 140ms ease, border-color 140ms ease',
              position: 'relative',
            }}
          >
            {/* Subtle crimson bar for active or unread conversation */}
            {(isActive || hasUnread) && (
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 3,
                  top: 12,
                  bottom: 12,
                  width: 3,
                  borderRadius: 999,
                  background: 'var(--accent)',
                  opacity: isActive ? 1 : 0.75,
                }}
              />
            )}

            {/* Avatar + Online Presence Dot */}
            <div style={{ position: 'relative', flexShrink: 0, marginLeft: 3 }}>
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
                    fontWeight: hasUnread || isActive ? 700 : 600,
                    color: 'var(--text-primary)',
                    fontSize: 14.5,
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
                    fontSize: 11.5,
                    color: hasUnread ? 'var(--accent)' : 'var(--text-muted)',
                    fontWeight: hasUnread ? 700 : 400,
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
                  marginTop: 2,
                  minWidth: 0,
                }}
              >
                <p
                  style={{
                    margin: 0,
                    flex: 1,
                    minWidth: 0,
                    fontSize: 13,
                    color: hasUnread ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: hasUnread ? 600 : 400,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {sentByMe && (
                    <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>You: </span>
                  )}
                  {preview}
                </p>
                {hasUnread && (
                  <span
                    style={{
                      background: 'var(--accent)',
                      color: '#ffffff',
                      fontSize: 10.5,
                      fontWeight: 700,
                      minWidth: 18,
                      height: 18,
                      padding: '0 5px',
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
