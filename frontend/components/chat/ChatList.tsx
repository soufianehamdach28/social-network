'use client';

import { Chat } from '@/store/useChatStore';
import { Avatar } from '../ui/Avatar';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

interface ChatListProps {
  chats: Chat[];
  activeChatId: string | null;
  onSelectChat: (chatId: string) => void;
}

export function ChatList({ chats, activeChatId, onSelectChat }: ChatListProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {chats.map((chat) => {
        const isActive = chat.id === activeChatId;
        
        return (
          <button
            key={chat.id}
            onClick={() => onSelectChat(chat.id)}
            className={cn('hover:bg-[color:var(--bg-elevated)]')}
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '16px',
              border: 'none',
              borderBottom: '1px solid var(--border)',
              background: isActive ? 'var(--bg-elevated)' : 'transparent',
              cursor: 'pointer',
              textAlign: 'left',
              width: '100%',
              transition: 'background 0.2s',
              position: 'relative'
            }}
          >
            {/* Unread Indicator */}
            {chat.unreadCount > 0 && !isActive && (
              <div style={{
                position: 'absolute',
                left: '6px',
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: 'var(--primary)',
              }} />
            )}

            <Avatar 
              size="md" 
              name={chat.participant.name} 
              src={chat.participant.avatarUrl} 
            />
            
            <div style={{ marginLeft: '12px', flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ 
                  fontWeight: chat.unreadCount > 0 ? 600 : 500, 
                  color: 'var(--text-primary)',
                  fontSize: '15px'
                }}>
                  {chat.participant.name}
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {formatDistanceToNow(new Date(chat.updatedAt), { addSuffix: false })}
                </span>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                <p style={{ 
                  margin: 0, 
                  fontSize: '14px', 
                  color: chat.unreadCount > 0 && !isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontWeight: chat.unreadCount > 0 && !isActive ? 500 : 400,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {chat.lastMessage}
                </p>
                {chat.unreadCount > 0 && !isActive && (
                  <span style={{
                    background: 'var(--primary)',
                    color: 'white',
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 6px',
                    borderRadius: '10px',
                    marginLeft: '8px'
                  }}>
                    {chat.unreadCount}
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
