'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LogOut, Settings } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { BrandMark } from '../ui/BrandMark';
import { Avatar } from '../ui/Avatar';
import { Modal } from '../ui/Modal';
import { CreatePost } from '../posts/CreatePost';

export function MobileTopBar() {
  const { user, logout } = useAuthStore();
  const [composeOpen, setComposeOpen] = useState(false);

  return (
    <>
      <div className="mobile-top-bar">
        <Link href="/" aria-label="Sayplaza Home" style={{ display: 'inline-flex', alignItems: 'center' }}>
          <BrandMark size={30} />
        </Link>

        <div className="mobile-top-actions">
          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="btn btn-cta btn-sm"
            aria-label="Create post"
            style={{ height: 32, padding: '0 14px' }}
          >
            Post
          </button>

          {user && (
            <Link href={`/profile/${user.id}`} aria-label="Profile" style={{ display: 'inline-flex' }}>
              <Avatar
                size="sm"
                src={user.avatarUrl}
                name={`${user.firstName} ${user.lastName}`}
              />
            </Link>
          )}

          <Link
            href="/settings"
            className="mobile-icon-btn"
            aria-label="Settings"
            title="Settings"
          >
            <Settings size={16} />
          </Link>

          <button
            type="button"
            onClick={logout}
            className="mobile-icon-btn"
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>

      <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Create Post" size="md">
        <CreatePost onPosted={() => setComposeOpen(false)} compact />
      </Modal>
    </>
  );
}
