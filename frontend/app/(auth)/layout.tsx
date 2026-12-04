'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { BrandMark } from '@/components/ui/BrandMark';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Sparkles, MessageCircle, Users } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace('/');
    }
  }, [isAuthenticated, isLoading, router]);

  return (
    <div className="x-auth-grid">
      {/* Top-right Theme Toggle */}
      <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 10 }}>
        <ThemeToggle />
      </div>

      {/* Left Sayplaza Brand Showcase */}
      <div className="x-auth-hero">
        <div style={{ maxWidth: 440, margin: '0 auto', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <BrandMark size={40} />
            <span
              style={{
                fontSize: 26,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: 'var(--text-primary)',
              }}
            >
              Sayplaza
            </span>
          </div>

          <h1
            style={{
              fontSize: 'clamp(1.65rem, 3.5vw, 2.75rem)',
              fontWeight: 800,
              lineHeight: 1.15,
              marginBottom: 10,
              color: 'var(--text-primary)',
            }}
          >
            Your open public square.
          </h1>
          <p
            style={{
              fontSize: 15,
              lineHeight: 1.55,
              color: 'var(--text-secondary)',
              marginBottom: 24,
            }}
          >
            Share moments, discover conversations ranked by real engagement, join communities, and
            message friends in real time.
          </p>

          <div className="x-auth-features">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'var(--accent-muted)',
                  color: 'var(--accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Sparkles size={18} />
              </span>
              <span style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500 }}>
                Smart personalized timeline &amp; trending discovery
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'var(--success-muted)',
                  color: 'var(--success)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <MessageCircle size={18} />
              </span>
              <span style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500 }}>
                Instant WebSocket DMs, group chats, and live alerts
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'var(--info-muted)',
                  color: 'var(--info)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Users size={18} />
              </span>
              <span style={{ fontSize: 14, color: 'var(--text-primary)', fontWeight: 500 }}>
                Interest-based communities, events, and granular privacy
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Auth Form Column */}
      <div className="x-auth-panel">
        <div style={{ width: '100%', maxWidth: 400 }}>{children}</div>
      </div>
    </div>
  );
}
