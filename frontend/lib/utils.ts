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
