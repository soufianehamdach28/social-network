import { create } from 'zustand';
import api from '@/lib/axios';
import {
  StoredIdentity,
  isWebCryptoSupported,
  isEncryptedEnvelope,
  generateIdentityKeyPair,
  saveLocalIdentity,
  loadLocalIdentity,
  clearDerivedKeyCache,
  encryptDirectMessage,
  decryptDirectMessage,
  wrapIdentityWithPassphrase,
  unwrapIdentityWithPassphrase,
  computeSafetyNumber,
} from '@/lib/e2ee';

export type E2eeStatus = 'idle' | 'initializing' | 'ready' | 'needs_recovery' | 'unsupported';

export interface PeerKeyEntry {
  hasKey: boolean;
  publicKeyJwk: string | null;
  fingerprint: string | null;
  fetchedAt: number;
}

export interface ServerBackupBundle {
  public_key_jwk: string;
  key_fingerprint: string;
  encrypted_private_key: string;
  backup_salt: string;
  backup_iv: string;
  backup_iterations: number;
  backup_updated_at?: string | null;
}

interface E2eeState {
  status: E2eeStatus;
  userId: string | null;
  myIdentity: StoredIdentity | null;
  hasBackup: boolean;
  backupUpdatedAt: string | null;
  serverBackup: ServerBackupBundle | null;
  peerKeys: Record<string, PeerKeyEntry>;
  recoveryPromptDismissed: boolean;
  initForUser: (userId: string) => Promise<void>;
  fetchPeerKey: (peerUserId: string, force?: boolean) => Promise<PeerKeyEntry>;
  encryptForPeer: (peerUserId: string, plaintext: string) => Promise<string | null>;
  decryptFromPeer: (
    peerUserId: string,
    content: string,
  ) => Promise<{ text: string; isEncrypted: boolean; decryptionFailed: boolean }>;
  getSafetyNumber: (peerUserId: string) => Promise<string | null>;
  createOrUpdateBackup: (passphrase: string) => Promise<void>;
  restoreFromBackup: (passphrase: string) => Promise<void>;
  removeBackup: () => Promise<void>;
  resetAndGenerateFreshKey: () => Promise<void>;
  dismissRecoveryPrompt: () => void;
  reset: () => void;
}

const PEER_KEY_TTL = 60_000;
const inflightPeerFetches = new Map<string, Promise<PeerKeyEntry>>();

