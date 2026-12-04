'use client';

import { useEffect, useState } from 'react';
import { useAuthStore } from '@/store/useAuthStore';
import { BrandMark } from './BrandMark';

const MIN_DISPLAY_MS = 550;
const SLOW_NETWORK_MS = 3500;
const FADE_OUT_MS = 280;

export function SplashScreen() {
  const isAuthLoading = useAuthStore((state) => state.isLoading);
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  const [isSlowConnection, setIsSlowConnection] = useState(false);
  const [isFading, setIsFading] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Short minimum display window to prevent 1-frame flash on fast connections
  useEffect(() => {
    const minTimer = setTimeout(() => setMinTimeElapsed(true), MIN_DISPLAY_MS);
    const slowTimer = setTimeout(() => setIsSlowConnection(true), SLOW_NETWORK_MS);

    return () => {
      clearTimeout(minTimer);
      clearTimeout(slowTimer);
    };
  }, []);

  // Trigger fade-out once auth bootstrap completes & minimum display elapsed
  useEffect(() => {
    if (!isAuthLoading && minTimeElapsed && !isFading) {
      setIsFading(true);
    }
  }, [isAuthLoading, minTimeElapsed, isFading]);

  // Separate effect so setting isFading(true) never cancels its own unmount timer
  useEffect(() => {
    if (!isFading) return;
    const unmountTimer = setTimeout(() => {
      setIsDismissed(true);
    }, FADE_OUT_MS);
    return () => clearTimeout(unmountTimer);
  }, [isFading]);

  if (isDismissed) return null;

  return (
    <div
      className={`splash-overlay${isFading ? ' splash-overlay-exit' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Loading Sayplaza"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        height: '100dvh',
        width: '100vw',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background: 'var(--bg-base)',
        color: 'var(--text-primary)',
        opacity: isFading ? 0 : 1,
        transform: isFading ? 'scale(1.02)' : 'scale(1)',
        pointerEvents: isFading ? 'none' : 'auto',
        transition: 'opacity 280ms ease, transform 280ms ease',
      }}
    >
      <div
        className="splash-content"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 16,
        }}
      >
        <div
          className="splash-logo-wrap"
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span className="splash-ring" aria-hidden="true" />
          <BrandMark size={72} />
        </div>

        <div
          className="splash-wordmark"
          style={{
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: '-0.03em',
            color: 'var(--text-primary)',
          }}
        >
          Sayplaza
        </div>

        <div
          className="splash-bar-track"
          aria-hidden="true"
          style={{
            width: 148,
            height: 3,
            borderRadius: 9999,
            background: 'var(--border)',
            overflow: 'hidden',
          }}
        >
          <div className="splash-bar-fill" />
        </div>

        <p
          className="splash-status"
          style={{
            fontSize: 13,
            color: 'var(--text-secondary)',
            minHeight: 20,
            margin: 0,
          }}
        >
          {isSlowConnection && isAuthLoading
            ? 'Still connecting — slow network detected...'
            : 'Loading your public square...'}
        </p>
      </div>
    </div>
  );
}
