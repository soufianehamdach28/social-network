'use client';

import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSocketStore } from '@/store/useSocketStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useChatStore } from '@/store/useChatStore';
import { useE2eeStore } from '@/store/useE2eeStore';
import { useThemeStore } from '@/store/useThemeStore';
import { ToastProvider } from '@/components/ui/Toast';
import { LivePushBridge } from '@/components/ui/LivePushBridge';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
  );

  const initTheme = useThemeStore((state) => state.initTheme);
  const connectSocket = useSocketStore((state) => state.connect);
  const disconnectSocket = useSocketStore((state) => state.disconnect);
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const currentUserId = useAuthStore((state) => state.user?.id);
  const fetchUnreadCount = useNotificationStore((state) => state.fetchUnreadCount);
  const fetchChats = useChatStore((state) => state.fetchChats);
  const redecryptAll = useChatStore((state) => state.redecryptAll);
  const initE2ee = useE2eeStore((state) => state.initForUser);

  useEffect(() => {
    initTheme();
    checkAuth();
  }, [initTheme, checkAuth]);

  useEffect(() => {
    if (isAuthenticated) {
      connectSocket();
      fetchUnreadCount();
      if (currentUserId) {
        void initE2ee(currentUserId).then(() => {
          void fetchChats().then(() => redecryptAll());
        });
      } else {
        fetchChats();
      }
    } else {
      disconnectSocket();
    }

    return () => {
      disconnectSocket();
    };
  }, [
    isAuthenticated,
    currentUserId,
    connectSocket,
    disconnectSocket,
    fetchUnreadCount,
    fetchChats,
    redecryptAll,
    initE2ee,
  ]);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <LivePushBridge />
        {children}
      </ToastProvider>
    </QueryClientProvider>
  );
}
