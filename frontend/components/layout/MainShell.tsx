'use client';

import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { RightSidebar } from './RightSidebar';
import { BottomNav } from './BottomNav';
import { MobileTopBar } from './MobileTopBar';
import { FloatingChatWidget } from '../chat/FloatingChatWidget';
import { cn } from '@/lib/utils';

export function MainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMessagesPage = pathname.startsWith('/messages');
  const isSettingsPage = pathname.startsWith('/settings');
  const isWidePage = isMessagesPage || isSettingsPage;

  return (
    <div className="x-shell">
      <div className="x-shell-inner">
        <Sidebar compact={isMessagesPage} />
        <main className={cn('x-main-column', isWidePage && 'x-main-column-wide')}>
          <MobileTopBar />
          {children}
        </main>
        {!isWidePage && <RightSidebar />}
      </div>
      <BottomNav />
      {!isWidePage && <FloatingChatWidget />}
    </div>
  );
}
