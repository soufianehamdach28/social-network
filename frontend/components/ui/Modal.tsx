'use client';

import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizes = {
  sm: 'modal-sm',
  md: 'modal-md',
  lg: 'modal-lg',
};

export function Modal({ open, onClose, title, children, className, size = 'md' }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open, onClose]);

  // Prevent body scroll
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div className="backdrop" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
        className="modal-wrapper"
      >
        <div
          ref={panelRef}
          className={cn('modal-panel', sizes[size], 'animate-scale-in', className)}
        >
          {(title || true) && (
            <div className="modal-header">
              {title && <h3 id="modal-title" className="modal-title">{title}</h3>}
              <button
                onClick={onClose}
                className="modal-close"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
          )}
          <div className="modal-body">{children}</div>
        </div>
      </div>
    </>,
    document.body
  );
}
