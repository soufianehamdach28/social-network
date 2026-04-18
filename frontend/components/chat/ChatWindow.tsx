'use client';

import { useState, useRef, useEffect } from 'react';
import { Chat, useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { MessageBubble } from './MessageBubble';
import { Send, Phone, Video, Info } from 'lucide-react';

interface ChatWindowProps {
  chat: Chat | null;
}

export function ChatWindow({ chat }: ChatWindowProps) {
  const [inputValue, setInputValue] = useState('');
  const currentUser = useAuthStore(state => state.user);
  const { messages: allMessages, fetchMessages, sendMessage } = useChatStore();
  const messages = chat ? (allMessages[chat.id] || []) : [];
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch messages when chat changes
  useEffect(() => {
    if (chat?.id) {
      fetchMessages(chat.id);
    }
  }, [chat?.id, fetchMessages]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!chat || !currentUser) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        background: 'var(--bg-surface)',
        color: 'var(--text-muted)'
      }}>
        <div style={{
          width: 80,
          height: 80,
          borderRadius: '50%',
          background: 'var(--bg-elevated)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 16
        }}>
          <Send size={40} color="var(--text-muted)" />
        </div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--text-primary)', margin: '0 0 8px 0' }}>
          Your Messages
        </h2>
        <p style={{ margin: 0 }}>Select a conversation to start messaging</p>
      </div>
    );
  }

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    
    sendMessage(chat.id, inputValue.trim());
    setInputValue('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-background)' }}>
      {/* Chat Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 24px',
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border)',
        zIndex: 10
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Avatar size="md" name={chat.participant.name} src={chat.participant.avatarUrl} />
          <span style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            {chat.participant.name}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 16, color: 'var(--text-muted)' }}>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}><Phone size={20} /></button>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}><Video size={20} /></button>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}><Info size={20} /></button>
        </div>
      </div>

      {/* Messages Area */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column'
      }}>
        {messages.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', marginTop: 'auto', marginBottom: 'auto' }}>
            Say hi to {chat.participant.name}!
          </div>
        ) : (
          messages.map(msg => (
            <MessageBubble 
              key={msg.id} 
              message={msg} 
              isOwn={msg.senderId === currentUser.id} 
            />
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div style={{
        padding: '16px 24px',
        background: 'var(--bg-surface)',
        borderTop: '1px solid var(--border)'
      }}>
        <form onSubmit={handleSend} style={{
          display: 'flex',
          alignItems: 'center',
          background: 'var(--bg-elevated)',
          borderRadius: 'var(--radius-full)',
          padding: '8px 16px',
          border: '1px solid var(--border)'
        }}>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={`Message ${chat.participant.name}...`}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: '15px'
            }}
          />
          <button 
            type="submit"
            disabled={!inputValue.trim()}
            style={{
              background: 'none',
              border: 'none',
              cursor: inputValue.trim() ? 'pointer' : 'default',
              color: inputValue.trim() ? 'var(--primary)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '4px'
            }}
          >
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
