import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { formatDistanceToNow } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(
  dateInput?: string | Date | null,
  addSuffix = true,
): string {
  if (!dateInput) return 'Just now';
  try {
    const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(date.getTime())) return 'Just now';
    return formatDistanceToNow(date, { addSuffix });
  } catch {
    return 'Just now';
  }
}

export function formatLastSeen(
  isOnline: boolean,
  lastSeen?: string | Date | null,
): string {
  if (isOnline) return 'Active now';
  if (!lastSeen) return 'Offline';
  try {
    const date = lastSeen instanceof Date ? lastSeen : new Date(lastSeen);
    if (Number.isNaN(date.getTime())) return 'Offline';

    const diffMs = Math.max(0, Date.now() - date.getTime());
    const diffMins = Math.floor(diffMs / 60_000);
    if (diffMins < 1) return 'Active just now';
    if (diffMins < 60) {
      return `Active ${diffMins} ${diffMins === 1 ? 'minute' : 'minutes'} ago`;
    }

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) {
      return `Active ${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
    }

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return 'Active yesterday';
    if (diffDays < 7) return `Active ${diffDays} days ago`;

    return `Active ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  } catch {
    return 'Offline';
  }
}
