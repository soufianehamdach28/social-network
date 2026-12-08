'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Search, SquarePen, X, ArrowRight, ShieldCheck, KeyRound } from 'lucide-react';
import api from '@/lib/axios';
import { useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useE2eeStore } from '@/store/useE2eeStore';
import { ChatList } from '@/components/chat/ChatList';
import { ChatWindow } from '@/components/chat/ChatWindow';
import { EncryptionModal } from '@/components/chat/EncryptionModal';
import { ChatListSkeleton, ChatSkeleton } from '@/components/skeletons/ChatSkeleton';
import { FilterPillBar } from '@/components/ui/PagePrimitives';
import { Modal } from '@/components/ui/Modal';
import { Avatar } from '@/components/ui/Avatar';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';

interface SuggestPerson {
  id: string;
  first_last_name: string;
  avatar_url?: string | null;
}

interface MessagesWorkspaceProps {
  activeChatId: string | null;
}

type InboxFilter = 'all' | 'unread';

export function MessagesWorkspace({ activeChatId }: MessagesWorkspaceProps) {
  const router = useRouter();
  const { toast } = useToast();
  const currentUser = useAuthStore((state) => state.user);
  const {
    chats,
    isLoading,
    fetchChats,
    markAsRead,
    setActiveChatId: setStoreActiveChatId,
    createConversation,
  } = useChatStore();

  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');
  const [filterQuery, setFilterQuery] = useState('');
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userSuggestions, setUserSuggestions] = useState<SuggestPerson[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [isStartingChat, setIsStartingChat] = useState(false);
  const [hoveredPersonId, setHoveredPersonId] = useState<string | null>(null);

  const e2eeStatus = useE2eeStore((s) => s.status);
  const hasBackup = useE2eeStore((s) => s.hasBackup);
  const recoveryPromptDismissed = useE2eeStore((s) => s.recoveryPromptDismissed);
  const dismissRecoveryPrompt = useE2eeStore((s) => s.dismissRecoveryPrompt);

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

  const unreadTotal = useMemo(
    () => chats.filter((c) => c.unreadCount > 0 && c.id !== activeChatId).length,
    [chats, activeChatId],
  );

  const filteredChats = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    return chats.filter((c) => {
      if (inboxFilter === 'unread' && !(c.unreadCount > 0 && c.id !== activeChatId)) {
        return false;
      }
      if (!q) return true;
      return (
        c.participant.name.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q)
      );
    });
  }, [chats, filterQuery, inboxFilter, activeChatId]);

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
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not start conversation.';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setIsStartingChat(false);
    }
  };

  return (
    <>
      <div className="x-messages-grid">
        {/* Left Pane: DM List (hidden on mobile when a thread is open) */}
        <div className={cn('x-messages-list', activeChatId && 'x-messages-list-hidden')}>
          <header className="x-sticky-header" style={{ paddingBottom: 10 }}>
            <div className="x-header-bar">
              <h1 className="x-header-title">Messages</h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  onClick={() => setBackupModalOpen(true)}
                  className="modal-close"
                  aria-label="Encryption and key backup"
                  title={
                    e2eeStatus === 'needs_recovery'
                      ? 'Unlock encrypted messages'
                      : hasBackup
                        ? 'Encryption & key backup active'
                        : 'Set encryption recovery PIN'
                  }
                  style={{ position: 'relative' }}
                >
                  {e2eeStatus === 'needs_recovery' ? (
                    <KeyRound size={17} style={{ color: 'var(--accent)' }} />
                  ) : (
                    <ShieldCheck size={18} />
                  )}
                  {(e2eeStatus === 'needs_recovery' || (e2eeStatus === 'ready' && !hasBackup)) && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: 'var(--accent)',
                      }}
                    />
                  )}
                </button>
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
            </div>

            <div style={{ padding: '0 14px 10px' }}>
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

            <FilterPillBar<InboxFilter>
              ariaLabel="Message filters"
              activeId={inboxFilter}
              onChange={setInboxFilter}
              padding="0 14px"
              items={[
                { id: 'all', label: 'All', count: chats.length },
                { id: 'unread', label: 'Unread', count: unreadTotal },
              ]}
            />
          </header>

          {e2eeStatus === 'needs_recovery' && !recoveryPromptDismissed && (
            <div
              style={{
                margin: '10px 12px 2px',
                padding: '10px 12px',
                borderRadius: 12,
                background: 'var(--accent-muted)',
                border: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <button
                type="button"
                onClick={() => setBackupModalOpen(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: 'var(--accent)',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  textAlign: 'left',
                  flex: 1,
                }}
              >
                <KeyRound size={14} style={{ flexShrink: 0 }} />
                <span>Unlock encrypted history with PIN</span>
              </button>
              <button
                type="button"
                onClick={dismissRecoveryPrompt}
                aria-label="Dismiss recovery prompt"
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  padding: 2,
                  display: 'inline-flex',
                }}
              >
                <X size={13} />
              </button>
            </div>
          )}

          {isLoading && chats.length === 0 ? (
            <ChatListSkeleton count={7} />
          ) : (
            <ChatList
              chats={filteredChats}
              activeChatId={activeChatId}
              onSelectChat={handleSelectChat}
              emptyTitle={
                filterQuery
                  ? 'No matching chats'
                  : inboxFilter === 'unread'
                    ? 'All caught up'
                    : 'No conversations yet'
              }
              emptyText={
                filterQuery
                  ? `No conversations matched "${filterQuery}".`
                  : inboxFilter === 'unread'
                    ? 'You have no unread messages right now.'
                    : 'Start a private conversation with anyone on Sayplaza.'
              }
              emptyAction={
                inboxFilter === 'unread' && !filterQuery ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setInboxFilter('all')}
                  >
                    View all messages
                  </button>
                ) : !filterQuery ? (
                  <button
                    type="button"
                    className="btn btn-cta btn-sm"
                    onClick={() => setNewChatOpen(true)}
                  >
                    New message
                  </button>
                ) : undefined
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

          <div style={{ maxHeight: 300, overflowY: 'auto', margin: '0 -6px', padding: '0 6px' }}>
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
                const isHovered = hoveredPersonId === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    disabled={isStartingChat}
                    onClick={() => handleStartConversation(person.id)}
                    onMouseEnter={() => setHoveredPersonId(person.id)}
                    onMouseLeave={() => setHoveredPersonId(null)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: 'none',
                      background: isHovered ? 'var(--bg-hover)' : 'transparent',
                      color: 'var(--text-primary)',
                      textAlign: 'left',
                      cursor: isStartingChat ? 'default' : 'pointer',
                      fontFamily: 'inherit',
                      transition: 'background 140ms ease',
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
                    <ArrowRight
                      size={15}
                      style={{
                        color: isHovered ? 'var(--text-primary)' : 'var(--text-muted)',
                        opacity: isHovered ? 1 : 0.4,
                        transition: 'opacity 140ms ease',
                        flexShrink: 0,
                      }}
                    />
                  </button>
                );
              })
            )}
          </div>
        </div>
      </Modal>
      {/* Encryption Key Backup / Recovery Modal */}
      <EncryptionModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        initialView="backup"
      />
    </>
  );
}
