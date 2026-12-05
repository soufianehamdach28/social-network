'use client';

import { useState, useRef, useEffect } from 'react';
import { MoreHorizontal, Info, Compass, Users, ArrowUpRight } from 'lucide-react';

interface SidebarLegalFooterProps {
  centered?: boolean;
}

const PRIMARY_LINKS = [
  { href: '/tos', label: 'Terms of Service' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/help/cookies', label: 'Cookie Policy' },
  { href: '/help/accessibility', label: 'Accessibility' },
  { href: '/about', label: 'About Sayplaza' },

];

const MORE_MENU_ITEMS = [
  { href: '/about', label: 'About Sayplaza', desc: 'Our mission & platform', icon: Info, external: true },
];

export function SidebarLegalFooter({ centered = false }: SidebarLegalFooterProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [moreOpen]);

  return (
    <footer
      style={{
        padding: centered ? '22px 0 0' : '4px 14px 18px',
        fontSize: 12,
        lineHeight: 1.75,
        color: 'var(--text-muted)',
      }}
    >
      <style>{`
        .sp-rail-legal-link {
          color: var(--text-secondary);
          text-decoration: none;
          transition: color 140ms ease;
        }
        .sp-rail-legal-link:hover {
          color: var(--text-primary);
          text-decoration: underline;
        }
        .sp-rail-more-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 9px 12px;
          border-radius: 10px;
          text-decoration: none;
          color: var(--text-primary);
          transition: background 140ms ease;
        }
        .sp-rail-more-item:hover {
          background: var(--bg-hover-pill);
        }
      `}</style>

      <nav
        aria-label="Legal and policy links"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: centered ? 'center' : 'flex-start',
          gap: '2px 0',
        }}
      >
        {PRIMARY_LINKS.map((item) => (
          <span
            key={item.href}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              marginRight: 10,
            }}
          >
            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="sp-rail-legal-link"
            >
              {item.label}
            </a>
          </span>
        ))}

        <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
          © 2026 Sayplaza
        </span>
      </nav>
    </footer>
  );
}
