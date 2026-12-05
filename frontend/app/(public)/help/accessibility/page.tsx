import type { Metadata } from 'next';
import { LegalDocumentView, LegalSection } from '@/components/legal/LegalDocumentView';

export const metadata: Metadata = {
  title: 'Accessibility — Sayplaza Help Center',
  description:
    'Learn about Sayplaza accessibility features including high-contrast dark & light themes, keyboard navigation, and screen-reader support.',
};

const SECTIONS: LegalSection[] = [
  {
    id: 'our-commitment',
    title: '1. Our Commitment to Accessibility',
    paragraphs: [
      'Sayplaza is built to be usable, legible, and fast for everyone—across desktop monitors, tablets, smartphones, keyboard-only workflows, and screen readers.',
      'We align our Editorial Monochrome + Crimson Spark design system with WCAG 2.1 AA contrast and semantic interaction patterns.',
    ],
  },
  {
    id: 'visual-and-contrast',
    title: '2. Visual Legibility & Dual Themes',
    paragraphs: [
      'Both Dark Mode (#0c0c0d ink canvas with #fafafa primary text) and Light Mode (#ffffff canvas with #111113 primary text) provide high text contrast and calm visual hierarchy without harsh neon clutter.',
    ],
    bullets: [
      'Instant one-click theme toggle available in the left sidebar, mobile top bar, auth pages, and legal/help header.',
      'Respects your operating system color-scheme preference (prefers-color-scheme) on first visit.',
      'Clean typography scaling that remains readable up to 200% browser zoom without horizontal overflow.',
    ],
  },
  {
    id: 'keyboard-navigation',
    title: '3. Keyboard Navigation & Shortcuts',
    paragraphs: [
      'Interactive controls across Sayplaza are designed to work smoothly with keyboard navigation:',
    ],
    bullets: [
      'Search autocomplete dropdown: navigate suggestions with ArrowUp / ArrowDown, confirm with Enter, and dismiss with Escape.',
      'Post composer menus: open and select Audience Privacy, Emoji Picker, and GIF Picker using keyboard focus and Escape dismissal.',
      'Dialogs & modals: close with Escape and keep clear focus visibility on action buttons and links.',
    ],
  },
  {
    id: 'screen-readers-and-aria',
    title: '4. Screen Readers & Semantic Landmarks',
    paragraphs: [
      'Pages use semantic HTML landmarks (<header>, <nav>, <main>, <aside>, <article>, <footer>) along with ARIA roles (tablist, tab, combobox, listbox, option, dialog) and accessible labels on icon-only controls.',
    ],
  },
  {
    id: 'slow-networks',
    title: '5. Low-Bandwidth & Mobile Accessibility',
    paragraphs: [
      'Sayplaza adapts smoothly to narrow touch viewports with a dedicated mobile top bar and 5-tab bottom navigation bar. On slower internet connections, a lightweight connection-aware splash screen prevents broken layout flashes while keeping you informed.',
    ],
  },
];

export default function AccessibilityHelpPage() {
  return (
    <LegalDocumentView
      portal="Help Center"
      title="Accessibility"
      subtitle="How Sayplaza supports readable high-contrast themes, keyboard navigation, assistive technologies, and low-bandwidth mobile devices."
      effectiveDate="December 5, 2026"
      readTime="3 min read"
      takeaways={[
        'High-contrast Editorial Dark and Crisp Light themes honoring system preferences.',
        'Arrow-key, Enter, and Escape keyboard navigation in search, composer, and modals.',
        'Semantic HTML5 landmarks and ARIA labels for screen readers.',
        'Responsive touch targets and slow-network splash handling on mobile.',
      ]}
      sections={SECTIONS}
      currentPath="/help/accessibility"
      prevDoc={{
        href: '/help/cookies',
        label: 'Cookie Policy',
        category: 'Help Center',
      }}
      nextDoc={{
        href: '/about',
        label: 'About Sayplaza',
        category: 'Platform',
      }}
    />
  );
}
