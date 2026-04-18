'use client';

import { cn } from '@/lib/utils';
import { Home, Search, Bell, MessageSquare, Users, User, LogOut } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { Avatar } from '../ui/Avatar';

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const unreadCount = useNotificationStore(state => state.unreadCount);

  const links = [
    { href: '/', icon: <Home size={24} />, label: 'Home' },
    { href: '/search', icon: <Search size={24} />, label: 'Search' },
    { href: '/notifications', icon: <Bell size={24} />, label: 'Notifications', badge: unreadCount > 0 ? unreadCount : undefined },
    { href: '/messages', icon: <MessageSquare size={24} />, label: 'Messages', badge: 1 },
    { href: '/groups', icon: <Users size={24} />, label: 'Groups' },
    { href: `/profile/${user?.id || ''}`, icon: <User size={24} />, label: 'Profile' },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">V</div>
        <span className="sidebar-logo-text">VibeNet</span>
      </div>

      <nav className="sidebar-nav">
        {links.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn('sidebar-link', isActive && 'sidebar-link-active')}
            >
              <div className="sidebar-link-icon">
                {link.icon}
                {link.badge && (
                  <span className="sidebar-badge">{link.badge}</span>
                )}
              </div>
              <span className="sidebar-link-label">{link.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <button className="sidebar-link" onClick={logout}>
          <div className="sidebar-link-icon"><LogOut size={24} /></div>
          <span className="sidebar-link-label">Log out</span>
        </button>
        {user && (
          <Link href={`/profile/${user.id}`} className="sidebar-user">
            <Avatar size="sm" src={user.avatarUrl} name={user.firstName} />
            <div className="sidebar-user-info">
              <span className="sidebar-user-name">{user.firstName} {user.lastName}</span>
            </div>
          </Link>
        )}
      </div>
    </aside>
  );
}
