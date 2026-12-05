import type { Metadata } from 'next';
import { LegalDocumentView, LegalSection } from '@/components/legal/LegalDocumentView';

export const metadata: Metadata = {
  title: 'Terms of Service — Sayplaza Legal',
  description:
    'The Sayplaza Terms of Service governing accounts, user content, audience visibility, communities, and acceptable use.',
};

const SECTIONS: LegalSection[] = [
  {
    id: 'who-may-use',
    title: '1. Who May Use the Services',
    paragraphs: [
      'You may use Sayplaza only if you agree to form a binding contract with Sayplaza and are not barred from receiving services under the laws of your applicable jurisdiction.',
      'When creating an account, you must provide accurate information and safeguard your credentials. You are responsible for all activity carried out under your active sessions.',
    ],
    bullets: [
      'Keep your password private and use a strong, unique passphrase.',
      'Sign out on shared devices to immediately revoke your server-side session token.',
      'Do not impersonate another person, brand, or community moderator.',
    ],
  },
  {
    id: 'privacy-and-audience',
    title: '2. Privacy & Audience Controls',
    paragraphs: [
      'Our Privacy Policy explains how we handle personal data when you use Sayplaza. Before publishing any post, you choose who can see it directly from the composer audience selector.',
    ],
    bullets: [
      'Everyone can see (Public): visible across Home feeds, Discover, profile pages, and Search.',
      'Followers only (Friends): restricted to approved accounts following you.',
      'Only me (Private): visible exclusively to you.',
    ],
    callout: {
      label: 'Private Accounts & Blocking',
      text: 'Switching your account to private requires your approval for new followers. Blocking another account enforces bidirectional isolation across profiles, posts, search, and direct messages.',
    },
  },
  {
    id: 'content-rights',
    title: '3. Content on Sayplaza & Your Rights',
    paragraphs: [
      'You retain full ownership and intellectual property rights to any text, photos, or GIFs you submit, post, or display on Sayplaza. What is yours remains yours.',
      'By posting content on Sayplaza, you grant us a non-exclusive, royalty-free license to host, optimize (such as stripping EXIF metadata and converting static images to WebP), cache, and deliver that content strictly according to the audience privacy setting you selected.',
    ],
  },
  {
    id: 'acceptable-use',
    title: '4. Acceptable Use & Platform Safety',
    paragraphs: [
      'Sayplaza is designed as an open, respectful public square. To keep conversations healthy and the platform reliable for everyone, you agree not to misuse the service.',
    ],
    bullets: [
      'No harassment, hate speech, threats, doxxing, or non-consensual intimate content.',
      'No automated spam, credential stuffing, or attempts to bypass API rate limits.',
      'No uploading malicious payloads, spoofed media files, or unauthorized private data.',
      'No probing, scraping, or attempting to access conversations or posts outside your permissions.',
    ],
  },
  {
    id: 'communities-and-events',
    title: '5. Communities & Events',
    paragraphs: [
      'Communities give members dedicated spaces to share posts and organize events. Community creators and admins are responsible for moderating their group feeds and event listings in alignment with these Terms.',
      'Joining a community or responding to an event makes your membership or RSVP status visible to other members of that community.',
    ],
  },
  {
    id: 'ending-these-terms',
    title: '6. Ending These Terms',
    paragraphs: [
      'You may end your legal agreement with Sayplaza at any time by deleting your account in your profile settings and discontinuing use of the platform. Account deletion revokes all active sessions and removes your profile from public discovery and search.',
      'We may suspend or terminate accounts that violate these Terms, abuse rate limits, or compromise the safety of other members.',
    ],
  },
];

export default function TermsOfServicePage() {
  return (
    <LegalDocumentView
      portal="Legal"
      title="Terms of Service"
      subtitle="These Terms govern your access to and use of Sayplaza, including our web application, real-time messaging, communities, and media services."
      effectiveDate="December 5, 2026"
      readTime="4 min read"
      takeaways={[
        'You keep ownership of everything you post on Sayplaza.',
        'Per-post audience controls let you choose Public, Followers only, or Only me.',
        'Respectful conduct, zero spam, and zero privacy bypasses apply everywhere.',
        'You can sign out (instant session revocation) or delete your account anytime.',
      ]}
      sections={SECTIONS}
      currentPath="/tos"
      nextDoc={{
        href: '/privacy',
        label: 'Privacy Policy',
        category: 'Legal',
      }}
    />
  );
}
