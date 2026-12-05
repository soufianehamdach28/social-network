import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'i.pravatar.cc' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'cdn.jsdelivr.net' },
      { protocol: 'https', hostname: 'avatars.githubusercontent.com' },
      { protocol: 'https', hostname: 'picsum.photos' },
      { protocol: 'https', hostname: 'fastly.picsum.photos' },
    ],
  },
  async redirects() {
    return [
      { source: '/terms', destination: '/tos', permanent: true },
      { source: '/cookies', destination: '/help/cookies', permanent: true },
      { source: '/accessibility', destination: '/help/accessibility', permanent: true },
    ];
  },
};

export default nextConfig;
