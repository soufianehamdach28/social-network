import type { Metadata } from 'next';
import { LegalDocumentView, LegalSection } from '@/components/legal/LegalDocumentView';
import { CookieControls } from '@/components/legal/CookieControls';

export const metadata: Metadata = {
  title: 'Cookie Policy — Sayplaza Help Center',
  description:
    'Understand how Sayplaza uses essential browser storage for authentication, dark/light theme preferences, and recent searches.',
};

const SECTIONS: LegalSection[] = [
  {
    id: 'what-we-use',
    title: '1. How Sayplaza Uses Cookies & Local Storage',
    paragraphs: [
      'Like most modern web applications, Sayplaza uses small pieces of browser storage (specifically localStorage) to keep you signed in securely, remember your Dark or Light theme without visual flicker, and save optional recent search shortcuts on your device.',
      'We intentionally keep browser storage minimal: Sayplaza does not set third-party advertising cookies, behavioral retargeting pixels, or cross-site tracking identifiers.',
    ],
  },
  {
    id: 'strictly-necessary',
    title: '2. Strictly Necessary Storage',
    paragraphs: [
      'Essential storage is required for core authentication and security features to function properly.',
    ],
    bullets: [
      'token: Stores your signed session token so authenticated API requests and real-time /chat and /notifications WebSockets stay connected. Deleted automatically when you log out.',
    ],
  },
  {
    id: 'preference-storage',
    title: '3. Preference & Convenience Storage',
    paragraphs: [
      'Preference keys stay exclusively on your own browser and are never used to profile you across other websites.',
    ],
    bullets: [
      'sayplaza_theme: Remembers whether you prefer Editorial Dark or Crisp Light mode and applies it before first paint to avoid screen flash.',
      'sayplaza_recent_searches: Saves up to 5 recent search terms locally so you can revisit queries quickly. You can remove single items or clear all history directly from the search dropdown or below.',
    ],
  },
  {
    id: 'managing-in-browser',
    title: '4. Browser-Level Controls',
    paragraphs: [
      'You can clear or block browser storage at any time via your browser settings. Note that blocking localStorage entirely will prevent Sayplaza from keeping you signed in across page refreshes.',
    ],
    callout: {
      label: 'Live Controls Below',
      text: 'Use the interactive Storage Control Center below to inspect active Sayplaza keys on this browser, toggle your theme, or clear your local search history in one click.',
    },
  },
];

export default function CookiesHelpPage() {
  return (
    <LegalDocumentView
      portal="Help Center"
      title="Cookie Policy"
      subtitle="Everything you need to know about the minimal browser storage Sayplaza uses—plus live controls to manage your preferences right here."
      effectiveDate="December 5, 2026"
      readTime="3 min read"
      takeaways={[
        'Zero third-party ad cookies or cross-site tracking scripts.',
        'Only 1 strictly necessary session token plus 2 local UI preference keys.',
        'Theme preference loads pre-hydration for zero Dark/Light flash.',
        'Inspect and clear your local search history below anytime.',
      ]}
      sections={SECTIONS}
      extraContent={<CookieControls />}
      currentPath="/help/cookies"
      prevDoc={{
        href: '/privacy',
        label: 'Privacy Policy',
        category: 'Legal',
      }}
      nextDoc={{
        href: '/help/accessibility',
        label: 'Accessibility',
        category: 'Help Center',
      }}
    />
  );
}