export const useE2eeStore = create<E2eeState>((set, get) => ({
  status: 'idle',
  userId: null,
  myIdentity: null,
  hasBackup: false,
  backupUpdatedAt: null,
  serverBackup: null,
  peerKeys: {},
  recoveryPromptDismissed: false,

  initForUser: async (userId) => {
    if (!userId) return;
    if (!isWebCryptoSupported()) {
      set({ status: 'unsupported', userId });
      return;
    }

    const current = get();
    if (
      current.userId === userId &&
      (current.status === 'ready' || current.status === 'initializing' || current.status === 'needs_recovery')
    ) {
      return;
    }

    set({ status: 'initializing', userId, recoveryPromptDismissed: false });

    try {
      const [localIdentity, serverRes] = await Promise.all([
        loadLocalIdentity(userId),
        api.get('/chat/e2ee/me').catch(() => null),
      ]);

      const server = serverRes?.data || {};
      const hasBackup = Boolean(
        server.has_backup &&
          server.encrypted_private_key &&
          server.backup_salt &&
          server.backup_iv,
      );

      const serverBackup: ServerBackupBundle | null = hasBackup
        ? {
            public_key_jwk: server.public_key_jwk,
            key_fingerprint: server.key_fingerprint,
            encrypted_private_key: server.encrypted_private_key,
            backup_salt: server.backup_salt,
            backup_iv: server.backup_iv,
            backup_iterations: Number(server.backup_iterations || 310000),
            backup_updated_at: server.backup_updated_at || null,
          }
        : null;

      // Case 1: Local identity key already exists on this browser
      if (localIdentity) {
        if (!server.has_key || server.key_fingerprint !== localIdentity.fingerprint) {
          // If server has a DIFFERENT key WITH a backup, let the user recover their backed-up key instead of overwriting it
          if (hasBackup && server.key_fingerprint && server.key_fingerprint !== localIdentity.fingerprint) {
            set({
              status: 'needs_recovery',
              myIdentity: localIdentity,
              hasBackup: true,
              backupUpdatedAt: server.backup_updated_at || null,
              serverBackup,
            });
            return;
          }

          await api
            .put('/chat/e2ee/public-key', {
              public_key_jwk: localIdentity.publicJwk,
              key_fingerprint: localIdentity.fingerprint,
            })
            .catch(() => undefined);
        }

        set({
          status: 'ready',
          myIdentity: localIdentity,
          hasBackup,
          backupUpdatedAt: server.backup_updated_at || null,
          serverBackup,
        });
        return;
      }

      // Case 2: New device/browser & user has an encrypted PIN backup on server → prompt to restore!
      if (hasBackup && serverBackup) {
        set({
          status: 'needs_recovery',
          myIdentity: null,
          hasBackup: true,
          backupUpdatedAt: server.backup_updated_at || null,
          serverBackup,
        });
        return;
      }

      // Case 3: Brand new setup → generate fresh ECDH P-256 identity key locally & publish public key
      const fresh = await generateIdentityKeyPair();
      await saveLocalIdentity(userId, fresh);
      await api
        .put('/chat/e2ee/public-key', {
          public_key_jwk: fresh.publicJwk,
          key_fingerprint: fresh.fingerprint,
        })
        .catch(() => undefined);

      set({
        status: 'ready',
        myIdentity: fresh,
        hasBackup: false,
        backupUpdatedAt: null,
        serverBackup: null,
      });
    } catch (err) {
      console.error('E2EE initialization failed:', err);
      set({ status: 'idle' });
    }
  },

  fetchPeerKey: async (peerUserId, force = false) => {
    const cached = get().peerKeys[peerUserId];
    if (!force && cached && Date.now() - cached.fetchedAt < PEER_KEY_TTL) {
      return cached;
    }

    const existing = inflightPeerFetches.get(peerUserId);
    if (existing) return existing;

    const promise = api
      .get(`/chat/e2ee/keys/${peerUserId}`)
      .then((res) => {
        const data = res.data || {};
        const entry: PeerKeyEntry = {
          hasKey: Boolean(data.has_key && data.public_key_jwk),
          publicKeyJwk: data.public_key_jwk || null,
          fingerprint: data.key_fingerprint || null,
          fetchedAt: Date.now(),
        };
        set((s) => ({
          peerKeys: { ...s.peerKeys, [peerUserId]: entry },
        }));
        return entry;
      })
      .catch(() => {
        const fallback: PeerKeyEntry = {
          hasKey: false,
          publicKeyJwk: null,
          fingerprint: null,
          fetchedAt: Date.now(),
        };
        return fallback;
      })
      .finally(() => {
        inflightPeerFetches.delete(peerUserId);
      });

    inflightPeerFetches.set(peerUserId, promise);
    return promise;
  },

  encryptForPeer: async (peerUserId, plaintext) => {
    const { myIdentity, userId, status } = get();
    if (status !== 'ready' || !myIdentity || !userId || !peerUserId) return null;

    const peer = await get().fetchPeerKey(peerUserId);
    if (!peer.hasKey || !peer.publicKeyJwk) return null;

    return encryptDirectMessage({
      plaintext,
      myPrivateJwk: myIdentity.privateJwk,
      peerPublicJwk: peer.publicKeyJwk,
      myUserId: userId,
      peerUserId,
      myFingerprint: myIdentity.fingerprint,
      peerFingerprint: peer.fingerprint || undefined,
    });
  },

  decryptFromPeer: async (peerUserId, content) => {
    if (!isEncryptedEnvelope(content)) {
      return { text: content, isEncrypted: false, decryptionFailed: false };
    }

    const { myIdentity, userId } = get();
    if (!myIdentity || !userId || !peerUserId) {
      return { text: '', isEncrypted: true, decryptionFailed: true };
    }

    const peer = await get().fetchPeerKey(peerUserId);
    if (!peer.hasKey || !peer.publicKeyJwk) {
      return { text: '', isEncrypted: true, decryptionFailed: true };
    }

    const plain = await decryptDirectMessage({
      content,
      myPrivateJwk: myIdentity.privateJwk,
      peerPublicJwk: peer.publicKeyJwk,
      myUserId: userId,
      peerUserId,
    });

    if (plain === null) {
      // Retry once with a fresh peer public key in case peer rotated keys
      const refreshed = await get().fetchPeerKey(peerUserId, true);
      if (refreshed.hasKey && refreshed.publicKeyJwk && refreshed.publicKeyJwk !== peer.publicKeyJwk) {
        const retryPlain = await decryptDirectMessage({
          content,
          myPrivateJwk: myIdentity.privateJwk,
          peerPublicJwk: refreshed.publicKeyJwk,
          myUserId: userId,
          peerUserId,
        });
        if (retryPlain !== null) {
          return { text: retryPlain, isEncrypted: true, decryptionFailed: false };
        }
      }
      return { text: '', isEncrypted: true, decryptionFailed: true };
    }

    return { text: plain, isEncrypted: true, decryptionFailed: false };
  },

  getSafetyNumber: async (peerUserId) => {
    const { myIdentity } = get();
    if (!myIdentity) return null;
    const peer = await get().fetchPeerKey(peerUserId);
    if (!peer.hasKey || !peer.publicKeyJwk) return null;
    return computeSafetyNumber(myIdentity.publicJwk, peer.publicKeyJwk);
  },

  createOrUpdateBackup: async (pin) => {
    const { myIdentity } = get();
    if (!myIdentity) {
      throw new Error('No local encryption key available to back up');
    }
    const clean = pin.trim();
    if (!/^\d{6}$/.test(clean)) {
      throw new Error('PIN must be exactly 6 digits');
    }

    const wrapped = await wrapIdentityWithPassphrase(myIdentity, clean);
    const res = await api.put('/chat/e2ee/backup', wrapped);
    const updatedAt = res.data?.backup_updated_at || new Date().toISOString();

    set({
      hasBackup: true,
      backupUpdatedAt: updatedAt,
      serverBackup: {
        ...wrapped,
        backup_updated_at: updatedAt,
      },
    });
  },

  restoreFromBackup: async (pin) => {
    const { serverBackup, userId } = get();
    if (!serverBackup || !userId) {
      throw new Error('No key backup found for this account');
    }
    const clean = pin.trim();
    if (!/^\d{6}$/.test(clean)) {
      throw new Error('Enter your 6-digit PIN');
    }

    const restored = await unwrapIdentityWithPassphrase({
      encrypted_private_key: serverBackup.encrypted_private_key,
      backup_salt: serverBackup.backup_salt,
      backup_iv: serverBackup.backup_iv,
      backup_iterations: serverBackup.backup_iterations,
      passphrase: clean,
    });

    clearDerivedKeyCache();
    await saveLocalIdentity(userId, restored);

    set({
      status: 'ready',
      myIdentity: restored,
      hasBackup: true,
      recoveryPromptDismissed: false,
    });

    // Re-decrypt all loaded conversations & messages immediately
    const { useChatStore } = await import('./useChatStore');
    await useChatStore.getState().redecryptAll();
  },

  removeBackup: async () => {
    await api.delete('/chat/e2ee/backup');
    set({
      hasBackup: false,
      backupUpdatedAt: null,
      serverBackup: null,
    });
  },

  resetAndGenerateFreshKey: async () => {
    const { userId } = get();
    if (!userId) return;

    clearDerivedKeyCache();
    const fresh = await generateIdentityKeyPair();
    await saveLocalIdentity(userId, fresh);
    await api.put('/chat/e2ee/public-key', {
      public_key_jwk: fresh.publicJwk,
      key_fingerprint: fresh.fingerprint,
      clear_backup: true,
    });

    set({
      status: 'ready',
      myIdentity: fresh,
      hasBackup: false,
      backupUpdatedAt: null,
      serverBackup: null,
      recoveryPromptDismissed: false,
    });

    const { useChatStore } = await import('./useChatStore');
    await useChatStore.getState().redecryptAll();
  },

  dismissRecoveryPrompt: () => set({ recoveryPromptDismissed: true }),

  reset: () => {
    clearDerivedKeyCache();
    inflightPeerFetches.clear();
    set({
      status: 'idle',
      userId: null,
      myIdentity: null,
      hasBackup: false,
      backupUpdatedAt: null,
      serverBackup: null,
      peerKeys: {},
      recoveryPromptDismissed: false,
    });
  },
}));
