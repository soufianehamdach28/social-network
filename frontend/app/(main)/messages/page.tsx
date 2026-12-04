'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useChatStore } from '@/store/useChatStore';
import { ChatList } from '@/components/chat/ChatList';
import { ChatWindow } from '@/components/chat/ChatWindow';
import { cn } from '@/lib/utils';

function MessagesContent() {
  const searchParams = useSearchParams();
  const initialChatParam = searchParams.get('chat');
  const { chats, fetchChats, markAsRead } = useChatStore();
  const [activeChatId, setActiveChatId] = useState<string | null>(initialChatParam);

  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  useEffect(() => {
    if (initialChatParam) {
      setActiveChatId(initialChatParam);
    }
  }, [initialChatParam]);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;

  useEffect(() => {
    if (activeChatId && activeChat?.unreadCount) {
      markAsRead(activeChatId);
    }
  }, [activeChatId, activeChat?.unreadCount, markAsRead]);

  return (
    <div className="x-messages-grid">
      {/* Left Pane: DM List (hidden on mobile when a thread is open) */}
      <div className={cn('x-messages-list', activeChat && 'x-messages-list-hidden')}>
        <header className="x-sticky-header">
          <div className="x-header-bar">
            <h1 className="x-header-title">Messages</h1>
          </div>
        </header>
        <ChatList chats={chats} activeChatId={activeChatId} onSelectChat={setActiveChatId} />
      </div>

      {/* Right Pane: Active Thread (hidden on mobile when no thread is open) */}
      <div className={cn('x-messages-window', !activeChat && 'x-messages-window-hidden')}>
        <ChatWindow chat={activeChat} onBack={() => setActiveChatId(null)} />
      </div>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div style={{ padding: 24, color: 'var(--text-secondary)' }}>Loading messages...</div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
