import type { Metadata } from 'next';
import Link from 'next/link';
import { Sparkles, MessageCircle, Users, Shield, Search, ArrowRight } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';

export const metadata: Metadata = {
  title: 'About Sayplaza — Your Open Public Square',
  description:
    'Learn about Sayplaza, a modern real-time social platform built for clean conversations, communities, and privacy-first sharing.',
};

const PILLARS = [
  {
    icon: Sparkles,
    title: 'Chronological & Discovery Feeds',
    body: 'Follow people you care about in a distraction-free timeline, or explore public conversations across the square.',
  },
  {
    icon: MessageCircle,
    title: 'Real-Time Messaging & Alerts',
    body: 'Instant Socket.IO direct messages and group chats with live presence, typing indicators, read receipts, and async BullMQ notifications.',
  },
  {
    icon: Search,
    title: 'Smart Social Search',
    body: 'Typo-tolerant PostgreSQL trigram search ranked by relevance, social proximity, and engagement across people, posts, topics, and communities.',
  },
  {
    icon: Users,
    title: 'Communities & Events',
    body: 'Create or join public and private spaces with dedicated feeds, member directories, and event RSVPs.',
  },
  {
    icon: Shield,
    title: 'Privacy & Security by Design',
    body: 'Per-post audience controls, private accounts with follow requests, bidirectional blocking, EXIF stripping, and server-verified sessions.',
  },
];

export default function AboutPage() {
  return (
    <div>
      {/* Editorial Hero */}
      <section
        style={{
          borderBottom: '1px solid var(--border)',
          background: 'linear-gradient(180deg, var(--bg-surface) 0%, var(--bg-base) 100%)',
          padding: '56px 20px 52px',
        }}
      >
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <BrandMark size={44} />
            <span
              style={{
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--accent)',
              }}
            >
              About Sayplaza
            </span>
          </div>

          <h1
            style={{
              fontSize: 'clamp(2.2rem, 5vw, 3.4rem)',
              fontWeight: 800,
              letterSpacing: '-0.04em',
              lineHeight: 1.08,
              color: 'var(--text-primary)',
              margin: '0 0 18px',
              maxWidth: '18ch',
            }}
          >
            Your open public square.
          </h1>

          <p
            style={{
              fontSize: 18,
              lineHeight: 1.62,
              color: 'var(--text-secondary)',
              margin: '0 0 28px',
              maxWidth: '58ch',
            }}
          >
            Sayplaza is a modern real-time social networking platform crafted for calm typography,
            fast interactions, vibrant communities, and transparent user privacy.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Link href="/" className="btn btn-cta btn-md">
              <span>Explore Sayplaza</span>
              <ArrowRight size={15} />
            </Link>
            <Link href="/privacy" className="btn btn-secondary btn-md">
              Read Privacy Policy
            </Link>
          </div>
        </div>
      </section>

      {/* Core Pillars */}
      <section style={{ maxWidth: 1080, margin: '0 auto', padding: '56px 20px 76px' }}>
        <div style={{ marginBottom: 32 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'var(--text-muted)',
              marginBottom: 8,
            }}
          >
            What makes Sayplaza different
          </div>
          <h2
            style={{
              fontSize: 'clamp(1.5rem, 3vw, 2rem)',
              fontWeight: 800,
              letterSpacing: '-0.025em',
              margin: 0,
            }}
          >
            Built for real conversations, not noise.
          </h2>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: '32px 40px',
            paddingTop: 24,
            borderTop: '1px solid var(--border)',
          }}
        >
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title}>
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    background: 'var(--accent-muted)',
                    color: 'var(--accent)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 14,
                  }}
                >
                  <Icon size={19} />
                </span>
                <h3 style={{ fontSize: 17, fontWeight: 700, margin: '0 0 8px' }}>{item.title}</h3>
                <p style={{ fontSize: 14.5, lineHeight: 1.65, color: 'var(--text-secondary)', margin: 0 }}>
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>

        {/* Policies Strip */}
        <div
          style={{
            marginTop: 56,
            paddingTop: 32,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <h3 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 4px' }}>
              Trust &amp; Transparency
            </h3>
            <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>
              Review how Sayplaza protects your account, data, and browser preferences.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Link href="/tos" className="btn btn-secondary btn-sm">Terms of Service</Link>
            <Link href="/privacy" className="btn btn-secondary btn-sm">Privacy Policy</Link>
            <Link href="/help/cookies" className="btn btn-secondary btn-sm">Cookie Policy</Link>
            <Link href="/help/accessibility" className="btn btn-secondary btn-sm">Accessibility</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
