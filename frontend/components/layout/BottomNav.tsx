'use client';

import { cn } from '@/lib/utils';
import {
  HomeIcon,
  ExploreIcon,
  NotificationsIcon,
  MessagesIcon,
  CommunitiesIcon,
} from '../ui/NavIcons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useChatStore } from '@/store/useChatStore';

export function BottomNav() {
  const pathname = usePathname();
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const unreadMessagesCount = useChatStore((state) => state.unreadCount);

  const links = [
    { href: '/', icon: HomeIcon, label: 'Home' },
    { href: '/search', icon: ExploreIcon, label: 'Explore' },
    { href: '/groups', icon: CommunitiesIcon, label: 'Communities' },
    {
      href: '/notifications',
      icon: NotificationsIcon,
      label: 'Notifications',
      badge: unreadCount > 0,
    },
    {
      href: '/messages',
      icon: MessagesIcon,
      label: 'Messages',
      badge: unreadMessagesCount > 0,
    },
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
              <Icon size={23} active={isActive} />
              {link.badge && <span className="bottom-nav-badge" />}
            </div>
          </Link>
        );
      })}
    </nav>
  );
}
