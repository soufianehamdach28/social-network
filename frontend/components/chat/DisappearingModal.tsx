'use client';

import { useState } from 'react';
import { Timer, Check } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import { useChatStore } from '@/store/useChatStore';

export const DISAPPEARING_OPTIONS = [
  { seconds: null, shortLabel: 'Off', label: 'Off', desc: 'Messages stay until deleted' },
  { seconds: 60, shortLabel: '1m', label: '1 minute', desc: 'Disappears 1 minute after sending' },
  { seconds: 300, shortLabel: '5m', label: '5 minutes', desc: 'Disappears 5 minutes after sending' },
  { seconds: 3600, shortLabel: '1h', label: '1 hour', desc: 'Disappears 1 hour after sending' },
  { seconds: 86400, shortLabel: '24h', label: '24 hours', desc: 'Disappears 24 hours after sending' },
  { seconds: 604800, shortLabel: '7d', label: '7 days', desc: 'Disappears 7 days after sending' },
] as const;

export function formatDisappearingShort(seconds?: number | null): string | null {
  if (!seconds || seconds <= 0) return null;
  const match = DISAPPEARING_OPTIONS.find((o) => o.seconds === seconds);
  if (match) return match.shortLabel;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

export function formatDisappearingFull(seconds?: number | null): string {
  if (!seconds || seconds <= 0) return 'Off';
  const match = DISAPPEARING_OPTIONS.find((o) => o.seconds === seconds);
  if (match) return match.label;
  return formatDisappearingShort(seconds) || 'Off';
}

export function formatRemainingExpiry(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expiring now';
  const secs = Math.ceil(diffMs / 1000);
  if (secs < 60) return `Disappears in ${secs}s`;
  const mins = Math.ceil(secs / 60);
  if (mins < 60) return `Disappears in ${mins}m`;
  const hrs = Math.ceil(mins / 60);
  if (hrs < 24) return `Disappears in ${hrs}h`;
  const days = Math.ceil(hrs / 24);
  return `Disappears in ${days}d`;
}

interface DisappearingModalProps {
  open: boolean;
  onClose: () => void;
  chatId: string;
  currentSeconds?: number | null;
}

export function DisappearingModal({
  open,
  onClose,
  chatId,
  currentSeconds = null,
}: DisappearingModalProps) {
  const { setDisappearingTimer } = useChatStore();
  const { toast } = useToast();
  const [saving, setSaving] = useState<number | null | 'none'>('none');

  const normalizedCurrent = currentSeconds && currentSeconds > 0 ? currentSeconds : null;

  const handleSelect = async (seconds: number | null) => {
    if (saving !== 'none') return;
    if (seconds === normalizedCurrent) {
      onClose();
      return;
    }

    setSaving(seconds);
    try {
      await setDisappearingTimer(chatId, seconds);
      toast(
        seconds
          ? `Disappearing messages set to ${formatDisappearingFull(seconds)}`
          : 'Disappearing messages turned off',
        'success',
      );
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Could not update disappearing timer';
      toast(Array.isArray(msg) ? msg[0] : String(msg), 'error');
    } finally {
      setSaving('none');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Disappearing messages" size="sm">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 11,
            padding: '11px 13px',
            borderRadius: 14,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          <Timer size={18} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 1 }} />
          <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.48, color: 'var(--text-secondary)' }}>
            New messages sent in this conversation will automatically disappear for everyone after
            the selected timer. Earlier messages aren&apos;t affected.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {DISAPPEARING_OPTIONS.map((opt) => {
            const active = opt.seconds === normalizedCurrent;
            const isSavingThis = saving === opt.seconds;
            return (
              <button
                key={String(opt.seconds)}
                type="button"
                disabled={saving !== 'none'}
                onClick={() => handleSelect(opt.seconds)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '11px 13px',
                  borderRadius: 12,
                  border: active
                    ? '1px solid var(--accent)'
                    : '1px solid var(--border)',
                  background: active ? 'var(--accent-muted)' : 'var(--bg-elevated)',
                  cursor: saving !== 'none' ? 'default' : 'pointer',
                  textAlign: 'left',
                  fontFamily: 'inherit',
                  transition: 'border-color 140ms ease, background 140ms ease',
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color: active ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    {opt.label}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 1 }}>
                    {opt.desc}
                  </div>
                </div>
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    border: active ? 'none' : '1.5px solid var(--border-strong)',
                    background: active ? 'var(--accent)' : 'transparent',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {active && <Check size={13} />}
                  {isSavingThis && !active && (
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>…</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
