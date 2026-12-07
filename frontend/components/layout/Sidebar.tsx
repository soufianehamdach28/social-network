'use client';

import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { LogOut } from 'lucide-react';
import {
  HomeIcon,
  ExploreIcon,
  NotificationsIcon,
  MessagesIcon,
  CommunitiesIcon,
  ProfileIcon,
  SettingsIcon,
  ComposeIcon,
} from '../ui/NavIcons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/useAuthStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useChatStore } from '@/store/useChatStore';
import { Avatar } from '../ui/Avatar';
import { BrandMark } from '../ui/BrandMark';
import { Modal } from '../ui/Modal';
import { CreatePost } from '../posts/CreatePost';

export function Sidebar({ compact }: { compact?: boolean }) {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const unreadMessagesCount = useChatStore((state) => state.unreadCount);
  const [composeOpen, setComposeOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [hoveredMenu, setHoveredMenu] = useState<'profile' | 'logout' | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; bottom: number }>({ left: 16, bottom: 76 });
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  const isCompact = compact ?? pathname.startsWith('/messages');

  // Close compact account menu on route change, Escape, or click outside
  useEffect(() => {
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(target) &&
        accountTriggerRef.current &&
        !accountTriggerRef.current.contains(target)
      ) {
        setAccountMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [accountMenuOpen]);

  const toggleCompactAccountMenu = () => {
    if (!accountMenuOpen && accountTriggerRef.current) {
      const rect = accountTriggerRef.current.getBoundingClientRect();
      setMenuPos({
        left: Math.max(12, rect.left),
        bottom: window.innerHeight - rect.top + 10,
      });
    }
    setAccountMenuOpen((v) => !v);
  };

  const handle = user
    ? `@${user.firstName.toLowerCase()}${user.lastName.toLowerCase()}`.replace(/\s+/g, '')
    : '';

  const links = [
    { href: '/', icon: HomeIcon, label: 'Home' },
    { href: '/search', icon: ExploreIcon, label: 'Explore' },
    {
      href: '/notifications',
      icon: NotificationsIcon,
      label: 'Notifications',
      badge: unreadCount > 0 ? unreadCount : undefined,
    },
    {
      href: '/messages',
      icon: MessagesIcon,
      label: 'Messages',
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
    },
    { href: '/groups', icon: CommunitiesIcon, label: 'Communities' },
    ...(user?.id ? [{ href: `/profile/${user.id}`, icon: ProfileIcon, label: 'Profile' }] : []),
    { href: '/settings', icon: SettingsIcon, label: 'Settings' },
  ];

  return (
    <div
      className={cn('x-left-rail', isCompact && 'x-left-rail-compact')}
      style={isCompact ? { width: 76 } : undefined}
    >
      <aside
        className="sidebar"
        style={isCompact ? { alignItems: 'center', padding: '14px 8px 16px' } : undefined}
      >
        <Link href="/" className="sidebar-brand" aria-label="Sayplaza Home" title="Sayplaza">
          <BrandMark size={36} />
        </Link>

        <nav
          className="sidebar-nav"
          aria-label="Main navigation"
          style={isCompact ? { alignItems: 'center' } : undefined}
        >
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
                title={link.label}
                aria-label={link.label}
                className={cn('sidebar-link', isActive && 'sidebar-link-active')}
                style={isCompact ? { padding: '0 12px', height: 48 } : { height: 48 }}
              >
                <div className="sidebar-link-icon">
                  <Icon size={23} active={isActive} />
                  {link.badge !== undefined && (
                    <span className="sidebar-badge">
                      {link.badge > 99 ? '99+' : link.badge}
                    </span>
                  )}
                </div>
                {!isCompact && <span className="sidebar-link-label">{link.label}</span>}
              </Link>
            );
          })}
        </nav>

        {isCompact ? (
          <button
            type="button"
            className="sidebar-post-btn"
            onClick={() => setComposeOpen(true)}
            aria-label="New Post"
            title="New Post"
            style={{ width: 46, height: 46, padding: 0, borderRadius: '50%' }}
          >
            <ComposeIcon size={20} />
          </button>
        ) : (
          <button
            type="button"
            className="sidebar-post-btn"
            onClick={() => setComposeOpen(true)}
            aria-label="Create post"
          >
            <span className="sidebar-post-short">Post</span>
            <span className="sidebar-post-text">New Post</span>
          </button>
        )}

        <div
          className="sidebar-footer"
          style={isCompact ? { alignItems: 'center' } : undefined}
        >
          {user &&
            (isCompact ? (
              <button
                ref={accountTriggerRef}
                type="button"
                onClick={toggleCompactAccountMenu}
                aria-haspopup="menu"
                aria-expanded={accountMenuOpen}
                aria-label={`Account menu for ${handle}`}
                title={`${user.firstName} ${user.lastName} (${handle})`}
                className="sidebar-account"
                style={{
                  border: 'none',
                  background: accountMenuOpen ? 'var(--bg-hover-pill)' : 'transparent',
                  padding: 6,
                  borderRadius: '50%',
                  cursor: 'pointer',
                }}
              >
                <Avatar
                  size="md"
                  src={user.avatarUrl}
                  name={`${user.firstName} ${user.lastName}`}
                />
              </button>
            ) : (
              <div className="sidebar-account">
                <Link
                  href={`/profile/${user.id}`}
                  title={`${user.firstName} ${user.lastName}`}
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
            ))}
        </div>
      </aside>

      {/* Compact Profile / Disconnect Popover (on /messages) */}
      {isCompact && accountMenuOpen && user && (
        <div
          ref={accountMenuRef}
          role="menu"
          aria-label="Account options"
          style={{
            position: 'fixed',
            left: menuPos.left,
            bottom: menuPos.bottom,
            width: 244,
            background: 'var(--bg-base)',
            border: '1px solid var(--border-strong)',
            borderRadius: 16,
            boxShadow: 'var(--shadow-lg)',
            padding: 6,
            zIndex: 95,
          }}
        >
          <Link
            href={`/profile/${user.id}`}
            role="menuitem"
            onClick={() => setAccountMenuOpen(false)}
            onMouseEnter={() => setHoveredMenu('profile')}
            onMouseLeave={() => setHoveredMenu(null)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 10,
              textDecoration: 'none',
              color: 'var(--text-primary)',
              background: hoveredMenu === 'profile' ? 'var(--bg-hover-pill)' : 'transparent',
              transition: 'background 140ms ease',
            }}
          >
            <Avatar
              size="md"
              src={user.avatarUrl}
              name={`${user.firstName} ${user.lastName}`}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {user.firstName} {user.lastName}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {handle}
              </div>
            </div>
          </Link>

          <div style={{ height: 1, background: 'var(--border)', margin: '4px 6px' }} />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAccountMenuOpen(false);
              logout();
            }}
            onMouseEnter={() => setHoveredMenu('logout')}
            onMouseLeave={() => setHoveredMenu(null)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              padding: '10px 12px',
              borderRadius: 10,
              border: 'none',
              background: hoveredMenu === 'logout' ? 'var(--danger-muted)' : 'transparent',
              color: 'var(--danger)',
              fontSize: 13.5,
              fontWeight: 700,
              cursor: 'pointer',
              textAlign: 'left',
              fontFamily: 'inherit',
              transition: 'background 140ms ease',
            }}
          >
            <span
              style={{
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              Log out {handle}
            </span>
          </button>
        </div>
      )}

      <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Create Post" size="md">
        <CreatePost onPosted={() => setComposeOpen(false)} compact />
      </Modal>
    </div>
  );
}
