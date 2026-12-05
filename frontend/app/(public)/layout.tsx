'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';

const TOP_NAV = [
  { href: '/tos', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/help/cookies', label: 'Cookies' },
  { href: '/help/accessibility', label: 'Accessibility' },
  { href: '/about', label: 'About' },
];

export default function PublicPortalLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const portalContext = pathname.startsWith('/help')
    ? 'Help Center'
    : pathname === '/about'
      ? 'About'
      : 'Legal';

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: 'var(--bg-base)',
        color: 'var(--text-primary)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <style>{`
        .sp-portal-nav {
          display: none;
          align-items: center;
          gap: 4px;
        }
        .sp-portal-nav-link {
          padding: 7px 12px;
          border-radius: 9999px;
          font-size: 13.5px;
          font-weight: 500;
          color: var(--text-secondary);
          text-decoration: none;
          transition: color 140ms ease, background 140ms ease;
        }
        .sp-portal-nav-link:hover {
          color: var(--text-primary);
          background: var(--bg-hover-pill);
        }
        .sp-portal-nav-link.active {
          color: var(--text-primary);
          font-weight: 700;
          background: var(--bg-hover-pill);
        }
        .sp-portal-theme-btn {
          margin: 0;
          width: 34px;
          height: 34px;
          padding: 0;
          border-radius: 9999px;
          background: var(--bg-surface);
          border: 1px solid var(--border);
          color: var(--text-secondary);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
        }
        .sp-portal-theme-btn:hover {
          background: var(--bg-elevated);
          color: var(--text-primary);
          border-color: var(--border-strong);
        }
        .sp-portal-footer-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 28px 24px;
        }
        .sp-portal-footer-link {
          color: var(--text-secondary);
          text-decoration: none;
          font-size: 13.5px;
          transition: color 140ms ease;
        }
        .sp-portal-footer-link:hover {
          color: var(--text-primary);
          text-decoration: underline;
        }
        @media (min-width: 768px) {
          .sp-portal-nav {
            display: flex;
          }
          .sp-portal-footer-grid {
            grid-template-columns: 1.5fr 1fr 1fr 1fr;
          }
        }
      `}</style>

      {/* Minimalist Sticky Portal Header */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: 'var(--bg-glass)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            maxWidth: 1080,
            margin: '0 auto',
            padding: '12px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          {/* Left: Brand + Portal Context */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <Link
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 9,
                textDecoration: 'none',
                color: 'var(--text-primary)',
              }}
            >
              <BrandMark size={28} />
              <span style={{ fontSize: 16.5, fontWeight: 800, letterSpacing: '-0.02em' }}>
                Sayplaza
              </span>
            </Link>
            <span style={{ color: 'var(--border-strong)', fontSize: 18, userSelect: 'none' }}>/</span>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {portalContext}
            </span>
          </div>

          {/* Center: Clean Desktop Portal Nav */}
          <nav aria-label="Portal navigation" className="sp-portal-nav">
            {TOP_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`sp-portal-nav-link ${pathname === item.href ? 'active' : ''}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right: Open App CTA */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            <Link
              href="/"
              target="_blank"
              className="btn btn-cta btn-sm"
              style={{ height: 34, padding: '0 14px', margin: 0, flexShrink: 0 }}
            >
              <span>Open Sayplaza</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ flex: 1, width: '100%' }}>{children}</main>

      {/* Multi-Column Enterprise Footer */}
      <footer
        style={{
          borderTop: '1px solid var(--border)',
          background: 'var(--bg-surface)',
          padding: '44px 20px 32px',
        }}
      >
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="sp-portal-footer-grid">
            {/* Brand Column */}
            <div style={{ gridColumn: 'span 2 / span 2' }} className="sp-brand-col">
              <style>{`
                @media (min-width: 768px) {
                  .sp-brand-col { grid-column: span 1 / span 1 !important; }
                }
              `}</style>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
                <BrandMark size={26} />
                <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.02em' }}>
                  Sayplaza
                </span>
              </div>
              <p
                style={{
                  fontSize: 13.5,
                  lineHeight: 1.6,
                  color: 'var(--text-secondary)',
                  margin: 0,
                  maxWidth: 260,
                }}
              >
                Your open public square for real-time conversations, communities, and privacy-first sharing.
              </p>
            </div>

            {/* Platform */}
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  color: 'var(--text-primary)',
                  marginBottom: 12,
                }}
              >
                Platform
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <Link href="/" className="sp-portal-footer-link">Home Feed</Link>
                <Link href="/search" className="sp-portal-footer-link">Explore</Link>
                <Link href="/groups" className="sp-portal-footer-link">Communities</Link>
                <Link href="/about" className="sp-portal-footer-link">About Sayplaza</Link>
              </div>
            </div>

            {/* Legal */}
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  color: 'var(--text-primary)',
                  marginBottom: 12,
                }}
              >
                Legal
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <Link href="/tos" className="sp-portal-footer-link">Terms of Service</Link>
                <Link href="/privacy" className="sp-portal-footer-link">Privacy Policy</Link>
              </div>
            </div>

            {/* Help Center */}
            <div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                  color: 'var(--text-primary)',
                  marginBottom: 12,
                }}
              >
                Help Center
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                <Link href="/help/cookies" className="sp-portal-footer-link">Cookie Policy</Link>
                <Link href="/help/accessibility" className="sp-portal-footer-link">Accessibility</Link>
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 36,
              paddingTop: 20,
              borderTop: '1px solid var(--border)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              fontSize: 12.5,
              color: 'var(--text-muted)',
            }}
          >
            <span>© 2026 Sayplaza · Your Public Square</span>
            <span>Editorial Monochrome · Built for speed &amp; privacy</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
