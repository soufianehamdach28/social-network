import { create } from 'zustand';
import api from '@/lib/axios';
import { isEncryptedEnvelope } from '@/lib/e2ee';
import { useAuthStore } from './useAuthStore';
import { useE2eeStore } from './useE2eeStore';

export interface ChatParticipant {
  id: string;
  name: string;
  avatarUrl?: string;
  isOnline?: boolean;
  lastSeen?: string;
}

export type MessageDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'seen' | 'failed';

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  content: string;
  rawContent?: string;
  isEncrypted?: boolean;
  decryptionFailed?: boolean;
  status?: MessageDeliveryStatus;
  expiresAt?: string | null;
  createdAt: string;
}

export interface Chat {
  id: string;
  isGroup: boolean;
  participant: ChatParticipant;
  disappearingAfterSeconds?: number | null;
  lastMessage: string;
  rawLastMessage?: string;
  lastMessageEncrypted?: boolean;
  lastMessageId?: string;
  lastMessageSenderId?: string;
  unreadCount: number;
  updatedAt: string;
}

interface ChatState {
  chats: Chat[];
  messages: Record<string, ChatMessage[]>;
  hasMoreMessages: Record<string, boolean>;
  nextCursor: Record<string, string | null>;
  isLoadingOlder: Record<string, boolean>;
  activeChatId: string | null;
  unreadCount: number;
  isLoading: boolean;
  setActiveChatId: (chatId: string | null) => void;
  fetchChats: (options?: { force?: boolean }) => Promise<void>;
  fetchMessages: (chatId: string, options?: { force?: boolean }) => Promise<void>;
  fetchOlderMessages: (chatId: string) => Promise<void>;
  redecryptAll: () => Promise<void>;
  sendMessage: (chatId: string, content: string) => Promise<void>;
  retryMessage: (chatId: string, tempId: string) => Promise<void>;
  deleteMessage: (chatId: string, messageId: string) => Promise<void>;
  removeMessageLocal: (chatId: string, messageId: string) => void;
  markThreadSeenByOther: (chatId: string, readerId: string) => void;
  setDisappearingTimer: (chatId: string, durationSeconds: number | null) => Promise<void>;
  updateDisappearingLocal: (chatId: string, durationSeconds: number | null) => void;
  pruneExpiredMessages: () => void;
  createConversation: (participantId: string) => Promise<string>;
  addMessage: (message: ChatMessage) => void;
  updateParticipantPresence: (userId: string, isOnline: boolean, lastSeen?: string) => void;
  clearUnreadLocal: (chatId: string) => void;
  markAsRead: (chatId: string) => Promise<void>;
  reset: () => void;
}

const CHATS_FRESH_TTL = 20_000;
const MESSAGES_FRESH_TTL = 20_000;
let chatsFetchedAt = 0;
const messagesFetchedAt: Record<string, number> = {};

const countUnreadConversations = (chats: Chat[]): number =>
  chats.filter((chat) => (chat.unreadCount || 0) > 0).length;

const mapApiChat = (conv: Record<string, any>, currentUserId: string): Chat => {
  const isGroup = Boolean(conv.is_group);
  const otherParticipant =
    conv.participants?.find((p: Record<string, any>) => p.id !== currentUserId) ||
    conv.participants?.[0];

  const displayName = isGroup
    ? conv.title || 'Group Chat'
    : otherParticipant?.first_last_name || 'Anonymous User';

  const rawLast = conv.last_message?.content || '';
  const encrypted = isEncryptedEnvelope(rawLast);

  return {
    id: conv.id,
    isGroup,
    participant: {
      id: isGroup ? conv.id : otherParticipant?.id || 'unknown',
      name: displayName,
      avatarUrl: isGroup ? undefined : otherParticipant?.avatar_url || undefined,
      isOnline: isGroup ? false : Boolean(otherParticipant?.is_online),
      lastSeen: isGroup ? undefined : otherParticipant?.last_seen || undefined,
    },
    disappearingAfterSeconds:
      typeof conv.disappearing_after_seconds === 'number' && conv.disappearing_after_seconds > 0
        ? conv.disappearing_after_seconds
        : null,
    lastMessage: encrypted ? 'Encrypted message' : rawLast,
    rawLastMessage: rawLast,
    lastMessageEncrypted: encrypted,
    lastMessageId: conv.last_message?.id,
    lastMessageSenderId: conv.last_message?.sender_id,
    unreadCount: Number(conv.unread_count || 0),
    updatedAt: conv.updated_at || conv.created_at || new Date().toISOString(),
  };
};

