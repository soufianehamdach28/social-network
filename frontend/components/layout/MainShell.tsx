'use client';

import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { RightSidebar } from './RightSidebar';
import { BottomNav } from './BottomNav';
import { MobileTopBar } from './MobileTopBar';
import { cn } from '@/lib/utils';

export function MainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMessagesPage = pathname.startsWith('/messages');

  return (
    <div className="x-shell">
      <div className="x-shell-inner">
        <Sidebar />
        <main className={cn('x-main-column', isMessagesPage && 'x-main-column-wide')}>
          <MobileTopBar />
          {children}
        </main>
        {!isMessagesPage && <RightSidebar />}
      </div>
      <BottomNav />
    </div>
  );
}
