'use client';

import { cn } from '@/lib/utils';
import { Spinner } from './Spinner';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:   'btn-primary',
  secondary: 'btn-secondary',
  ghost:     'btn-ghost',
  danger:    'btn-danger',
  success:   'btn-success',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'btn-sm',
  md: 'btn-md',
  lg: 'btn-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      className={cn(
        'btn',
        variantStyles[variant],
        sizeStyles[size],
        fullWidth && 'btn-full',
        isDisabled && 'btn-disabled',
        className
      )}
      disabled={isDisabled}
      {...props}
    >
      {loading ? (
        <Spinner size="sm" color="current" />
      ) : (
        leftIcon && <span className="btn-icon">{leftIcon}</span>
      )}
      {children && <span>{children}</span>}
      {rightIcon && !loading && <span className="btn-icon">{rightIcon}</span>}
    </button>
  );
}
