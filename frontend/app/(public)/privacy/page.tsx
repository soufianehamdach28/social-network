import type { Metadata } from 'next';
import { LegalDocumentView, LegalSection } from '@/components/legal/LegalDocumentView';

export const metadata: Metadata = {
  title: 'Privacy Policy — Sayplaza Legal',
  description:
    'Learn how Sayplaza collects, protects, and lets you control your profile, posts, private messages, and uploaded media.',
};

const SECTIONS: LegalSection[] = [
  {
    id: 'information-we-collect',
    title: '1. Information We Collect',
    paragraphs: [
      'Sayplaza collects only the minimum data required to deliver a fast, real-time social experience. We separate private account credentials from public profile information at the database query layer.',
    ],
    bullets: [
      'Account information: display name, private email address, and bcrypt-hashed password.',
      'Profile details you choose to add: bio, avatar image, and account privacy preference.',
      'Content & interactions: posts, comments, likes, bookmarks, community memberships, event RSVPs, and direct/group messages.',
      'Session records: active authentication tokens and expiration timestamps used to verify requests and enforce instant logout.',
    ],
  },
  {
    id: 'how-we-protect-email',
    title: '2. Private Account Fields & Zero Email Exposure',
    paragraphs: [
      'Your email address is used solely for sign-in and account recovery. It is never returned in public profile responses, user directories, search results, or post payloads.',
      'Search queries match only against public display names, handles, bios, posts, and communities—never private email addresses.',
    ],
  },
  {
    id: 'media-and-exif',
    title: '3. Uploaded Images & Metadata Stripping',
    paragraphs: [
      'When you upload a photo from your device gallery or computer, Sayplaza inspects its binary signature, re-encodes static images to WebP, and strips embedded EXIF metadata (such as camera model and GPS coordinates) before saving to S3-compatible object storage.',
    ],
    callout: {
      label: 'Privacy by default on uploads',
      text: 'Removing EXIF metadata ensures your home or travel GPS coordinates are never leaked when you share a photo on your timeline.',
    },
  },
  {
    id: 'privacy-and-blocking',
    title: '4. Your Privacy Controls & Blocking',
    paragraphs: [
      'You remain in direct control of your social graph and visibility across Sayplaza at every step:',
    ],
    bullets: [
      'Private accounts require manual approval of incoming follow requests before others can view your posts.',
      'Per-post audience selection lets you publish to Everyone, Followers only, or Only me.',
      'Bidirectional blocking immediately removes follow links and hides your profile, posts, comments, search presence, and chat access from blocked users.',
      'Notification preferences and mutes filter real-time alerts before they are delivered.',
    ],
  },
  {
    id: 'sessions-and-security',
    title: '5. Sessions, Real-Time Gateways & Retention',
    paragraphs: [
      'Every protected API call and Socket.IO WebSocket connection (/chat and /notifications) is authenticated against both a signed JWT and a live, non-expired session row in PostgreSQL.',
      'Signing out revokes that session immediately. Deleting your account soft-deletes your user record, invalidates active sessions, and removes your content from public feeds and search.',
    ],
  },
  {
    id: 'no-data-selling',
    title: '6. Zero Data Selling & Third Parties',
    paragraphs: [
      'Sayplaza does not sell your personal data, message history, or social graph to ad networks or data brokers. If you select a third-party GIF from the GIF picker, your browser loads that animated image directly from its media CDN.',
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentView
      portal="Legal"
      title="Privacy Policy"
      subtitle="Transparent, engineering-backed details on what Sayplaza stores, how your media and sessions are protected, and the privacy controls in your hands."
      effectiveDate="December 5, 2026"
      readTime="4 min read"
      takeaways={[
        'Your email address is strictly private and never exposed in profiles or search.',
        'Uploaded photos have EXIF & GPS location metadata stripped automatically.',
        'Private accounts, per-post visibility, and bidirectional blocking are enforced server-side.',
        'We never sell personal data or run third-party advertising trackers.',
      ]}
      sections={SECTIONS}
      currentPath="/privacy"
      prevDoc={{
        href: '/tos',
        label: 'Terms of Service',
        category: 'Legal',
      }}
      nextDoc={{
        href: '/help/cookies',
        label: 'Cookie Policy',
        category: 'Help Center',
      }}
    />
  );
}
