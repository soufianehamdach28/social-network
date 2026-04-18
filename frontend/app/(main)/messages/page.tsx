'use client';

import { useState, useEffect } from 'react';
import { useChatStore } from '@/store/useChatStore';
import { ChatList } from '@/components/chat/ChatList';
import { ChatWindow } from '@/components/chat/ChatWindow';

export default function MessagesPage() {
  const { chats, fetchChats, isLoading, markAsRead } = useChatStore();
  const [activeChatId, setActiveChatId] = useState<string | null>(null);

  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  const activeChat = chats.find(c => c.id === activeChatId) || null;

  useEffect(() => {
    if (activeChatId && activeChat?.unreadCount) {
      markAsRead(activeChatId);
    }
  }, [activeChatId, activeChat?.unreadCount, markAsRead]);

  return (
    <div style={{ 
      display: 'grid', 
      gridTemplateColumns: '320px 1fr', 
      height: 'calc(100vh - 60px)', // adjust based on topnav/bottomnav if any
      background: 'var(--bg-background)',
      borderRight: '1px solid var(--border)' // align with sidebar layout
    }}>
      {/* Left Pane: Chat List */}
      <div style={{ 
        borderRight: '1px solid var(--border)', 
        background: 'var(--bg-surface)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto'
      }}>
        <div style={{ padding: '24px 16px 16px', borderBottom: '1px solid var(--border)' }}>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            Messages
          </h1>
        </div>
        <ChatList 
          chats={chats} 
          activeChatId={activeChatId} 
          onSelectChat={setActiveChatId} 
        />
      </div>

      {/* Right Pane: Chat Window */}
      <div style={{ background: 'var(--bg-background)', height: '100%', overflow: 'hidden' }}>
        <ChatWindow chat={activeChat} />
      </div>

      {/* Global overrides for this specific page to ensure full height ignoring container padding if necessary */}
      <style jsx global>{`
        main {
          padding: 0 !important;
          height: 100vh;
          overflow: hidden;
        }
      `}</style>
    </div>
  );
}