const normalizeStatus = (raw?: string | null): MessageDeliveryStatus => {
  if (raw === 'seen' || raw === 'delivered' || raw === 'sent') return raw;
  return 'sent';
};

export const mapApiMessage = (m: Record<string, any>): ChatMessage => {
  const raw = m.content || '';
  const encrypted = isEncryptedEnvelope(raw);
  return {
    id: m.id,
    chatId: m.conversation_id,
    senderId: m.sender_id,
    senderName: m.users?.first_last_name || undefined,
    senderAvatar: m.users?.avatar_url || undefined,
    content: encrypted ? '' : raw,
    rawContent: raw,
    isEncrypted: encrypted,
    decryptionFailed: encrypted,
    status: normalizeStatus(m.status),
    expiresAt: m.expires_at || null,
    createdAt: m.created_at || new Date().toISOString(),
  };
};

async function decryptMessageWithPeer(
  peerUserId: string | undefined,
  msg: ChatMessage,
): Promise<ChatMessage> {
  const raw = msg.rawContent ?? msg.content;
  if (!isEncryptedEnvelope(raw)) {
    return { ...msg, isEncrypted: false, decryptionFailed: false };
  }
  if (!peerUserId) {
    return { ...msg, rawContent: raw, content: '', isEncrypted: true, decryptionFailed: true };
  }
  const res = await useE2eeStore.getState().decryptFromPeer(peerUserId, raw);
  return {
    ...msg,
    rawContent: raw,
    content: res.decryptionFailed ? '' : res.text,
    isEncrypted: true,
    decryptionFailed: res.decryptionFailed,
  };
}

async function decryptChatPreview(chat: Chat): Promise<Chat> {
  const raw = chat.rawLastMessage ?? chat.lastMessage;
  if (!isEncryptedEnvelope(raw)) {
    return { ...chat, lastMessageEncrypted: false };
  }
  if (chat.isGroup || !chat.participant.id || chat.participant.id === 'unknown') {
    return { ...chat, lastMessage: 'Encrypted message', lastMessageEncrypted: true };
  }
  const res = await useE2eeStore.getState().decryptFromPeer(chat.participant.id, raw);
  return {
    ...chat,
    rawLastMessage: raw,
    lastMessage: res.decryptionFailed ? 'Encrypted message' : res.text,
    lastMessageEncrypted: true,
  };
}

