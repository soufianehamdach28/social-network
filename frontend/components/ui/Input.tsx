'use client';

import { cn } from '@/lib/utils';
import React, { forwardRef } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, helperText, error, leftIcon, rightIcon, className, id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

    return (
      <div className="input-wrapper">
        {label && (
          <label htmlFor={inputId} className="input-label">
            {label}
          </label>
        )}

        <div className="input-field-wrapper">
          {leftIcon && <span className="input-icon-left">{leftIcon}</span>}

          <input
            ref={ref}
            id={inputId}
            className={cn(
              'input-field',
              error && 'input-error',
              leftIcon && 'input-pl-icon',
              rightIcon && 'input-pr-icon',
              className
            )}
            {...props}
          />

          {rightIcon && (
            <span className="input-icon-right" style={{ pointerEvents: 'auto' }}>
              {rightIcon}
            </span>
          )}
        </div>

        {(error || helperText) && (
          <p className={cn('input-helper', error && 'input-helper-error')}>
            {error || helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
