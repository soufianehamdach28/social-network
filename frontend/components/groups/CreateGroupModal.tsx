'use client';

import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { useGroupStore } from '@/store/useGroupStore';

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
}

const TITLE_MAX = 80;
const DESC_MAX = 240;

export function CreateGroupModal({ open, onClose }: CreateGroupModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { createGroup } = useGroupStore();
  const { toast } = useToast();

  const handleClose = () => {
    if (isLoading) return;
    setError('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isLoading) return;

    setIsLoading(true);
    setError('');
    try {
      const created = await createGroup(title, description);
      setTitle('');
      setDescription('');
      toast(`Created "${created.title}"`, 'success');
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || 'Could not create community. Please try again.';
      setError(Array.isArray(msg) ? msg[0] : String(msg));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Create community">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label
              htmlFor="create-group-title"
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Community name
            </label>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {title.length}/{TITLE_MAX}
            </span>
          </div>
          <input
            id="create-group-title"
            type="text"
            maxLength={TITLE_MAX}
            placeholder="e.g. Product Builders, Minimal Design"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input-field"
            required
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label
              htmlFor="create-group-description"
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}
            >
              Description
            </label>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {description.length}/{DESC_MAX}
            </span>
          </div>
          <textarea
            id="create-group-description"
            maxLength={DESC_MAX}
            placeholder="What brings members together here?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input-field"
            style={{ minHeight: 96, resize: 'vertical', paddingTop: 10 }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <button
            type="submit"
            disabled={isLoading || !title.trim()}
            className={`btn btn-cta btn-md ${isLoading || !title.trim() ? 'btn-disabled' : ''}`}
          >
            {isLoading ? 'Creating...' : 'Create community'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