export const useChatStore = create<ChatState>((set, get) => ({
  chats: [],
  messages: {},
  hasMoreMessages: {},
  nextCursor: {},
  isLoadingOlder: {},
  activeChatId: null,
  unreadCount: 0,
  isLoading: false,

  setActiveChatId: (chatId) => set({ activeChatId: chatId }),

  fetchChats: async (options) => {
    const now = Date.now();
    const hasCached = chatsFetchedAt > 0 && get().chats.length > 0;
    if (!options?.force && hasCached && now - chatsFetchedAt < CHATS_FRESH_TTL) {
      return;
    }
    if (!hasCached) set({ isLoading: true });
    try {
      const currentUserId = useAuthStore.getState().user?.id;
      if (!currentUserId) {
        set({ chats: [], unreadCount: 0, isLoading: false });
        return;
      }

      const response = await api.get('/conversations');
      const items = Array.isArray(response.data) ? response.data : [];
      const activeId = get().activeChatId;
      const mapped = items.map((c: Record<string, any>) => {
        const chat = mapApiChat(c, currentUserId);
        return chat.id === activeId ? { ...chat, unreadCount: 0 } : chat;
      });
      const chats = await Promise.all(mapped.map(decryptChatPreview));
      chatsFetchedAt = Date.now();
      set({ chats, unreadCount: countUnreadConversations(chats), isLoading: false });
    } catch (error) {
      console.error('Failed to fetch chats:', error);
      set({ isLoading: false });
    }
  },

  fetchMessages: async (chatId, options) => {
    const now = Date.now();
    const lastFetched = messagesFetchedAt[chatId] || 0;
    const hasCached = lastFetched > 0 && Object.prototype.hasOwnProperty.call(get().messages, chatId);
    if (!options?.force && hasCached && now - lastFetched < MESSAGES_FRESH_TTL) {
      return;
    }
    try {
      const response = await api.get(`/conversations/${chatId}/messages`, {
        params: { limit: 50 },
      });
      const raw = response.data;
      const items = Array.isArray(raw) ? raw : raw?.messages ?? [];
      const chat = get().chats.find((c) => c.id === chatId);
      const peerId = chat && !chat.isGroup ? chat.participant.id : undefined;
      const mapped: ChatMessage[] = items.map(mapApiMessage);
      const serverMessages = await Promise.all(
        mapped.map((m) => decryptMessageWithPeer(peerId, m)),
      );
      const hasMore = Boolean(!Array.isArray(raw) && raw?.has_more);
      const cursor = !Array.isArray(raw) ? (raw?.next_cursor ?? null) : null;

      messagesFetchedAt[chatId] = Date.now();
      set((state) => {
        const pendingLocal = (state.messages[chatId] || []).filter(
          (m) => m.id.startsWith('temp-') && (m.status === 'sending' || m.status === 'failed'),
        );
        return {
          messages: { ...state.messages, [chatId]: [...serverMessages, ...pendingLocal] },
          hasMoreMessages: { ...state.hasMoreMessages, [chatId]: hasMore },
          nextCursor: { ...state.nextCursor, [chatId]: cursor },
        };
      });
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    }
  },

  fetchOlderMessages: async (chatId) => {
    const state = get();
    const cursor = state.nextCursor[chatId];
    if (!cursor || state.isLoadingOlder[chatId] || !state.hasMoreMessages[chatId]) return;

    set((s) => ({ isLoadingOlder: { ...s.isLoadingOlder, [chatId]: true } }));
    try {
      const response = await api.get(`/conversations/${chatId}/messages`, {
        params: { limit: 50, cursor },
      });
      const raw = response.data;
      const items = Array.isArray(raw) ? raw : raw?.messages ?? [];
      const chat = get().chats.find((c) => c.id === chatId);
      const peerId = chat && !chat.isGroup ? chat.participant.id : undefined;
      const olderMessages = await Promise.all(
        items.map(mapApiMessage).map((m: ChatMessage) => decryptMessageWithPeer(peerId, m)),
      );
      const hasMore = Boolean(!Array.isArray(raw) && raw?.has_more);
      const next = !Array.isArray(raw) ? (raw?.next_cursor ?? null) : null;

      set((s) => {
        const current = s.messages[chatId] || [];
        const existingIds = new Set(current.map((m) => m.id));
        const uniqueOlder = olderMessages.filter((m) => !existingIds.has(m.id));
        return {
          messages: { ...s.messages, [chatId]: [...uniqueOlder, ...current] },
          hasMoreMessages: { ...s.hasMoreMessages, [chatId]: hasMore },
          nextCursor: { ...s.nextCursor, [chatId]: next },
          isLoadingOlder: { ...s.isLoadingOlder, [chatId]: false },
        };
      });
    } catch (error) {
      console.error('Failed to fetch older messages:', error);
      set((s) => ({ isLoadingOlder: { ...s.isLoadingOlder, [chatId]: false } }));
    }
  },

  redecryptAll: async () => {
    const { chats, messages } = get();
    const decryptedChats = await Promise.all(chats.map(decryptChatPreview));
    const chatMap = new Map(decryptedChats.map((c) => [c.id, c]));

    const nextMessages: Record<string, ChatMessage[]> = {};
    for (const [cid, list] of Object.entries(messages)) {
      const chat = chatMap.get(cid);
      const peerId = chat && !chat.isGroup ? chat.participant.id : undefined;
      nextMessages[cid] = await Promise.all(
        list.map((m) => decryptMessageWithPeer(peerId, m)),
      );
    }

    set({ chats: decryptedChats, messages: nextMessages });
  },

  sendMessage: async (chatId, content) => {
    const user = useAuthStore.getState().user;
    const chat = get().chats.find((c) => c.id === chatId);
    const peerId = chat && !chat.isGroup ? chat.participant.id : undefined;

    // Automatically encrypt 1-on-1 DMs when both users have E2EE keys
    let wireContent = content;
    let encrypted = false;
    if (peerId && peerId !== 'unknown') {
      try {
        const ciphertext = await useE2eeStore.getState().encryptForPeer(peerId, content);
        if (ciphertext) {
          wireContent = ciphertext;
          encrypted = true;
        }
      } catch (err) {
        console.warn('E2EE encryption failed, falling back:', err);
      }
    }

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const nowIso = new Date().toISOString();
    const ttlSeconds = chat?.disappearingAfterSeconds ?? null;
    const optimisticExpiresAt =
      ttlSeconds && ttlSeconds > 0 ? new Date(Date.now() + ttlSeconds * 1000).toISOString() : null;

    const optimistic: ChatMessage = {
      id: tempId,
      chatId,
      senderId: user?.id || 'me',
      senderName: user ? `${user.firstName} ${user.lastName}`.trim() : undefined,
      senderAvatar: user?.avatarUrl,
      content,
      rawContent: wireContent,
      isEncrypted: encrypted,
      decryptionFailed: false,
      status: 'sending',
      expiresAt: optimisticExpiresAt,
      createdAt: nowIso,
    };

    // Optimistic append + inbox preview bump
    set((state) => {
      const existing = state.messages[chatId] || [];
      const updatedChats = state.chats
        .map((c) =>
          c.id === chatId
            ? {
                ...c,
                lastMessage: content,
                rawLastMessage: wireContent,
                lastMessageEncrypted: encrypted,
                lastMessageId: tempId,
                lastMessageSenderId: optimistic.senderId,
                updatedAt: nowIso,
              }
            : c,
        )
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

      return {
        messages: { ...state.messages, [chatId]: [...existing, optimistic] },
        chats: updatedChats,
      };
    });

    try {
      const response = await api.post(`/conversations/${chatId}/messages`, { content: wireContent });
      const rawConfirmed = mapApiMessage(response.data);
      const confirmed: ChatMessage = {
        ...rawConfirmed,
        content,
        rawContent: wireContent,
        isEncrypted: encrypted,
        decryptionFailed: false,
      };

      set((state) => {
        const list = state.messages[chatId] || [];
        const alreadyHasConfirmed = list.some((m) => m.id === confirmed.id);
        const nextList = alreadyHasConfirmed
          ? list.filter((m) => m.id !== tempId)
          : list.map((m) => (m.id === tempId ? confirmed : m));

        const updatedChats = state.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                lastMessage: content,
                rawLastMessage: wireContent,
                lastMessageEncrypted: encrypted,
                lastMessageId: confirmed.id,
                lastMessageSenderId: confirmed.senderId,
                updatedAt: confirmed.createdAt,
              }
            : c,
        );

        return {
          messages: { ...state.messages, [chatId]: nextList },
          chats: updatedChats,
        };
      });
    } catch (error) {
      set((state) => ({
        messages: {
          ...state.messages,
          [chatId]: (state.messages[chatId] || []).map((m) =>
            m.id === tempId ? { ...m, status: 'failed' } : m,
          ),
        },
      }));
      throw error;
    }
  },

  retryMessage: async (chatId, tempId) => {
    const failedMsg = (get().messages[chatId] || []).find((m) => m.id === tempId);
    if (!failedMsg) return;

    set((state) => ({
      messages: {
        ...state.messages,
        [chatId]: (state.messages[chatId] || []).filter((m) => m.id !== tempId),
      },
    }));
    await get().sendMessage(chatId, failedMsg.content);
  },

  deleteMessage: async (chatId, messageId) => {
    if (messageId.startsWith('temp-')) {
      get().removeMessageLocal(chatId, messageId);
      return;
    }

    const prevMessages = get().messages[chatId] || [];
    const prevChats = get().chats;
    get().removeMessageLocal(chatId, messageId);

    try {
      await api.delete(`/conversations/${chatId}/messages/${messageId}`);
    } catch (error) {
      set((state) => ({
        messages: { ...state.messages, [chatId]: prevMessages },
        chats: prevChats,
      }));
      throw error;
    }
  },

  removeMessageLocal: (chatId, messageId) =>
    set((state) => {
      const existing = state.messages[chatId] || [];
      const nextThread = existing.filter((m) => m.id !== messageId);
      const lastRemaining = nextThread[nextThread.length - 1];

      const updatedChats = state.chats.map((c) => {
        if (c.id !== chatId) return c;
        if (c.lastMessageId && c.lastMessageId !== messageId) return c;
        return {
          ...c,
          lastMessage: lastRemaining?.content || '',
          rawLastMessage: lastRemaining?.rawContent || '',
          lastMessageEncrypted: Boolean(lastRemaining?.isEncrypted),
          lastMessageId: lastRemaining?.id,
          lastMessageSenderId: lastRemaining?.senderId,
        };
      });

      return {
        messages: { ...state.messages, [chatId]: nextThread },
        chats: updatedChats,
      };
    }),

  markThreadSeenByOther: (chatId, readerId) => {
    const currentUserId = useAuthStore.getState().user?.id;
    if (!currentUserId || readerId === currentUserId) return;

    set((state) => {
      const thread = state.messages[chatId];
      if (!thread || thread.length === 0) return state;
      let changed = false;
      const nextThread = thread.map((m) => {
        if (m.senderId === currentUserId && m.status !== 'seen' && m.status !== 'failed') {
          changed = true;
          return { ...m, status: 'seen' as const };
        }
        return m;
      });
      if (!changed) return state;
      return {
        messages: { ...state.messages, [chatId]: nextThread },
      };
    });
  },

  setDisappearingTimer: async (chatId, durationSeconds) => {
    const normalized = durationSeconds && durationSeconds > 0 ? durationSeconds : null;
    const prev = get().chats.find((c) => c.id === chatId)?.disappearingAfterSeconds ?? null;
    get().updateDisappearingLocal(chatId, normalized);
    try {
      await api.patch(`/conversations/${chatId}/disappearing`, {
        duration_seconds: normalized ?? 0,
      });
    } catch (err) {
      get().updateDisappearingLocal(chatId, prev);
      throw err;
    }
  },

  updateDisappearingLocal: (chatId, durationSeconds) => {
    const normalized = durationSeconds && durationSeconds > 0 ? durationSeconds : null;
    set((state) => ({
      chats: state.chats.map((c) =>
        c.id === chatId ? { ...c, disappearingAfterSeconds: normalized } : c,
      ),
    }));
  },

  pruneExpiredMessages: () => {
    const nowMs = Date.now();
    set((state) => {
      let anyChanged = false;
      const nextMessages: Record<string, ChatMessage[]> = {};
      const expiredChatIds = new Set<string>();

      for (const [cid, list] of Object.entries(state.messages)) {
        const filtered = list.filter(
          (m) => !m.expiresAt || new Date(m.expiresAt).getTime() > nowMs,
        );
        if (filtered.length !== list.length) {
          anyChanged = true;
          expiredChatIds.add(cid);
        }
        nextMessages[cid] = filtered;
      }

      if (!anyChanged) return state;

      const nextChats = state.chats.map((c) => {
        if (!expiredChatIds.has(c.id)) return c;
        const remaining = nextMessages[c.id] || [];
        const latest = remaining[remaining.length - 1];
        return {
          ...c,
          lastMessage: latest?.content || '',
          rawLastMessage: latest?.rawContent || '',
          lastMessageEncrypted: Boolean(latest?.isEncrypted),
          lastMessageId: latest?.id,
          lastMessageSenderId: latest?.senderId,
        };
      });

      return { messages: nextMessages, chats: nextChats };
    });
  },

  createConversation: async (participantId) => {
    const currentUserId = useAuthStore.getState().user?.id || '';

    const response = await api.post('/conversations', {
      participant_ids: [participantId],
      is_group: false,
    });

    const created = response.data;
    if (created?.id) {
      const mapped = await decryptChatPreview(mapApiChat(created, currentUserId));
      set((state) => {
        if (state.chats.some((c) => c.id === mapped.id)) return state;
        const chats = [mapped, ...state.chats];
        return { chats, unreadCount: countUnreadConversations(chats) };
      });
    }

    return created.id;
  },

  addMessage: (message) => {
    const currentUserId = useAuthStore.getState().user?.id;
    const rawWire = message.rawContent ?? message.content;
    const wireIsEncrypted = isEncryptedEnvelope(rawWire);

    const normalizedIncoming: ChatMessage = wireIsEncrypted
      ? {
          ...message,
          rawContent: rawWire,
          content: message.decryptionFailed === false ? message.content : '',
          isEncrypted: true,
          decryptionFailed: message.decryptionFailed ?? true,
        }
      : {
          ...message,
          rawContent: rawWire,
          isEncrypted: false,
          decryptionFailed: false,
        };

    let needsRefresh = false;

    set((state) => {
      const chatId = normalizedIncoming.chatId;
      const existingMessages = state.messages[chatId] || [];
      if (existingMessages.some((m) => m.id === normalizedIncoming.id)) return state;

      // Deduplicate against an in-flight optimistic message (preserving its decrypted plaintext)
      let replacedTemp = false;
      const cleaned = existingMessages.map((m) => {
        if (
          !replacedTemp &&
          m.id.startsWith('temp-') &&
          m.status === 'sending' &&
          m.senderId === normalizedIncoming.senderId &&
          (m.rawContent === rawWire || m.content === normalizedIncoming.content)
        ) {
          replacedTemp = true;
          return {
            ...normalizedIncoming,
            content: m.content,
            rawContent: rawWire,
            isEncrypted: m.isEncrypted,
            decryptionFailed: false,
          };
        }
        return m;
      });

      const updatedMessages = {
        ...state.messages,
        [chatId]: replacedTemp ? cleaned : [...existingMessages, normalizedIncoming],
      };

      const chatExists = state.chats.some((c) => c.id === chatId);
      if (!chatExists) {
        needsRefresh = true;
      }

      const isCurrentlyOpen = state.activeChatId === chatId;
      const isIncoming = currentUserId
        ? normalizedIncoming.senderId !== currentUserId
        : true;

      const updatedChats = state.chats.map((chat) => {
        if (chat.id !== chatId) return chat;
        const finalPreview = replacedTemp
          ? chat.lastMessage
          : wireIsEncrypted
            ? normalizedIncoming.content || 'Encrypted message'
            : normalizedIncoming.content;
        return {
          ...chat,
          lastMessage: finalPreview,
          rawLastMessage: rawWire,
          lastMessageEncrypted: wireIsEncrypted,
          lastMessageId: normalizedIncoming.id,
          lastMessageSenderId: normalizedIncoming.senderId,
          updatedAt: normalizedIncoming.createdAt,
          unreadCount: isCurrentlyOpen
            ? 0
            : isIncoming
              ? (chat.unreadCount || 0) + 1
              : chat.unreadCount,
        };
      });

      updatedChats.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );

      return {
        messages: updatedMessages,
        chats: updatedChats,
        unreadCount: countUnreadConversations(updatedChats),
      };
    });

    // Asynchronously decrypt incoming Socket.IO ciphertext in place
    if (wireIsEncrypted) {
      const chat = get().chats.find((c) => c.id === normalizedIncoming.chatId);
      const peerId =
        chat && !chat.isGroup
          ? chat.participant.id
          : normalizedIncoming.senderId !== currentUserId
            ? normalizedIncoming.senderId
            : undefined;

      if (peerId) {
        void useE2eeStore
          .getState()
          .decryptFromPeer(peerId, rawWire)
          .then((res) => {
            if (res.decryptionFailed) return;
            set((state) => {
              const list = state.messages[normalizedIncoming.chatId] || [];
              const nextList = list.map((m) =>
                m.id === normalizedIncoming.id
                  ? { ...m, content: res.text, isEncrypted: true, decryptionFailed: false }
                  : m,
              );
              const nextChats = state.chats.map((c) =>
                c.id === normalizedIncoming.chatId && c.lastMessageId === normalizedIncoming.id
                  ? { ...c, lastMessage: res.text, lastMessageEncrypted: true }
                  : c,
              );
              return {
                messages: { ...state.messages, [normalizedIncoming.chatId]: nextList },
                chats: nextChats,
              };
            });
          });
      }
    }

    if (needsRefresh) {
      void get().fetchChats({ force: true });
    }

    if (
      get().activeChatId === normalizedIncoming.chatId &&
      (!currentUserId || normalizedIncoming.senderId !== currentUserId)
    ) {
      void get().markAsRead(normalizedIncoming.chatId);
    }
  },

  updateParticipantPresence: (userId, isOnline, lastSeen) =>
    set((state) => ({
      chats: state.chats.map((chat) =>
        !chat.isGroup && chat.participant.id === userId
          ? {
              ...chat,
              participant: {
                ...chat.participant,
                isOnline,
                lastSeen: lastSeen || new Date().toISOString(),
              },
            }
          : chat,
      ),
    })),

  clearUnreadLocal: (chatId) =>
    set((s) => {
      const chats = s.chats.map((chat) =>
        chat.id === chatId ? { ...chat, unreadCount: 0 } : chat,
      );
      return { chats, unreadCount: countUnreadConversations(chats) };
    }),

  markAsRead: async (chatId) => {
    const state = get();
    const { useSocketStore } = await import('./useSocketStore');
    const currentUserId = useAuthStore.getState().user?.id;

    get().clearUnreadLocal(chatId);

    try {
      await api.patch(`/conversations/${chatId}/read`);
    } catch (error) {
      console.error('Failed to persist conversation read status:', error);
    }

    const thread = state.messages[chatId] || [];
    const latestIncoming = [...thread]
      .reverse()
      .find((m) => currentUserId && m.senderId !== currentUserId);
    const chatMeta = state.chats.find((c) => c.id === chatId);
    const targetMsgId =
      latestIncoming?.id ||
      (chatMeta?.lastMessageSenderId !== currentUserId ? chatMeta?.lastMessageId : undefined);

    if (targetMsgId) {
      useSocketStore.getState().emitMessageSeen(chatId, targetMsgId);
    }
  },

  reset: () => {
    chatsFetchedAt = 0;
    for (const key of Object.keys(messagesFetchedAt)) {
      delete messagesFetchedAt[key];
    }
    set({
      chats: [],
      messages: {},
      hasMoreMessages: {},
      nextCursor: {},
      isLoadingOlder: {},
      activeChatId: null,
      unreadCount: 0,
      isLoading: false,
    });
  },
}));
