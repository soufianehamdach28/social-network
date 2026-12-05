'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  ChevronDown,
  Check,
  Link2,
  ArrowLeft,
  ArrowRight,
  Clock,
  Calendar,
} from 'lucide-react';

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: {
    label: string;
    text: string;
  };
}

export interface LegalDocLink {
  href: string;
  label: string;
  category: string;
}

interface LegalDocumentViewProps {
  portal: 'Legal' | 'Help Center';
  title: string;
  subtitle: string;
  effectiveDate: string;
  readTime: string;
  takeaways: string[];
  sections: LegalSection[];
  extraContent?: React.ReactNode;
  prevDoc?: LegalDocLink;
  nextDoc?: LegalDocLink;
  currentPath: string;
}

const RELATED_DOCS = [
  { href: '/tos', label: 'Terms of Service' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/help/cookies', label: 'Cookie Policy' },
  { href: '/help/accessibility', label: 'Accessibility' },
  { href: '/about', label: 'About Sayplaza' },
];

export function LegalDocumentView({
  portal,
  title,
  subtitle,
  effectiveDate,
  readTime,
  takeaways,
  sections,
  extraContent,
  prevDoc,
  nextDoc,
  currentPath,
}: LegalDocumentViewProps) {
  const [activeId, setActiveId] = useState<string>(sections[0]?.id || '');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  // Scroll-spy via IntersectionObserver
  useEffect(() => {
    if (sections.length === 0) return;

    const elements = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-96px 0px -65% 0px',
        threshold: 0.05,
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [sections]);

  const copyAnchor = (id: string) => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
  };

  const scrollToSection = (id: string) => {
    setMobileTocOpen(false);
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      window.history.replaceState(null, '', `#${id}`);
    }
  };

  return (
    <div>
      <style>{`
        .sp-legal-hero {
          border-bottom: 1px solid var(--border);
          background: linear-gradient(180deg, var(--bg-surface) 0%, var(--bg-base) 100%);
        }
        .sp-legal-container {
          max-width: 1080px;
          margin: 0 auto;
          padding: 0 20px;
        }
        .sp-legal-split {
          display: grid;
          grid-template-columns: 1fr;
          gap: 32px;
          padding: 36px 0 72px;
        }
        .sp-legal-desktop-toc {
          display: none;
        }
        .sp-legal-mobile-toc {
          display: block;
          margin-bottom: 8px;
        }
        .sp-legal-toc-btn {
          width: 100%;
          display: block;
          text-align: left;
          background: transparent;
          border: none;
          border-left: 2px solid transparent;
          padding: 7px 12px;
          font-size: 13.5px;
          line-height: 1.4;
          color: var(--text-secondary);
          cursor: pointer;
          font-family: inherit;
          transition: color 140ms ease, border-color 140ms ease, background 140ms ease;
        }
        .sp-legal-toc-btn:hover {
          color: var(--text-primary);
          background: var(--bg-hover);
        }
        .sp-legal-toc-btn.active {
          color: var(--text-primary);
          font-weight: 700;
          border-left-color: var(--accent);
        }
        .sp-legal-anchor {
          opacity: 0;
          background: transparent;
          border: none;
          color: var(--text-muted);
          cursor: pointer;
          padding: 4px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 12px;
          transition: opacity 140ms ease, color 140ms ease, background 140ms ease;
        }
        .sp-legal-heading:hover .sp-legal-anchor,
        .sp-legal-anchor:focus-visible,
        .sp-legal-anchor.copied {
          opacity: 1;
        }
        .sp-legal-anchor:hover {
          color: var(--accent);
          background: var(--accent-muted);
        }
        .sp-legal-pager {
          display: grid;
          grid-template-columns: 1fr;
          gap: 12px;
          margin-top: 48px;
          padding-top: 28px;
          border-top: 1px solid var(--border);
        }
        .sp-legal-pager-card {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 16px 18px;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--bg-base);
          text-decoration: none;
          transition: border-color 150ms ease, background 150ms ease;
        }
        .sp-legal-pager-card:hover {
          border-color: var(--border-strong);
          background: var(--bg-surface);
        }
        @media (min-width: 900px) {
          .sp-legal-split {
            grid-template-columns: 248px minmax(0, 1fr);
            gap: 56px;
            padding: 48px 0 88px;
          }
          .sp-legal-desktop-toc {
            display: block;
          }
          .sp-legal-mobile-toc {
            display: none;
          }
          .sp-legal-pager {
            grid-template-columns: 1fr 1fr;
          }
        }
      `}</style>

      {/* Editorial Full-Width Hero */}
      <section className="sp-legal-hero">
        <div className="sp-legal-container" style={{ paddingTop: 32, paddingBottom: 36 }}>
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              fontSize: 13,
              color: 'var(--text-secondary)',
              marginBottom: 18,
            }}
          >
            <Link href="/" style={{ color: 'var(--text-secondary)', textDecoration: 'none' }}>
              Sayplaza
            </Link>
            <ChevronRight size={14} style={{ opacity: 0.6 }} />
            <span style={{ color: 'var(--text-secondary)' }}>{portal}</span>
            <ChevronRight size={14} style={{ opacity: 0.6 }} />
            <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{title}</span>
          </nav>

          {/* Meta badges */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 14,
              fontSize: 12.5,
              color: 'var(--text-secondary)',
            }}
          >
            <span
              style={{
                padding: '3px 10px',
                borderRadius: 9999,
                background: 'var(--accent-muted)',
                color: 'var(--accent)',
                fontWeight: 700,
                fontSize: 12,
              }}
            >
              {portal}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Calendar size={13} />
              Effective {effectiveDate}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock size={13} />
              {readTime}
            </span>
          </div>

          <h1
            style={{
              fontSize: 'clamp(2rem, 4.2vw, 2.85rem)',
              fontWeight: 800,
              letterSpacing: '-0.035em',
              lineHeight: 1.12,
              color: 'var(--text-primary)',
              margin: '0 0 14px',
              maxWidth: '24ch',
            }}
          >
            {title}
          </h1>

          <p
            style={{
              fontSize: 16.5,
              lineHeight: 1.6,
              color: 'var(--text-secondary)',
              margin: '0 0 28px',
              maxWidth: '64ch',
            }}
          >
            {subtitle}
          </p>

          {/* "At a Glance" summary strip (X-style Before You Scroll box) */}
          {takeaways.length > 0 && (
            <div
              style={{
                padding: '18px 22px',
                borderRadius: 16,
                border: '1px solid var(--border)',
                background: 'var(--bg-base)',
                maxWidth: 820,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  marginBottom: 12,
                }}
              >
                Summary at a glance
              </div>
              <ul
                style={{
                  listStyle: 'none',
                  padding: 0,
                  margin: 0,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: '10px 24px',
                }}
              >
                {takeaways.map((point) => (
                  <li
                    key={point}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 9,
                      fontSize: 14,
                      lineHeight: 1.5,
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Check
                      size={15}
                      style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 3 }}
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Main Split Reading Body */}
      <div className="sp-legal-container">
        <div className="sp-legal-split">
          {/* Mobile Collapsible Table of Contents */}
          <div className="sp-legal-mobile-toc">
            <button
              type="button"
              onClick={() => setMobileTocOpen((v) => !v)}
              aria-expanded={mobileTocOpen}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 16px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <span>On this page ({sections.length} sections)</span>
              <ChevronDown
                size={16}
                style={{
                  transition: 'transform 150ms ease',
                  transform: mobileTocOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
              />
            </button>
            {mobileTocOpen && (
              <div
                style={{
                  marginTop: 6,
                  padding: '8px 4px',
                  borderRadius: 12,
                  border: '1px solid var(--border)',
                  background: 'var(--bg-base)',
                }}
              >
                {sections.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => scrollToSection(s.id)}
                    className={`sp-legal-toc-btn ${activeId === s.id ? 'active' : ''}`}
                  >
                    {s.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Desktop Sticky Left Sidebar Table of Contents */}
          <aside className="sp-legal-desktop-toc" aria-label="Table of contents">
            <div style={{ position: 'sticky', top: 88 }}>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: 'var(--text-muted)',
                  marginBottom: 10,
                  paddingLeft: 12,
                }}
              >
                On this page
              </div>

              <nav
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  borderLeft: '1px solid var(--border)',
                }}
              >
                {sections.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => scrollToSection(s.id)}
                    className={`sp-legal-toc-btn ${activeId === s.id ? 'active' : ''}`}
                    style={{ marginLeft: -1 }}
                  >
                    {s.title}
                  </button>
                ))}
              </nav>

              {/* Related documents */}
              <div
                style={{
                  marginTop: 28,
                  paddingTop: 20,
                  borderTop: '1px solid var(--border)',
                  paddingLeft: 12,
                }}
              >
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: 'var(--text-muted)',
                    marginBottom: 10,
                  }}
                >
                  Policies &amp; Resources
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {RELATED_DOCS.map((doc) => {
                    const isCurr = doc.href === currentPath;
                    return (
                      <Link
                        key={doc.href}
                        href={doc.href}
                        style={{
                          fontSize: 13.5,
                          fontWeight: isCurr ? 700 : 500,
                          color: isCurr ? 'var(--accent)' : 'var(--text-secondary)',
                          textDecoration: 'none',
                          padding: '3px 0',
                        }}
                      >
                        {doc.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>

          {/* Clean Editorial Prose Column */}
          <article style={{ minWidth: 0, maxWidth: '68ch' }}>
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                style={{
                  scrollMarginTop: 92,
                  paddingTop: index === 0 ? 0 : 32,
                  marginTop: index === 0 ? 0 : 32,
                  borderTop: index === 0 ? 'none' : '1px solid var(--border)',
                }}
              >
                <div
                  className="sp-legal-heading"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 14,
                  }}
                >
                  <h2
                    style={{
                      fontSize: 21,
                      fontWeight: 800,
                      letterSpacing: '-0.02em',
                      color: 'var(--text-primary)',
                      margin: 0,
                      lineHeight: 1.3,
                    }}
                  >
                    {section.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => copyAnchor(section.id)}
                    aria-label={`Copy link to ${section.title}`}
                    title="Copy section link"
                    className={`sp-legal-anchor ${copiedId === section.id ? 'copied' : ''}`}
                  >
                    <Link2 size={15} />
                    {copiedId === section.id && <span>Copied</span>}
                  </button>
                </div>

                {section.paragraphs.map((p, i) => (
                  <p
                    key={i}
                    style={{
                      fontSize: 15.5,
                      lineHeight: 1.72,
                      color: 'var(--text-secondary)',
                      margin: i === section.paragraphs.length - 1 ? 0 : '0 0 14px',
                    }}
                  >
                    {p}
                  </p>
                ))}

                {section.bullets && section.bullets.length > 0 && (
                  <ul
                    style={{
                      margin: '16px 0 0',
                      paddingLeft: 20,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    {section.bullets.map((b, i) => (
                      <li
                        key={i}
                        style={{
                          fontSize: 15,
                          lineHeight: 1.65,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {b}
                      </li>
                    ))}
                  </ul>
                )}

                {section.callout && (
                  <div
                    style={{
                      marginTop: 18,
                      padding: '14px 18px',
                      borderRadius: 12,
                      borderLeft: '3px solid var(--accent)',
                      background: 'var(--bg-surface)',
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        marginBottom: 4,
                      }}
                    >
                      {section.callout.label}
                    </div>
                    <p
                      style={{
                        fontSize: 14,
                        lineHeight: 1.6,
                        color: 'var(--text-secondary)',
                        margin: 0,
                      }}
                    >
                      {section.callout.text}
                    </p>
                  </div>
                )}
              </section>
            ))}

            {/* Optional interactive control widget (e.g. Cookie Preferences) */}
            {extraContent && <div style={{ marginTop: 36 }}>{extraContent}</div>}

            {/* Previous / Next Document Navigation */}
            {(prevDoc || nextDoc) && (
              <nav aria-label="Adjacent policies" className="sp-legal-pager">
                {prevDoc ? (
                  <Link href={prevDoc.href} className="sp-legal-pager-card">
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 12,
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                      }}
                    >
                      <ArrowLeft size={13} />
                      Previous · {prevDoc.category}
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {prevDoc.label}
                    </span>
                  </Link>
                ) : (
                  <div />
                )}

                {nextDoc && (
                  <Link
                    href={nextDoc.href}
                    className="sp-legal-pager-card"
                    style={{ alignItems: 'flex-end', textAlign: 'right' }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        fontSize: 12,
                        fontWeight: 600,
                        color: 'var(--text-muted)',
                      }}
                    >
                      Next · {nextDoc.category}
                      <ArrowRight size={13} />
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {nextDoc.label}
                    </span>
                  </Link>
                )}
              </nav>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
