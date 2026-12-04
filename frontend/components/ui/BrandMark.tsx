'use client';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Sayplaza Editorial Monochrome + Crimson Spark emblem.
 * Uses high-contrast monochrome surface/ink with a crisp Crimson spark dot.
 */
export function BrandMark({ size = 32, className }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Monochrome plaza courtyard tile */}
      <rect width="40" height="40" rx="11" fill="var(--cta-bg)" />
      {/* Bold geometric S speech ribbon */}
      <path
        d="M26.2 13.6C26.2 11.4 24.1 10.2 21 10.2H18.6C15.4 10.2 13.2 11.8 13.2 14.3C13.2 17.1 15.6 18.2 19.6 19.2L21.4 19.6C25.2 20.5 26.8 21.9 26.8 24.6C26.8 27.7 24.3 29.8 20.4 29.8H17.6C14.9 29.8 13.2 28.7 12.8 26.8"
        stroke="var(--cta-text)"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Signature Crimson Spark */}
      <circle cx="29" cy="11" r="3" fill="var(--accent)" />
    </svg>
  );
}
