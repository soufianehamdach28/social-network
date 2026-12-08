import type { Metadata } from 'next';
import type { PublicPostData } from '@/components/posts/PublicPostView';
import { PostPageClient } from './PostPageClient';

interface PageProps {
  params: Promise<{ id: string }>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function fetchPublicPostServer(id: string): Promise<{
  post: PublicPostData | null;
  errorStatus: 'forbidden' | 'not_found' | null;
}> {
  if (!UUID_REGEX.test(id)) {
    return { post: null, errorStatus: 'not_found' };
  }

  const candidates = Array.from(
    new Set(
      [
        process.env.INTERNAL_API_URL,
        'http://backend:8000',
        process.env.NEXT_PUBLIC_API_URL,
        'http://localhost:8000',
      ].filter((u): u is string => Boolean(u)),
    ),
  );

  for (const base of candidates) {
    try {
      const cleanBase = base.replace(/\/+$/, '');
      const res = await fetch(`${cleanBase}/posts/${encodeURIComponent(id)}/public`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(3500),
      });

      if (res.status === 403) {
        return { post: null, errorStatus: 'forbidden' };
      }
      if (res.status === 404) {
        return { post: null, errorStatus: 'not_found' };
      }
      if (res.ok) {
        const json = await res.json();
        const data = (json?.data ?? json) as PublicPostData;
        return { post: data, errorStatus: null };
      }
    } catch {
      // Try next candidate base URL
    }
  }

  return { post: null, errorStatus: null };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const { post } = await fetchPublicPostServer(id);

  if (!post) {
    return {
      title: 'Post — Sayplaza',
      description: 'Join the conversation on Sayplaza.',
    };
  }

  const authorName = post.author?.first_last_name || 'Sayplaza user';
  const snippet = (post.content || '').trim().replace(/\s+/g, ' ');
  const shortTitle = snippet
    ? `${authorName} on Sayplaza: "${snippet.slice(0, 68)}${snippet.length > 68 ? '…' : ''}"`
    : `${authorName} on Sayplaza`;
  const description = snippet
    ? snippet.slice(0, 160)
    : `View this post by ${authorName} on Sayplaza.`;

  return {
    title: shortTitle,
    description,
    openGraph: {
      type: 'article',
      siteName: 'Sayplaza',
      title: shortTitle,
      description,
      images: post.image_url ? [{ url: post.image_url }] : [{ url: '/icon-192.png' }],
    },
    twitter: {
      card: post.image_url ? 'summary_large_image' : 'summary',
      title: shortTitle,
      description,
      images: post.image_url ? [post.image_url] : ['/icon-192.png'],
    },
  };
}

export default async function PublicOrAuthPostPage({ params }: PageProps) {
  const { id } = await params;
  const { post, errorStatus } = await fetchPublicPostServer(id);

  return (
    <PostPageClient
      postId={id}
      initialPublicPost={post}
      initialErrorStatus={errorStatus}
    />
  );
}
