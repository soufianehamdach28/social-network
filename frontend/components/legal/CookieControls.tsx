'use client';

import { useEffect, useState } from 'react';
import { Trash2, Check, Sun, Moon, Monitor, Shield } from 'lucide-react';
import { useThemeStore, ThemePreference } from '@/store/useThemeStore';

export function CookieControls() {
  const { preference, theme, setPreference } = useThemeStore();
  const [recentCount, setRecentCount] = useState(0);
  const [hasSession, setHasSession] = useState(false);
  const [cleared, setCleared] = useState(false);

  const readStorageState = () => {
    if (typeof window === 'undefined') return;
    try {
      setHasSession(Boolean(localStorage.getItem('access_token')));
      const raw = localStorage.getItem('sayplaza_recent_searches');
      const parsed = raw ? JSON.parse(raw) : [];
      setRecentCount(Array.isArray(parsed) ? parsed.length : 0);
    } catch {
      setRecentCount(0);
    }
  };

  useEffect(() => {
    readStorageState();
  }, []);

  const handleClearRecent = () => {
    try {
      localStorage.removeItem('sayplaza_recent_searches');
      setRecentCount(0);
      setCleared(true);
      setTimeout(() => setCleared(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <section
      id="manage-preferences"
      style={{
        scrollMarginTop: 92,
        padding: '22px 24px',
        borderRadius: 16,
        border: '1px solid var(--border)',
        background: 'var(--bg-surface)',
      }}
    >
      <div style={{ marginBottom: 18 }}>
        <h2 style={{ fontSize: 18, fontWeight: 800, margin: '0 0 6px', color: 'var(--text-primary)' }}>
          Manage your browser storage
        </h2>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
          Inspect and control the active keys stored by Sayplaza on this browser right now.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* 1. Essential Session Token */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 16px',
            borderRadius: 12,
            background: 'var(--bg-base)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
              <code style={{ fontSize: 13, fontWeight: 700 }}>access_token</code>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 9999,
                  background: 'var(--accent-muted)',
                  color: 'var(--accent)',
                }}
              >
                Strictly necessary
              </span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {hasSession
                ? 'Active authenticated session on this device. Cleared automatically on sign out.'
                : 'No active session stored right now.'}
            </div>
          </div>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12.5,
              fontWeight: 600,
              color: 'var(--text-muted)',
              flexShrink: 0,
            }}
          >
            <Shield size={14} />
            Always on
          </span>
        </div>

        {/* 2. Theme Preference */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 16px',
            borderRadius: 12,
            background: 'var(--bg-base)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
              <code style={{ fontSize: 13, fontWeight: 700 }}>sayplaza_theme_preference</code>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: 9999,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-secondary)',
                }}
              >
                Preference
              </span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {preference === 'system' ? (
                <>
                  Following <strong style={{ color: 'var(--text-primary)' }}>System</strong> (currently{' '}
                  {theme}).
                </>
              ) : (
                <>
                  Manually set to <strong style={{ color: 'var(--text-primary)' }}>{preference}</strong>{' '}
                  mode.
                </>
              )}
            </div>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {(
              [
                { id: 'system', label: 'System', Icon: Monitor },
                { id: 'light', label: 'Light', Icon: Sun },
                { id: 'dark', label: 'Dark', Icon: Moon },
              ] as { id: ThemePreference; label: string; Icon: typeof Monitor }[]
            ).map(({ id, label, Icon }) => {
              const active = preference === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreference(id)}
                  className={active ? 'btn btn-cta btn-sm' : 'btn btn-secondary btn-sm'}
                >
                  <Icon size={13} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Recent Searches */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 16px',
            borderRadius: 12,
            background: 'var(--bg-base)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
              <code style={{ fontSize: 13, fontWeight: 700 }}>sayplaza_recent_searches</code>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: 9999,
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-secondary)',
                }}
              >
                Preference
              </span>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              {recentCount === 0
                ? 'No recent search terms stored locally.'
                : `${recentCount} recent search ${recentCount === 1 ? 'term' : 'terms'} stored on this device.`}
            </div>
          </div>
          <button
            type="button"
            onClick={handleClearRecent}
            disabled={recentCount === 0 && !cleared}
            className={`btn btn-secondary btn-sm ${recentCount === 0 && !cleared ? 'btn-disabled' : ''}`}
          >
            {cleared ? <Check size={14} /> : <Trash2 size={14} />}
            <span>{cleared ? 'Cleared' : 'Clear history'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
