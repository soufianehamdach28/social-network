'use client';

import { useState, useEffect } from 'react';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  onSearch: (query: string) => void;
  placeholder?: string;
}

export function SearchBar({ onSearch, placeholder = 'Search VibeNet...' }: SearchBarProps) {
  const [inputValue, setInputValue] = useState('');

  // Debounce logic
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(inputValue);
    }, 400);

    return () => clearTimeout(timer);
  }, [inputValue, onSearch]);

  const handleClear = () => {
    setInputValue('');
  };

  return (
    <div style={{ position: 'relative', width: '100%', marginBottom: 24 }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-full)',
        padding: '0 16px',
        height: 48,
        boxShadow: 'var(--shadow-sm)',
        transition: 'border-color 0.2s',
      }}
      className="focus-within:border-[color:var(--primary)]"
      >
        <Search size={20} color="var(--text-muted)" style={{ marginRight: 12 }} />
        
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder={placeholder}
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: 'var(--text-primary)',
            fontSize: '1rem',
          }}
        />

        {inputValue && (
          <button 
            onClick={handleClear}
            style={{
              background: 'none',
              border: 'none',
              padding: 4,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-muted)',
              borderRadius: '50%',
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
