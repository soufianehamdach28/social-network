import type { NextConfig } from 'next';

function buildEnvRemotePatterns(): NonNullable<NextConfig['images']>['remotePatterns'] {
  const candidates = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_API_URL,
  ].filter((value): value is string => Boolean(value));

  const seen = new Set<string>();
  const patterns: NonNullable<NextConfig['images']>['remotePatterns'] = [];

  for (const raw of candidates) {
    try {
      const parsed = new URL(raw);
      const protocol = parsed.protocol.replace(':', '');
      if (protocol !== 'http' && protocol !== 'https') continue;
      const key = `${protocol}://${parsed.hostname}:${parsed.port}`;
      if (seen.has(key)) continue;
      seen.add(key);
      patterns.push({
        protocol,
        hostname: parsed.hostname,
        ...(parsed.port ? { port: parsed.port } : {}),
      });
    } catch {
      // Ignore malformed env URLs
    }
  }

  return patterns;
}

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      ...(buildEnvRemotePatterns() || []),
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
