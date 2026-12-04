'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import Image from 'next/image';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface AvatarProps {
  src?: string | null;
  name?: string;
  size?: AvatarSize;
  online?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const sizes: Record<AvatarSize, { container: string; text: string; dot: string }> = {
  xs: { container: 'avatar-xs', text: 'text-[10px]', dot: 'avatar-dot-xs' },
  sm: { container: 'avatar-sm', text: 'text-xs', dot: 'avatar-dot-sm' },
  md: { container: 'avatar-md', text: 'text-sm', dot: 'avatar-dot-md' },
  lg: { container: 'avatar-lg', text: 'text-base', dot: 'avatar-dot-lg' },
  xl: { container: 'avatar-xl', text: 'text-xl', dot: 'avatar-dot-xl' },
};

function getInitials(name?: string) {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function Avatar({ src, name, size = 'md', online, className, style }: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const s = sizes[size];
  const showImage = Boolean(src && !imgError);

  return (
    <div className={cn('avatar', s.container, className)} style={style}>
      {showImage && src ? (
        <Image
          src={src}
          alt={name || 'User avatar'}
          fill
          unoptimized
          onError={() => setImgError(true)}
          className="object-cover"
          sizes="80px"
        />
      ) : (
        <span className={cn('avatar-initials', s.text)}>{getInitials(name)}</span>
      )}
      {online !== undefined && (
        <span className={cn('avatar-dot', s.dot, online ? 'avatar-online' : 'avatar-offline')} />
      )}
    </div>
  );
}
