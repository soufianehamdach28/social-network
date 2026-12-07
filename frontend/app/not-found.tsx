import Link from 'next/link';
import { BrandMark } from '@/components/ui/BrandMark';

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 20px',
        textAlign: 'center',
        background: 'var(--bg-base)',
        color: 'var(--text-primary)',
      }}
    >
      <div style={{ marginBottom: 20 }}>
        <BrandMark size={44} />
      </div>

      <span
        style={{
          fontSize: 12,
          fontWeight: 800,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          padding: '4px 12px',
          borderRadius: 999,
          background: 'var(--accent-muted)',
          color: 'var(--accent)',
          marginBottom: 14,
        }}
      >
        404 · Not found
      </span>

      <h1
        style={{
          margin: '0 0 8px',
          fontSize: 'clamp(1.5rem, 3vw, 2rem)',
          fontWeight: 800,
          letterSpacing: '-0.03em',
          color: 'var(--text-primary)',
        }}
      >
        This page isn&apos;t available
      </h1>

      <p
        style={{
          margin: '0 0 26px',
          fontSize: 14.5,
          lineHeight: 1.55,
          color: 'var(--text-secondary)',
          maxWidth: '40ch',
        }}
      >
        The link you followed may be broken, or the post or profile may have been removed.
      </p>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <Link href="/" className="btn btn-cta btn-md">
          Back to Home
        </Link>
        <Link href="/search" className="btn btn-secondary btn-md">
          Explore Sayplaza
        </Link>
      </div>
    </main>
  );
}
