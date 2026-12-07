'use client';

import { useState, useEffect, useRef } from 'react';
import { Camera, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Avatar } from '../ui/Avatar';
import { useToast } from '../ui/Toast';
import { useAuthStore } from '@/store/useAuthStore';
import { UserProfile, useUserStore } from '@/store/useUserStore';
import api from '@/lib/axios';

const MAX_AVATAR_BYTES = 8 * 1024 * 1024;
const ACCEPTED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_BIO_LENGTH = 200;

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
  const { toast } = useToast();

  const [firstName, setFirstName] = useState(profile?.firstName || user?.firstName || '');
  const [lastName, setLastName] = useState(profile?.lastName || user?.lastName || '');
  const [bio, setBio] = useState(profile?.bio ?? user?.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    profile?.avatarUrl ?? user?.avatarUrl ?? null,
  );
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setFirstName(profile?.firstName || user?.firstName || '');
      setLastName(profile?.lastName || user?.lastName || '');
      setBio(profile?.bio ?? user?.bio ?? '');
      setAvatarUrl(profile?.avatarUrl ?? user?.avatarUrl ?? null);
      setLocalPreview(null);
      setFormError(null);
    }
  }, [open, profile, user]);

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    };
  }, [localPreview]);

  const handleAvatarFile = async (file: File) => {
    setFormError(null);
    if (!ACCEPTED_AVATAR_TYPES.includes(file.type)) {
      setFormError('Please select a JPG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setFormError('Profile image must be under 8 MB.');
      return;
    }

    if (localPreview) URL.revokeObjectURL(localPreview);
    const preview = URL.createObjectURL(file);
    setLocalPreview(preview);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/media/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploadedUrl: string | undefined = res.data?.url;
      if (!uploadedUrl) throw new Error('Upload did not return a URL');
      setAvatarUrl(uploadedUrl);
      toast('Photo uploaded — click Save changes to apply', 'success');
    } catch (error: any) {
      const msg = error?.response?.data?.message || 'Failed to upload image.';
      setFormError(Array.isArray(msg) ? msg[0] : msg);
      setLocalPreview(null);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = () => {
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setAvatarUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isUploading) return;

    const trimmedFirst = firstName.trim();
    const trimmedLast = lastName.trim();
    if (!trimmedFirst) {
      setFormError('First name is required.');
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      const fullName = `${trimmedFirst} ${trimmedLast}`.trim();
      const trimmedBio = bio.trim();

      await api.patch('/users/me', {
        first_last_name: fullName,
        bio: trimmedBio,
        avatar_url: avatarUrl,
      });

      if (user) {
        setUser({
          ...user,
          firstName: trimmedFirst,
          lastName: trimmedLast,
          bio: trimmedBio,
          avatarUrl: avatarUrl || undefined,
        });
        updateCachedProfile(user.id, {
          firstName: trimmedFirst,
          lastName: trimmedLast,
          bio: trimmedBio,
          avatarUrl: avatarUrl || undefined,
        });
      }

      toast('Profile updated', 'success');
      onSuccess();
      onClose();
    } catch (error: any) {
      const msg = error?.response?.data?.message || 'Failed to update profile. Please try again.';
      const readable = Array.isArray(msg) ? msg[0] : msg;
      setFormError(readable);
      toast(readable, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const displayName = `${firstName} ${lastName}`.trim() || 'Your Profile';
  const displayedAvatar = localPreview || avatarUrl || undefined;

  return (
    <Modal open={open} onClose={onClose} title="Edit profile" size="md">
      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        {formError && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 9,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'var(--danger-muted)',
              border: '1px solid color-mix(in srgb, var(--danger) 35%, transparent)',
              color: 'var(--danger)',
              fontSize: 13.5,
              lineHeight: 1.4,
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{formError}</span>
          </div>
        )}

        {/* Avatar Picker Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: '12px 14px',
            borderRadius: 14,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <Avatar size="xl" name={displayName} src={displayedAvatar} />
            {isUploading && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  background: 'rgba(12, 12, 13, 0.55)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                }}
              >
                <Loader2 size={20} className="animate-spin" />
              </div>
            )}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
              Profile photo
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 10 }}>
              JPG, PNG, WebP, or GIF up to 8 MB.
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleAvatarFile(f);
                }}
              />
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="btn btn-secondary btn-sm"
                style={{ gap: 6 }}
              >
                <Camera size={14} />
                <span>{displayedAvatar ? 'Change photo' : 'Upload photo'}</span>
              </button>
              {displayedAvatar && (
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={handleRemoveAvatar}
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--danger)', gap: 5 }}
                >
                  <Trash2 size={14} />
                  <span>Remove</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Name Fields (responsive 2-col on wider screens, stacked on narrow phones) */}
        <div className="x-name-grid">
          <Input
            id="edit-first-name"
            label="First name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            maxLength={60}
            required
          />
          <Input
            id="edit-last-name"
            label="Last name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            maxLength={60}
          />
        </div>

        {/* Bio Field with Counter */}
        <div className="input-wrapper">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <label htmlFor="edit-bio" className="input-label">
              Bio
            </label>
            <span
              style={{
                fontSize: 11.5,
                color: bio.length >= MAX_BIO_LENGTH ? 'var(--danger)' : 'var(--text-muted)',
              }}
            >
              {bio.length}/{MAX_BIO_LENGTH}
            </span>
          </div>
          <textarea
            id="edit-bio"
            placeholder="Tell people a little about yourself..."
            value={bio}
            maxLength={MAX_BIO_LENGTH}
            onChange={(e) => setBio(e.target.value)}
            rows={3}
            className="input-field"
            style={{
              height: 'auto',
              minHeight: 88,
              padding: '10px 14px',
              lineHeight: 1.5,
              resize: 'none',
            }}
          />
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            paddingTop: 12,
            borderTop: '1px solid var(--border)',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary btn-md"
            onClick={onClose}
            disabled={isSaving || isUploading}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving || isUploading}
            className={`btn btn-cta btn-md ${isSaving || isUploading ? 'btn-disabled' : ''}`}
            style={{ gap: 7 }}
          >
            {isSaving && <Loader2 size={15} className="animate-spin" />}
            <span>{isSaving ? 'Saving...' : 'Save changes'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
