'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { Home, Compass, Bell, Mail, Users, User, LogOut, Feather } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { Avatar } from '../ui/Avatar';
import { BrandMark } from '../ui/BrandMark';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Modal } from '../ui/Modal';
import { CreatePost } from '../posts/CreatePost';

export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const [composeOpen, setComposeOpen] = useState(false);

  const handle = user
    ? `@${user.firstName.toLowerCase()}${user.lastName.toLowerCase()}`.replace(/\s+/g, '')
    : '';

  const links = [
    { href: '/', icon: Home, label: 'Home' },
    { href: '/search', icon: Compass, label: 'Explore' },
    {
      href: '/notifications',
      icon: Bell,
      label: 'Notifications',
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    { href: '/messages', icon: Mail, label: 'Messages' },
    { href: '/groups', icon: Users, label: 'Communities' },
    ...(user?.id ? [{ href: `/profile/${user.id}`, icon: User, label: 'Profile' }] : []),
  ];

  return (
    <div className="x-left-rail">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Sayplaza Home">
          <BrandMark size={36} />
        </Link>

        <nav className="sidebar-nav" aria-label="Main navigation">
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
                className={cn('sidebar-link', isActive && 'sidebar-link-active')}
              >
                <div className="sidebar-link-icon">
                  <Icon size={22} strokeWidth={isActive ? 2.4 : 1.9} />
                  {link.badge !== undefined && (
                    <span className="sidebar-badge">
                      {link.badge > 99 ? '99+' : link.badge}
                    </span>
                  )}
                </div>
                <span className="sidebar-link-label">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          className="sidebar-post-btn"
          onClick={() => setComposeOpen(true)}
          aria-label="Create post"
        >
          <Feather size={18} />
          <span className="sidebar-post-text">New Post</span>
        </button>

        <ThemeToggle />

        <div className="sidebar-footer">
          {user && (
            <div className="sidebar-account">
              <Link
                href={`/profile/${user.id}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  minWidth: 0,
                  flex: 1,
                  textDecoration: 'none',
                }}
              >
                <Avatar
                  size="md"
                  src={user.avatarUrl}
                  name={`${user.firstName} ${user.lastName}`}
                />
                <div className="sidebar-account-info">
                  <span className="sidebar-user-name">
                    {user.firstName} {user.lastName}
                  </span>
                  <span className="sidebar-user-handle">{handle}</span>
                </div>
              </Link>
              <button
                type="button"
                className="sidebar-logout-btn"
                onClick={logout}
                aria-label="Log out"
                title="Log out"
              >
                <LogOut size={18} />
              </button>
            </div>
          )}
        </div>
      </aside>

      <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Create Post" size="md">
        <CreatePost onPosted={() => setComposeOpen(false)} compact />
      </Modal>
    </div>
  );
}
