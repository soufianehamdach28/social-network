'use client';

import { useState, useRef, useEffect } from 'react';
import { Chat, useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useSocketStore } from '@/store/useSocketStore';
import { Avatar } from '../ui/Avatar';
import { MessageBubble } from './MessageBubble';
import { SendHorizontal, Mail, ArrowLeft } from 'lucide-react';

interface ChatWindowProps {
  chat: Chat | null;
  onBack?: () => void;
}

export function ChatWindow({ chat, onBack }: ChatWindowProps) {
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const currentUser = useAuthStore((state) => state.user);
  const { messages: allMessages, fetchMessages, sendMessage } = useChatStore();
  const { joinConversation, leaveConversation, emitTypingStart, emitTypingStop, typingUsers } =
    useSocketStore();

  const messages = chat ? allMessages[chat.id] || [] : [];
  const activeTypers = chat
    ? (typingUsers[chat.id] || []).filter((id) => id !== currentUser?.id)
    : [];

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!chat?.id) return;
    fetchMessages(chat.id);
    joinConversation(chat.id);
    return () => {
      leaveConversation(chat.id);
    };
  }, [chat?.id, fetchMessages, joinConversation, leaveConversation]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  if (!chat || !currentUser) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          background: 'var(--bg-base)',
          padding: 32,
          textAlign: 'center',
        }}
      >
        <Mail size={42} color="var(--text-secondary)" style={{ marginBottom: 16 }} />
        <h2
          style={{
            fontSize: 28,
            fontWeight: 800,
            color: 'var(--text-primary)',
            margin: '0 0 8px',
          }}
        >
          Select a message
        </h2>
        <p style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: 320, fontSize: 15 }}>
          Choose from your existing conversations or start a new one from any profile.
        </p>
      </div>
    );
  }

  const handleInputChange = (value: string) => {
    setInputValue(value);
    emitTypingStart(chat.id);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStop(chat.id);
    }, 1500);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isSending) return;

    setIsSending(true);
    try {
      await sendMessage(chat.id, trimmed);
      setInputValue('');
      emitTypingStop(chat.id);
    } catch (error) {
      console.error('Failed to send message:', error);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-base)' }}>
      {/* Sticky Glass Thread Header */}
      <header className="x-sticky-header">
        <div className="x-header-bar" style={{ justifyContent: 'flex-start', gap: 10 }}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="modal-close x-messages-back"
              aria-label="Back to conversations"
            >
              <ArrowLeft size={19} />
            </button>
          )}
          <Avatar size="sm" name={chat.participant.name} src={chat.participant.avatarUrl} />
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.2 }}>
              {chat.participant.name}
            </div>
            {chat.isGroup && (
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Group conversation</div>
            )}
          </div>
        </div>
      </header>

      {/* Messages Stream */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '20px 16px',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {messages.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--text-secondary)',
              marginTop: 'auto',
              marginBottom: 'auto',
            }}
          >
            Start a conversation with {chat.participant.name}
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isOwn={msg.senderId === currentUser.id}
            />
          ))
        )}
        {activeTypers.length > 0 && (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', padding: '4px 8px' }}>
            Typing...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* X Pill DM Input */}
      <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border)', background: 'var(--bg-base)' }}>
        <form
          onSubmit={handleSend}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--bg-input)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-full)',
            padding: '6px 14px',
          }}
        >
          <input
            type="text"
            value={inputValue}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Start a new message"
            aria-label={`Message ${chat.participant.name}`}
            style={{
              flex: 1,
              height: 32,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--text-primary)',
              fontSize: 15,
            }}
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isSending}
            aria-label="Send message"
            style={{
              background: 'none',
              border: 'none',
              cursor: inputValue.trim() && !isSending ? 'pointer' : 'default',
              color: inputValue.trim() && !isSending ? 'var(--accent)' : 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 4,
            }}
          >
            <SendHorizontal size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
