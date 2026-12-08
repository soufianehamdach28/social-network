'use client';

/**
 * Sayplaza End-to-End Encryption Engine (Web Crypto API — zero external dependencies)
 * - Key agreement: ECDH over NIST P-256
 * - Key derivation: HKDF-SHA256 (per-conversation domain separation)
 * - Message cipher: AES-256-GCM with fresh 96-bit random IV per message
 * - Key backup wrapping: PBKDF2-SHA256 (310,000 iterations) + AES-256-GCM
 */

export const E2EE_PREFIX = '[e2ee:v1:';
export const PBKDF2_ITERATIONS = 310_000;

export interface StoredIdentity {
  publicJwk: string;
  privateJwk: string;
  fingerprint: string;
  createdAt: string;
}

export interface E2eeEnvelope {
  iv: string;
  ct: string;
  sk?: string;
  rk?: string;
}

const DB_NAME = 'sayplaza_e2ee_v1';
const STORE_NAME = 'identity_keys';
const memoryFallback = new Map<string, StoredIdentity>();
const derivedKeyCache = new Map<string, CryptoKey>();

export function isWebCryptoSupported(): boolean {
  return typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
}

export function isEncryptedEnvelope(content?: string | null): boolean {
  if (!content) return false;
  const trimmed = content.trim();
  return trimmed.startsWith(E2EE_PREFIX) && trimmed.endsWith(']');
}

export function parseEncryptedEnvelope(content: string): E2eeEnvelope | null {
  if (!isEncryptedEnvelope(content)) return null;
  const trimmed = content.trim();
  const inner = trimmed.slice(E2EE_PREFIX.length, -1);
  try {
    const parsed = JSON.parse(inner) as Partial<E2eeEnvelope>;
    if (typeof parsed?.iv !== 'string' || typeof parsed?.ct !== 'string') return null;
    return {
      iv: parsed.iv,
      ct: parsed.ct,
      sk: typeof parsed.sk === 'string' ? parsed.sk : undefined,
      rk: typeof parsed.rk === 'string' ? parsed.rk : undefined,
    };
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function normalizePublicJwk(raw: string | JsonWebKey): string {
  const parsed: JsonWebKey = typeof raw === 'string' ? JSON.parse(raw) : raw;
  return JSON.stringify({
    crv: parsed.crv || 'P-256',
    kty: parsed.kty || 'EC',
    x: parsed.x || '',
    y: parsed.y || '',
  });
}

export async function computePublicKeyFingerprint(publicJwk: string): Promise<string> {
  const normalized = normalizePublicJwk(publicJwk);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
  return bytesToHex(new Uint8Array(hash));
}

/**
 * Deterministic 60-digit Safety Number (12 groups of 5 digits) identical for both participants.
 */
export async function computeSafetyNumber(
  pubJwkA: string,
  pubJwkB: string,
): Promise<string> {
  const pair = [normalizePublicJwk(pubJwkA), normalizePublicJwk(pubJwkB)].sort();
  const seed = new TextEncoder().encode(`sayplaza-safety-v1|${pair[0]}|${pair[1]}`);

  // Derive 64 bytes via chained SHA-256 so every group has strong entropy
  const h1 = new Uint8Array(await crypto.subtle.digest('SHA-256', seed));
  const combined = new Uint8Array(seed.length + h1.length);
  combined.set(seed, 0);
  combined.set(h1, seed.length);
  const h2 = new Uint8Array(await crypto.subtle.digest('SHA-256', combined));

  const bytes = new Uint8Array(64);
  bytes.set(h1, 0);
  bytes.set(h2, 32);

  const groups: string[] = [];
  for (let i = 0; i < 12; i++) {
    const offset = i * 5;
    const val =
      ((bytes[offset] << 24) >>> 0) +
      ((bytes[offset + 1] << 16) >>> 0) +
      ((bytes[offset + 2] << 8) >>> 0) +
      bytes[offset + 3] +
      bytes[offset + 4];
    groups.push(String(val % 100000).padStart(5, '0'));
  }
  return groups.join(' ');
}

export async function generateIdentityKeyPair(): Promise<StoredIdentity> {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  );

  const rawPub = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const rawPriv = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const publicJwk = normalizePublicJwk(rawPub);
  const privateJwk = JSON.stringify(rawPriv);
  const fingerprint = await computePublicKeyFingerprint(publicJwk);

  return {
    publicJwk,
    privateJwk,
    fingerprint,
    createdAt: new Date().toISOString(),
  };
}

// ─── INDEXEDDB STORAGE ──────────────────────────────────────────

function openKeyDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveLocalIdentity(userId: string, identity: StoredIdentity): Promise<void> {
  memoryFallback.set(userId, identity);
  const db = await openKeyDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(identity, userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadLocalIdentity(userId: string): Promise<StoredIdentity | null> {
  const db = await openKeyDb();
  if (!db) return memoryFallback.get(userId) || null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(userId);
      req.onsuccess = () => {
        const found = (req.result as StoredIdentity | undefined) || null;
        if (found) memoryFallback.set(userId, found);
        resolve(found || memoryFallback.get(userId) || null);
      };
      req.onerror = () => resolve(memoryFallback.get(userId) || null);
    } catch {
      resolve(memoryFallback.get(userId) || null);
    }
  });
}

