'use client';

import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSocketStore } from '@/store/useSocketStore';
import { useAuthStore } from '@/store/useAuthStore';
import api from '@/lib/axios';
import { ToastProvider } from '@/components/ui/Toast';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  }));
  const connectSocket = useSocketStore((state) => state.connect);
  const disconnectSocket = useSocketStore((state) => state.disconnect);
  const checkAuth = useAuthStore((state) => state.checkAuth);

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      await checkAuth();
      if (mounted) {
        connectSocket();
      }
    };

    initialize();

    return () => {
      mounted = false;
      disconnectSocket();
    };
  }, [checkAuth, connectSocket, disconnectSocket]);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        {children}
      </ToastProvider>
    </QueryClientProvider>
  );
}
