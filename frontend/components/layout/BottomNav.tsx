'use client';

import { cn } from '@/lib/utils';
import { Home, Compass, Bell, Mail, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useNotificationStore } from '@/store/useNotificationStore';

export function BottomNav() {
  const pathname = usePathname();
  const unreadCount = useNotificationStore((state) => state.unreadCount);

  const links = [
    { href: '/', icon: Home, label: 'Home' },
    { href: '/search', icon: Compass, label: 'Explore' },
    { href: '/groups', icon: Users, label: 'Communities' },
    {
      href: '/notifications',
      icon: Bell,
      label: 'Notifications',
      badge: unreadCount > 0,
    },
    { href: '/messages', icon: Mail, label: 'Messages' },
  ];

  return (
    <nav className="bottom-nav" aria-label="Mobile navigation">
      {links.map((link) => {
        const Icon = link.icon;
        const isActive =
          link.href === '/'
            ? pathname === '/'
            : pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-label={link.label}
            className={cn('bottom-nav-link', isActive && 'bottom-nav-link-active')}
          >
            <div className="bottom-nav-icon">
              <Icon size={22} strokeWidth={isActive ? 2.4 : 1.9} />
              {link.badge && <span className="bottom-nav-badge" />}
            </div>
          </Link>
        );
      })}
    </nav>
  );
}
