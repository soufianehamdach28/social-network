'use client';

import { cn } from '@/lib/utils';
import { Home, Search, Bell, MessageSquare, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { useNotificationStore } from '@/store/useNotificationStore';

export function BottomNav() {
  const pathname = usePathname();
  const unreadCount = useNotificationStore(state => state.unreadCount);

  const links = [
    { href: '/', icon: <Home size={24} /> },
    { href: '/search', icon: <Search size={24} /> },
    { href: '/groups', icon: <Users size={24} /> },
    { href: '/notifications', icon: <Bell size={24} />, badge: unreadCount > 0 ? true : undefined },
    { href: '/messages', icon: <MessageSquare size={24} />, badge: 1 },
  ];

  return (
    <nav className="bottom-nav">
      {links.map((link) => {
        const isActive = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn('bottom-nav-link', isActive && 'bottom-nav-link-active')}
          >
            <div className="bottom-nav-icon">
              {link.icon}
              {link.badge && <span className="bottom-nav-badge" />}
            </div>
          </Link>
        );
      })}
    </nav>
  );
}
