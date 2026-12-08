'use client';

import { useState, useEffect } from 'react';
import {
  Lock,
  ShieldCheck,
  KeyRound,
  Copy,
  Check,
  AlertTriangle,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { useE2eeStore } from '@/store/useE2eeStore';

interface EncryptionModalProps {
  open: boolean;
  onClose: () => void;
  /** Optional peer info when opened from a specific 1-on-1 chat thread */
  peer?: {
    id: string;
    name: string;
  } | null;
  initialView?: 'security' | 'backup';
}

export function EncryptionModal({
  open,
  onClose,
  peer = null,
  initialView = 'security',
}: EncryptionModalProps) {
  const { toast } = useToast();
  const {
    status,
    myIdentity,
    hasBackup,
    backupUpdatedAt,
    peerKeys,
    fetchPeerKey,
    getSafetyNumber,
    createOrUpdateBackup,
    restoreFromBackup,
    removeBackup,
    resetAndGenerateFreshKey,
  } = useE2eeStore();

  const [view, setView] = useState<'security' | 'backup'>(
    peer && initialView === 'security' ? 'security' : 'backup',
  );
  const [safetyNumber, setSafetyNumber] = useState<string | null>(null);
  const [copiedSafety, setCopiedSafety] = useState(false);

  // Backup / Recovery form state
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [confirmFreshReset, setConfirmFreshReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setPin('');
    setConfirmPin('');
    setConfirmFreshReset(false);
    setView(status === 'needs_recovery' ? 'backup' : peer ? initialView : 'backup');
  }, [open, status, peer, initialView]);

  useEffect(() => {
    if (!open || !peer?.id) {
      setSafetyNumber(null);
      return;
    }
    let cancelled = false;
    void fetchPeerKey(peer.id).then(() => {
      void getSafetyNumber(peer.id).then((num) => {
        if (!cancelled) setSafetyNumber(num);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [open, peer?.id, fetchPeerKey, getSafetyNumber, myIdentity?.fingerprint]);

  const peerKey = peer?.id ? peerKeys[peer.id] : undefined;
  const isThreadEncrypted = Boolean(status === 'ready' && peerKey?.hasKey);

  const handleCopySafety = async () => {
    if (!safetyNumber) return;
    try {
      await navigator.clipboard.writeText(safetyNumber);
      setCopiedSafety(true);
      toast('Safety number copied', 'success');
      setTimeout(() => setCopiedSafety(false), 1800);
    } catch {
      toast('Could not copy safety number', 'error');
    }
  };

  const handlePinInput = (raw: string, setter: (v: string) => void) => {
    setter(raw.replace(/\D/g, '').slice(0, 6));
  };

  const handleSaveBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError('');

    if (!/^\d{6}$/.test(pin)) {
      setError('Enter a 6-digit numeric PIN.');
      return;
    }
    if (pin !== confirmPin) {
      setError('PINs do not match.');
      return;
    }

    setIsBusy(true);
    try {
      await createOrUpdateBackup(pin);
      setPin('');
      setConfirmPin('');
      toast('6-digit PIN backup saved', 'success');
    } catch (err: any) {
      setError(err?.message || 'Could not save PIN backup.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || pin.length !== 6) return;
    setError('');
    setIsBusy(true);
    try {
      await restoreFromBackup(pin);
      setPin('');
      toast('Encrypted messages unlocked on this device!', 'success');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Incorrect 6-digit PIN.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleRemoveBackup = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setError('');
    try {
      await removeBackup();
      toast('Server key backup removed (local key stays active)', 'info');
    } catch {
      setError('Could not remove backup.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleFreshReset = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setError('');
    try {
      await resetAndGenerateFreshKey();
      setConfirmFreshReset(false);
      toast('Generated a fresh encryption key for this device', 'info');
      onClose();
    } catch {
      setError('Could not generate a new key.');
    } finally {
      setIsBusy(false);
    }
  };

  const safetyGroups = safetyNumber ? safetyNumber.split(' ') : [];

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!isBusy) onClose();
      }}
      title={
        status === 'needs_recovery'
          ? 'Unlock encrypted messages'
          : view === 'security' && peer
            ? 'End-to-end encryption'
            : 'Encryption key backup'
      }
      size="sm"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Tab switcher when opened from a 1-on-1 chat and keys are ready */}
        {peer && status === 'ready' && (
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setView('security')}
              style={{
                flex: 1,
                height: 32,
                borderRadius: 999,
                border: view === 'security' ? '1px solid transparent' : '1px solid var(--border)',
                background: view === 'security' ? 'var(--cta-bg)' : 'transparent',
                color: view === 'security' ? 'var(--cta-text)' : 'var(--text-secondary)',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              Safety number
            </button>
            <button
              type="button"
              onClick={() => setView('backup')}
              style={{
                flex: 1,
                height: 32,
                borderRadius: 999,
                border: view === 'backup' ? '1px solid transparent' : '1px solid var(--border)',
                background: view === 'backup' ? 'var(--cta-bg)' : 'transparent',
                color: view === 'backup' ? 'var(--cta-text)' : 'var(--text-secondary)',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              Key backup
            </button>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {/* VIEW 1: THREAD SAFETY NUMBER VERIFICATION */}
        {view === 'security' && peer && status !== 'needs_recovery' && (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                padding: '12px 14px',
                borderRadius: 14,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
              }}
            >
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: isThreadEncrypted ? 'var(--accent-muted)' : 'var(--bg-elevated)',
                  color: isThreadEncrypted ? 'var(--accent)' : 'var(--text-muted)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {isThreadEncrypted ? <ShieldCheck size={18} /> : <Lock size={17} />}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                  {isThreadEncrypted
                    ? `Encrypted with ${peer.name}`
                    : `Waiting for ${peer.name}'s encryption key`}
                </div>
                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: 12.5,
                    lineHeight: 1.48,
                    color: 'var(--text-secondary)',
                  }}
                >
                  {isThreadEncrypted
                    ? 'Messages in this chat are encrypted in your browser with ECDH P-256 and AES-256-GCM before reaching the server.'
                    : `${peer.name} will publish an encryption key automatically the next time they sign in.`}
                </p>
              </div>
            </div>

            {safetyGroups.length > 0 && (
              <div
                style={{
                  padding: '14px',
                  borderRadius: 14,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-elevated)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 10,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      color: 'var(--text-muted)',
                    }}
                  >
                    60-digit safety number
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySafety}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: 'none',
                      border: 'none',
                      color: 'var(--accent)',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {copiedSafety ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedSafety ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '8px 6px',
                    fontFamily: 'var(--font-mono, monospace)',
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    textAlign: 'center',
                    letterSpacing: '0.04em',
                  }}
                >
                  {safetyGroups.map((grp, i) => (
                    <span key={i}>{grp}</span>
                  ))}
                </div>

                <p
                  style={{
                    margin: '10px 0 0',
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    lineHeight: 1.45,
                  }}
                >
                  Compare these numbers with {peer.name} to confirm your conversation is end-to-end
                  verified.
                </p>
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 12px',
                borderRadius: 12,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
                fontSize: 12.5,
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>
                Key backup:{' '}
                <strong style={{ color: 'var(--text-primary)' }}>
                  {hasBackup ? 'Protected with PIN' : 'Not backed up'}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setView('backup')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent)',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {hasBackup ? 'Manage' : 'Set PIN'}
              </button>
            </div>
          </>
        )}

        {/* VIEW 2A: NEW DEVICE RECOVERY */}
        {status === 'needs_recovery' && (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 11,
                padding: '12px 14px',
                borderRadius: 14,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
              }}
            >
              <KeyRound size={18} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 13, lineHeight: 1.48, color: 'var(--text-secondary)' }}>
                Enter your <strong>6-digit PIN</strong> to restore your private key on this browser
                and unlock your encrypted message history.
              </div>
            </div>

            <form
              onSubmit={handleRestore}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                value={pin}
                onChange={(e) => handlePinInput(e.target.value, setPin)}
                placeholder="• • • • • •"
                aria-label="6-digit PIN"
                className="input-field"
                style={{
                  textAlign: 'center',
                  letterSpacing: '0.45em',
                  fontSize: 18,
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono, monospace)',
                }}
                autoFocus
                required
              />
              <button
                type="submit"
                disabled={isBusy || pin.length !== 6}
                className={`btn btn-cta btn-md ${isBusy || pin.length !== 6 ? 'btn-disabled' : ''}`}
              >
                {isBusy ? 'Unlocking...' : 'Unlock with PIN'}
              </button>
            </form>

            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {!confirmFreshReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmFreshReset(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    fontSize: 12.5,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    textAlign: 'left',
                    padding: 0,
                  }}
                >
                  Forgot your PIN? Reset and generate a new encryption key...
                </button>
              ) : (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '1px solid var(--danger, #dc2626)',
                    background: 'var(--danger-muted, rgba(220,38,38,0.08))',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      fontSize: 12.5,
                      color: 'var(--text-primary)',
                      lineHeight: 1.4,
                    }}
                  >
                    <AlertTriangle
                      size={16}
                      style={{ color: 'var(--danger, #dc2626)', flexShrink: 0, marginTop: 1 }}
                    />
                    <span>
                      Generating a new key will replace your old backup. Previous encrypted
                      messages cannot be decrypted with the new key.
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmFreshReset(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={isBusy}
                      onClick={handleFreshReset}
                    >
                      Generate new key
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* VIEW 2B: MANAGE / CREATE KEY BACKUP */}
        {view === 'backup' && status === 'ready' && (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 11,
                padding: '12px 14px',
                borderRadius: 14,
                background: 'var(--bg-surface)',
                border: '1px solid var(--border)',
              }}
            >
              <KeyRound size={18} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
              <div style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                Your private key is stored locally in this browser. Setting a{' '}
                <strong>6-digit PIN</strong> encrypts a backup locally before uploading so you can
                restore your chat history on a new device. The server never sees your PIN.
                {hasBackup && backupUpdatedAt && (
                  <div style={{ marginTop: 6, color: 'var(--text-primary)', fontWeight: 600 }}>
                    Last backed up {new Date(backupUpdatedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            </div>

            <form
              onSubmit={handleSaveBackup}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                {hasBackup ? 'New 6-digit PIN' : '6-digit PIN'}
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="new-password"
                value={pin}
                onChange={(e) => handlePinInput(e.target.value, setPin)}
                placeholder="• • • • • •"
                aria-label="6-digit PIN"
                className="input-field"
                style={{
                  textAlign: 'center',
                  letterSpacing: '0.45em',
                  fontSize: 18,
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono, monospace)',
                }}
                required
              />
              <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Confirm 6-digit PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="new-password"
                value={confirmPin}
                onChange={(e) => handlePinInput(e.target.value, setConfirmPin)}
                placeholder="• • • • • •"
                aria-label="Confirm 6-digit PIN"
                className="input-field"
                style={{
                  textAlign: 'center',
                  letterSpacing: '0.45em',
                  fontSize: 18,
                  fontWeight: 700,
                  fontFamily: 'var(--font-mono, monospace)',
                }}
                required
              />
              <button
                type="submit"
                disabled={isBusy || pin.length !== 6 || confirmPin.length !== 6}
                className={`btn btn-cta btn-md ${
                  isBusy || pin.length !== 6 || confirmPin.length !== 6 ? 'btn-disabled' : ''
                }`}
                style={{ marginTop: 4 }}
              >
                {isBusy
                  ? 'Saving PIN...'
                  : hasBackup
                    ? 'Update 6-digit PIN'
                    : 'Save 6-digit PIN'}
              </button>
            </form>

            {myIdentity && (
              <div
                style={{
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                  fontFamily: 'var(--font-mono, monospace)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  paddingTop: 4,
                }}
              >
                <span>Key ID: {myIdentity.fingerprint.slice(0, 16).toUpperCase()}</span>
                {hasBackup && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleRemoveBackup}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      background: 'none',
                      border: 'none',
                      color: 'var(--danger, #dc2626)',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    <Trash2 size={12} />
                    <span>Remove backup</span>
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {status === 'unsupported' && (
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Web Crypto API is unavailable in this browser context. Use HTTPS or localhost to enable
            end-to-end encryption.
          </div>
        )}

        {status === 'initializing' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '16px 0',
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            <RefreshCw size={14} className="animate-spin" />
            <span>Initializing encryption keys...</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
