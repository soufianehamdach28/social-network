'use client';

import React from 'react';
import { MessagesWorkspace } from '@/components/chat/MessagesWorkspace';

interface ThreadPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function MessageThreadPage({ params }: ThreadPageProps) {
  const { id } = React.use(params);
  return <MessagesWorkspace activeChatId={id} />;
}