export async function deleteLocalIdentity(userId: string): Promise<void> {
  memoryFallback.delete(userId);
  clearDerivedKeyCache();
  const db = await openKeyDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function clearDerivedKeyCache(): void {
  derivedKeyCache.clear();
}

// ─── CONVERSATION AES-256-GCM KEY DERIVATION ────────────────────

async function deriveConversationKey(
  myPrivateJwk: string,
  peerPublicJwk: string,
  myUserId: string,
  peerUserId: string,
): Promise<CryptoKey> {
  const normalizedPeer = normalizePublicJwk(peerPublicJwk);
  const sortedIds = [myUserId, peerUserId].sort().join(':');
  const cacheKey = `${sortedIds}|${normalizedPeer}|${myPrivateJwk.slice(-24)}`;
  const cached = derivedKeyCache.get(cacheKey);
  if (cached) return cached;

  const privKey = await crypto.subtle.importKey(
    'jwk',
    JSON.parse(myPrivateJwk) as JsonWebKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits'],
  );

  const pubKey = await crypto.subtle.importKey(
    'jwk',
    JSON.parse(normalizedPeer) as JsonWebKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const sharedBits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: pubKey },
    privKey,
    256,
  );

  const hkdfBase = await crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);

  const aesKey = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new TextEncoder().encode('sayplaza-e2ee-v1'),
      info: new TextEncoder().encode(sortedIds),
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );

  derivedKeyCache.set(cacheKey, aesKey);
  return aesKey;
}

export async function encryptDirectMessage(params: {
  plaintext: string;
  myPrivateJwk: string;
  peerPublicJwk: string;
  myUserId: string;
  peerUserId: string;
  myFingerprint?: string;
  peerFingerprint?: string;
}): Promise<string> {
  const aesKey = await deriveConversationKey(
    params.myPrivateJwk,
    params.peerPublicJwk,
    params.myUserId,
    params.peerUserId,
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(params.plaintext);
  const cipherBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);

  const envelope: E2eeEnvelope = {
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuffer)),
    ...(params.myFingerprint ? { sk: params.myFingerprint.slice(0, 12) } : {}),
    ...(params.peerFingerprint ? { rk: params.peerFingerprint.slice(0, 12) } : {}),
  };

  return `${E2EE_PREFIX}${JSON.stringify(envelope)}]`;
}

export async function decryptDirectMessage(params: {
  content: string;
  myPrivateJwk: string;
  peerPublicJwk: string;
  myUserId: string;
  peerUserId: string;
}): Promise<string | null> {
  const envelope = parseEncryptedEnvelope(params.content);
  if (!envelope) return params.content;

  try {
    const aesKey = await deriveConversationKey(
      params.myPrivateJwk,
      params.peerPublicJwk,
      params.myUserId,
      params.peerUserId,
    );

    const iv = base64ToBytes(envelope.iv);
    const ct = base64ToBytes(envelope.ct);
    const plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      aesKey,
      ct as BufferSource,
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    return null;
  }
}

// ─── PIN / PASSPHRASE KEY BACKUP (PBKDF2-SHA256 + AES-256-GCM) ──

async function deriveWrappingKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: salt as BufferSource,
      iterations,
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function wrapIdentityWithPassphrase(
  identity: StoredIdentity,
  passphrase: string,
): Promise<{
  public_key_jwk: string;
  key_fingerprint: string;
  encrypted_private_key: string;
  backup_salt: string;
  backup_iv: string;
  backup_iterations: number;
}> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const wrappingKey = await deriveWrappingKey(passphrase, salt, PBKDF2_ITERATIONS);

  const secretPayload = new TextEncoder().encode(
    JSON.stringify({
      publicJwk: identity.publicJwk,
      privateJwk: identity.privateJwk,
    }),
  );

  const encryptedBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    wrappingKey,
    secretPayload,
  );

  return {
    public_key_jwk: identity.publicJwk,
    key_fingerprint: identity.fingerprint,
    encrypted_private_key: bytesToBase64(new Uint8Array(encryptedBuffer)),
    backup_salt: bytesToBase64(salt),
    backup_iv: bytesToBase64(iv),
    backup_iterations: PBKDF2_ITERATIONS,
  };
}

export async function unwrapIdentityWithPassphrase(params: {
  encrypted_private_key: string;
  backup_salt: string;
  backup_iv: string;
  backup_iterations: number;
  passphrase: string;
}): Promise<StoredIdentity> {
  const salt = base64ToBytes(params.backup_salt);
  const iv = base64ToBytes(params.backup_iv);
  const ciphertext = base64ToBytes(params.encrypted_private_key);
  const wrappingKey = await deriveWrappingKey(
    params.passphrase,
    salt,
    params.backup_iterations || PBKDF2_ITERATIONS,
  );

  let plainBuffer: ArrayBuffer;
  try {
    plainBuffer = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      wrappingKey,
      ciphertext as BufferSource,
    );
  } catch {
    throw new Error('Incorrect 6-digit PIN');
  }

  const parsed = JSON.parse(new TextDecoder().decode(plainBuffer)) as {
    publicJwk?: string;
    privateJwk?: string;
  };
  if (!parsed?.publicJwk || !parsed?.privateJwk) {
    throw new Error('Corrupted key backup');
  }

  const publicJwk = normalizePublicJwk(parsed.publicJwk);
  const fingerprint = await computePublicKeyFingerprint(publicJwk);

  return {
    publicJwk,
    privateJwk: parsed.privateJwk,
    fingerprint,
    createdAt: new Date().toISOString(),
  };
}
