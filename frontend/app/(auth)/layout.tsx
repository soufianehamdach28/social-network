'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { BrandMark } from '@/components/ui/BrandMark';
import { SidebarLegalFooter } from '@/components/legal/SidebarLegalFooter';
import { Heart, MessageCircle, Bookmark, Users, Sparkles, ShieldCheck } from 'lucide-react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace('/');
    }
  }, [isAuthenticated, isLoading, router]);

  if (!isLoading && isAuthenticated) {
    return null;
  }

  return (
    <div className="x-auth-grid">
      {/* Desktop Editorial Brand Showcase */}
      <aside className="x-auth-hero" aria-label="About Sayplaza">
        {/* Subtle architectural dot grid + low-key crimson ambient glow */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'radial-gradient(color-mix(in srgb, var(--text-primary) 10%, transparent) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
            maskImage: 'radial-gradient(ellipse 80% 75% at 45% 42%, black 40%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 80% 75% at 45% 42%, black 40%, transparent 100%)',
            pointerEvents: 'none',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: '-120px',
            left: '-80px',
            width: 380,
            height: 380,
            borderRadius: '50%',
            background: 'radial-gradient(circle, var(--accent-muted) 0%, transparent 70%)',
            filter: 'blur(32px)',
            pointerEvents: 'none',
          }}
        />

        {/* Top Wordmark */}
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Link
            href="/about"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 11,
              textDecoration: 'none',
            }}
          >
            <BrandMark size={36} />
            <span
              style={{
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: 'var(--text-primary)',
              }}
            >
              Sayplaza
            </span>
          </Link>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '5px 11px',
              borderRadius: 999,
              border: '1px solid var(--border-strong)',
              background: 'color-mix(in srgb, var(--bg-base) 72%, transparent)',
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: 'var(--accent)',
              }}
            />
            Public Square
          </span>
        </div>

        {/* Center Headline + Live Editorial Product Preview */}
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            maxWidth: 460,
            width: '100%',
            margin: '36px auto',
          }}
        >
          <h1
            style={{
              fontSize: 'clamp(1.9rem, 3vw, 2.65rem)',
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.035em',
              marginBottom: 14,
              color: 'var(--text-primary)',
            }}
          >
            Where real conversations gather
            <span style={{ color: 'var(--accent)' }}>.</span>
          </h1>
          <p
            style={{
              fontSize: 15,
              lineHeight: 1.6,
              color: 'var(--text-secondary)',
              marginBottom: 30,
              maxWidth: '42ch',
            }}
          >
            Share moments, discover voices across interest-based communities, and message friends
            in real time — without the noise.
          </p>

          {/* Stylized Sayplaza Mini Feed + Chat Preview */}
          <div style={{ position: 'relative', paddingBottom: 40 }}>
            {/* Sample Post Card */}
            <div
              style={{
                background: 'var(--bg-base)',
                border: '1px solid var(--border-strong)',
                borderRadius: 18,
                padding: '16px 18px',
                boxShadow: 'var(--shadow-md)',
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-strong)',
                      color: 'var(--text-primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12.5,
                      fontWeight: 700,
                    }}
                  >
                    ML
                  </div>
                  <div style={{ lineHeight: 1.25 }}>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                      }}
                    >
                      Maya Lin
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      @mayalin · 4m
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Urban Photography
                </span>
              </div>

              <p
                style={{
                  margin: '0 0 12px',
                  fontSize: 14,
                  lineHeight: 1.5,
                  color: 'var(--text-primary)',
                }}
              >
                Golden hour walk by the waterfront was unreal tonight. Who&apos;s bringing a 35mm
                to Sunday&apos;s meetup?{' '}
                <span style={{ color: 'var(--accent)', fontWeight: 600 }}>#streetphoto</span>
              </p>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 18,
                  color: 'var(--text-secondary)',
                  fontSize: 12.5,
                  fontWeight: 500,
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    color: 'var(--accent)',
                    fontWeight: 600,
                  }}
                >
                  <Heart size={14} fill="currentColor" />
                  148
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <MessageCircle size={14} />
                  24
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Bookmark size={14} />
                  19
                </span>
              </div>
            </div>

            {/* Overlapping Real-Time Message Preview */}
            <div
              style={{
                position: 'absolute',
                right: 12,
                bottom: 0,
                width: 'min(310px, 88%)',
                background: 'color-mix(in srgb, var(--bg-elevated) 92%, var(--bg-base))',
                border: '1px solid var(--border-strong)',
                borderRadius: 16,
                padding: '11px 14px',
                boxShadow: 'var(--shadow-lg)',
                display: 'flex',
                alignItems: 'center',
                gap: 11,
              }}
            >
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: 'var(--cta-bg)',
                    color: 'var(--cta-text)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  VH
                </div>
                <span
                  style={{
                    position: 'absolute',
                    right: -1,
                    bottom: -1,
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: 'var(--success)',
                    border: '2px solid var(--bg-elevated)',
                  }}
                />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 2,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                    }}
                  >
                    Vincent Haley
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Active now</span>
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
                  Count me in — bringing two extra rolls!
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Monochrome Feature Strip */}
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 14,
            paddingTop: 20,
            borderTop: '1px solid var(--border)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
            <Sparkles size={15} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 12.5, lineHeight: 1.4, color: 'var(--text-secondary)' }}>
              Signal-ranked timeline &amp; discovery
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
            <Users size={15} style={{ color: 'var(--text-primary)', flexShrink: 0, marginTop: 2 }} />
            <span style={{ fontSize: 12.5, lineHeight: 1.4, color: 'var(--text-secondary)' }}>
              Real-time DMs &amp; communities
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
            <ShieldCheck
              size={15}
              style={{ color: 'var(--text-primary)', flexShrink: 0, marginTop: 2 }}
            />
            <span style={{ fontSize: 12.5, lineHeight: 1.4, color: 'var(--text-secondary)' }}>
              Granular audience &amp; privacy controls
            </span>
          </div>
        </div>
      </aside>

      {/* Right Auth Form Column */}
      <main className="x-auth-panel">
        <div style={{ width: '100%', maxWidth: 408 }}>
          {/* Compact Mobile Brand Header (hidden on desktop) */}
          <div className="x-auth-mobile-brand">
            <BrandMark size={34} />
            <span
              style={{
                fontSize: 22,
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: 'var(--text-primary)',
              }}
            >
              Sayplaza
            </span>
          </div>

          {children}

          <div style={{ marginTop: 24 }}>
            <SidebarLegalFooter centered />
          </div>
        </div>
      </main>
    </div>
  );
}
