'use client';

import { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useAuthStore } from '@/store/useAuthStore';
import { UserProfile, useUserStore } from '@/store/useUserStore';
import api from '@/lib/axios';

interface EditProfileModalProps {
  open: boolean;
  profile?: UserProfile;
  onClose: () => void;
  onSuccess: () => void;
}

export function EditProfileModal({ open, profile, onClose, onSuccess }: EditProfileModalProps) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const updateCachedProfile = useUserStore((state) => state.updateCachedProfile);

  const [firstName, setFirstName] = useState(profile?.firstName || user?.firstName || '');
  const [lastName, setLastName] = useState(profile?.lastName || user?.lastName || '');
  const [bio, setBio] = useState(profile?.bio ?? user?.bio ?? '');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setFirstName(profile?.firstName || user?.firstName || '');
      setLastName(profile?.lastName || user?.lastName || '');
      setBio(profile?.bio ?? user?.bio ?? '');
    }
  }, [open, profile, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const trimmedFirst = firstName.trim();
      const trimmedLast = lastName.trim();
      const fullName = `${trimmedFirst} ${trimmedLast}`.trim();

      await api.patch('/users/me', {
        first_last_name: fullName,
        bio: bio.trim(),
      });

      if (user) {
        setUser({
          ...user,
          firstName: trimmedFirst,
          lastName: trimmedLast,
          bio: bio.trim(),
        });
        updateCachedProfile(user.id, {
          firstName: trimmedFirst,
          lastName: trimmedLast,
          bio: bio.trim(),
        });
      }

      onSuccess();
      onClose();
    } catch (error) {
      console.error('Failed to update profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit Profile">
      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
      >
        <div style={{ display: 'flex', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
            <label
              htmlFor="edit-first-name"
              style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}
            >
              First Name
            </label>
            <input
              id="edit-first-name"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              style={{
                padding: '10px 12px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
              required
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
            <label
              htmlFor="edit-last-name"
              style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}
            >
              Last Name
            </label>
            <input
              id="edit-last-name"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              style={{
                padding: '10px 12px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
              required
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label
            htmlFor="edit-bio"
            style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text-secondary)' }}
          >
            Bio
          </label>
          <textarea
            id="edit-bio"
            placeholder="Tell us about yourself..."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            style={{
              padding: '10px 12px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)',
              outline: 'none',
              minHeight: '80px',
              resize: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
