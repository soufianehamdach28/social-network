'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { MessagesWorkspace } from '@/components/chat/MessagesWorkspace';
import { ChatListSkeleton } from '@/components/skeletons/ChatSkeleton';

function MessagesInboxContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const legacyChatParam = searchParams.get('chat');

  // Redirect legacy ?chat=<id> URLs to clean Instagram-style /messages/t/<id>
  useEffect(() => {
    if (legacyChatParam) {
      router.replace(`/messages/t/${encodeURIComponent(legacyChatParam)}`);
    }
  }, [legacyChatParam, router]);

  return <MessagesWorkspace activeChatId={null} />;
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<ChatListSkeleton count={7} />}>
      <MessagesInboxContent />
    </Suspense>
  );
}
