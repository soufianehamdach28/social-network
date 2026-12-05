'use client';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Sayplaza Sculpted Emblem — Interlocking speech-plaza ribbons forming a bold
 * geometric "S" monogram inside a monochrome squircle with a Crimson Spark accent.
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
      {/* Monochrome Squircle Tile */}
      <rect width="40" height="40" rx="11.5" fill="var(--cta-bg)" />

      {/* Upper Speech-Plaza Ribbon */}
      <path
        d="M24.2 10.5H16.8C13.04 10.5 10.5 12.82 10.5 16.05C10.5 19.35 12.85 21.15 17.25 21.95L21.95 22.8C23.55 23.1 24.3 23.72 24.3 24.78C24.3 25.95 23.22 26.75 21.4 26.75H15.2C13.65 26.75 12.5 25.98 12.05 24.85L8.9 26.35C9.85 28.85 12.35 30.35 15.8 30.35H22.2C26.55 30.35 29.5 27.9 29.5 24.25C29.5 20.8 27.1 19.05 22.5 18.22L17.9 17.38C16.35 17.1 15.65 16.52 15.65 15.55C15.65 14.52 16.65 13.85 18.25 13.85H23.2C24.42 13.85 25.3 14.32 25.75 15.2L28.7 13.6C27.85 11.65 26.25 10.5 24.2 10.5Z"
        fill="var(--cta-text)"
      />

      {/* Signature Crimson Spark Beacon (top-right speech accent) */}
      <path
        d="M29.8 7.6C30.25 9.35 31.15 10.25 32.9 10.7C31.15 11.15 30.25 12.05 29.8 13.8C29.35 12.05 28.45 11.15 26.7 10.7C28.45 10.25 29.35 9.35 29.8 7.6Z"
        fill="var(--accent)"
      />
    </svg>
  );
}
