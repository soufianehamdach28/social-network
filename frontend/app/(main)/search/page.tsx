'use client';

import { useState } from 'react';
import { SearchBar } from '@/components/search/SearchBar';
import { SearchResults } from '@/components/search/SearchResults';
import { useSearchStore } from '@/store/useSearchStore';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const { results, isLoading, search } = useSearchStore();

  const handleSearch = (newQuery: string) => {
    const trimmed = newQuery.trim();
    if (trimmed === query) return;
    
    setQuery(trimmed);
    search(trimmed);
  };

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '24px 16px' }}>
      <header style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 16px 0' }}>
          Discover
        </h1>
        <SearchBar onSearch={handleSearch} />
      </header>

      <main>
        <SearchResults 
          query={query}
          isSearching={isLoading}
          users={results.users}
          posts={results.posts}
        />
      </main>
    </div>
  );
}
