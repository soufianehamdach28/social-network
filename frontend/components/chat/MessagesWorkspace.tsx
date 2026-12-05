'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, SquarePen, X } from 'lucide-react';
import api from '@/lib/axios';
import { useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { ChatList } from '@/components/chat/ChatList';
import { ChatWindow } from '@/components/chat/ChatWindow';
import { ChatListSkeleton, ChatSkeleton } from '@/components/skeletons/ChatSkeleton';
import { Modal } from '@/components/ui/Modal';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/lib/utils';

interface SuggestPerson {
  id: string;
  first_last_name: string;
  avatar_url?: string | null;
}

interface MessagesWorkspaceProps {
  activeChatId: string | null;
}

export function MessagesWorkspace({ activeChatId }: MessagesWorkspaceProps) {
  const router = useRouter();
  const currentUser = useAuthStore((state) => state.user);
  const {
    chats,
    isLoading,
    fetchChats,
    markAsRead,
    setActiveChatId: setStoreActiveChatId,
    createConversation,
  } = useChatStore();

  const [filterQuery, setFilterQuery] = useState('');
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userSuggestions, setUserSuggestions] = useState<SuggestPerson[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [isStartingChat, setIsStartingChat] = useState(false);

  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  // Keep Zustand store synced with the route's active conversation ID
  useEffect(() => {
    setStoreActiveChatId(activeChatId);
    return () => {
      setStoreActiveChatId(null);
    };
  }, [activeChatId, setStoreActiveChatId]);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;

  useEffect(() => {
    if (activeChatId && activeChat?.unreadCount) {
      void markAsRead(activeChatId);
    }
  }, [activeChatId, activeChat?.unreadCount, markAsRead]);

  // Press Escape to exit the active conversation back to /messages (unless a modal/popover handles it)
  useEffect(() => {
    if (!activeChatId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !newChatOpen && !e.defaultPrevented) {
        router.push('/messages');
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [activeChatId, newChatOpen, router]);

  // Ranked user lookup inside the "New message" modal
  useEffect(() => {
    if (!newChatOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setIsSearchingUsers(true);
      try {
        const res = await api.get(`/search/suggest?q=${encodeURIComponent(userSearch.trim())}`);
        if (!active) return;
        const users: SuggestPerson[] = Array.isArray(res.data?.users) ? res.data.users : [];
        setUserSuggestions(users.filter((u) => u.id !== currentUser?.id));
      } catch {
        if (active) setUserSuggestions([]);
      } finally {
        if (active) setIsSearchingUsers(false);
      }
    }, userSearch.trim() ? 180 : 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [newChatOpen, userSearch, currentUser?.id]);

  const filteredChats = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter(
      (c) =>
        c.participant.name.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q),
    );
  }, [chats, filterQuery]);

  const handleSelectChat = (chatId: string) => {
    if (chatId === activeChatId) return;
    router.push(`/messages/t/${encodeURIComponent(chatId)}`);
  };

  const handleCloseChat = () => {
    router.push('/messages');
  };

  const handleStartConversation = async (userId: string) => {
    if (isStartingChat) return;
    setIsStartingChat(true);
    try {
      const convId = await createConversation(userId);
      setNewChatOpen(false);
      setUserSearch('');
      router.push(`/messages/t/${encodeURIComponent(convId)}`);
    } catch (err) {
      console.error('Failed to start conversation:', err);
    } finally {
      setIsStartingChat(false);
    }
  };

  return (
    <>
      <div className="x-messages-grid">
        {/* Left Pane: DM List (hidden on mobile when a thread is open) */}
        <div className={cn('x-messages-list', activeChatId && 'x-messages-list-hidden')}>
          <header className="x-sticky-header">
            <div className="x-header-bar">
              <h1 className="x-header-title">Messages</h1>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                className="modal-close"
                aria-label="New message"
                title="New message"
              >
                <SquarePen size={18} />
              </button>
            </div>

            <div style={{ padding: '0 14px 12px' }}>
              <div className="searchbar" style={{ width: '100%' }}>
                <Search size={16} className="searchbar-icon" />
                <input
                  type="text"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="Search messages"
                  aria-label="Search conversations"
                  className="searchbar-input"
                  style={{ height: 36, fontSize: 13.5 }}
                />
                {filterQuery && (
                  <button
                    type="button"
                    onClick={() => setFilterQuery('')}
                    aria-label="Clear search"
                    className="searchbar-clear"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          </header>

          {isLoading && chats.length === 0 ? (
            <ChatListSkeleton count={7} />
          ) : (
            <ChatList
              chats={filteredChats}
              activeChatId={activeChatId}
              onSelectChat={handleSelectChat}
              emptyText={
                filterQuery
                  ? `No conversations match "${filterQuery}".`
                  : 'No conversations yet. Click the compose icon to start a chat.'
              }
            />
          )}
        </div>

        {/* Right Pane: Active Thread (hidden on mobile when no thread is open) */}
        <div className={cn('x-messages-window', !activeChatId && 'x-messages-window-hidden')}>
          {activeChatId && !activeChat && isLoading ? (
            <div style={{ paddingTop: 56 }}>
              <ChatSkeleton />
            </div>
          ) : (
            <ChatWindow
              chat={activeChat}
              onBack={handleCloseChat}
              onNewChat={() => setNewChatOpen(true)}
            />
          )}
        </div>
      </div>

      {/* New Message Modal */}
      <Modal
        open={newChatOpen}
        onClose={() => {
          setNewChatOpen(false);
          setUserSearch('');
        }}
        title="New message"
        size="sm"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="searchbar" style={{ width: '100%' }}>
            <Search size={16} className="searchbar-icon" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search people..."
              aria-label="Search people to message"
              autoFocus
              className="searchbar-input"
              style={{ height: 38 }}
            />
          </div>

          <div style={{ maxHeight: 300, overflowY: 'auto', margin: '0 -8px' }}>
            {isSearchingUsers && userSuggestions.length === 0 ? (
              <ChatListSkeleton count={4} />
            ) : userSuggestions.length === 0 ? (
              <div
                style={{
                  padding: '28px 16px',
                  textAlign: 'center',
                  color: 'var(--text-secondary)',
                  fontSize: 13.5,
                }}
              >
                No users found.
              </div>
            ) : (
              userSuggestions.map((person) => {
                const handle = `@${(person.first_last_name || 'user')
                  .toLowerCase()
                  .replace(/[^a-z0-9]/g, '')}`;
                return (
                  <button
                    key={person.id}
                    type="button"
                    disabled={isStartingChat}
                    onClick={() => handleStartConversation(person.id)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--text-primary)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    <Avatar
                      size="sm"
                      name={person.first_last_name}
                      src={person.avatar_url || undefined}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {person.first_last_name}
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
                        {handle}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
