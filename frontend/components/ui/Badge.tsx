import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'primary' | 'success' | 'danger' | 'warning' | 'info';
type BadgeSize = 'sm' | 'md';

interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  children: React.ReactNode;
  className?: string;
}

const variants: Record<BadgeVariant, string> = {
  default:  'badge-default',
  primary:  'badge-primary',
  success:  'badge-success',
  danger:   'badge-danger',
  warning:  'badge-warning',
  info:     'badge-info',
};

const sizes: Record<BadgeSize, string> = {
  sm: 'badge-sm',
  md: 'badge-md',
};

export function Badge({ variant = 'default', size = 'md', children, className }: BadgeProps) {
  return (
    <span className={cn('badge', variants[variant], sizes[size], className)}>
      {children}
    </span>
  );
}
