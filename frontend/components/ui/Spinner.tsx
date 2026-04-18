import { cn } from '@/lib/utils';

type SpinnerSize = 'sm' | 'md' | 'lg';
type SpinnerColor = 'accent' | 'white' | 'muted' | 'current';

interface SpinnerProps {
  size?: SpinnerSize;
  color?: SpinnerColor;
  className?: string;
}

const sizes: Record<SpinnerSize, string> = {
  sm: 'spinner-sm',
  md: 'spinner-md',
  lg: 'spinner-lg',
};

const colors: Record<SpinnerColor, string> = {
  accent:  'spinner-accent',
  white:   'spinner-white',
  muted:   'spinner-muted',
  current: 'spinner-current',
};

export function Spinner({ size = 'md', color = 'accent', className }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn('spinner', sizes[size], colors[color], className)}
    />
  );
}
