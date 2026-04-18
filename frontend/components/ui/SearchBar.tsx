'use client';

import { cn } from '@/lib/utils';
import { Search, X } from 'lucide-react';
import { useRef, useState } from 'react';

interface SearchBarProps {
  placeholder?: string;
  onSearch?: (value: string) => void;
  className?: string;
  debounceMs?: number;
  autoFocus?: boolean;
}

export function SearchBar({
  placeholder = 'Search…',
  onSearch,
  className,
  debounceMs = 300,
  autoFocus = false,
}: SearchBarProps) {
  const [value, setValue] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setValue(v);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      onSearch?.(v);
    }, debounceMs);
  };

  const handleClear = () => {
    setValue('');
    onSearch?.('');
  };

  return (
    <div className={cn('searchbar', className)}>
      <Search className="searchbar-icon" size={16} aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="searchbar-input"
        aria-label={placeholder}
      />
      {value && (
        <button
          onClick={handleClear}
          className="searchbar-clear"
          aria-label="Clear search"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
