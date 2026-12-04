'use client';

import { Suspense, useState, useCallback, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { SearchBar } from '@/components/search/SearchBar';
import { SearchResults } from '@/components/search/SearchResults';
import { useSearchStore } from '@/store/useSearchStore';

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const { results, isLoading, search } = useSearchStore();

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      search(initialQuery);
    }
  }, [initialQuery, search]);

  const handleSearch = useCallback(
    (newQuery: string) => {
      const trimmed = newQuery.trim();
      setQuery((prev) => {
        if (prev === trimmed) return prev;
        search(trimmed);
        return trimmed;
      });
    },
    [search],
  );

  return (
    <div>
      <header className="x-sticky-header" style={{ padding: '10px 16px' }}>
        <SearchBar onSearch={handleSearch} initialValue={initialQuery} placeholder="Search people, posts, communities" />
      </header>

      <section aria-label="Search results">
        <SearchResults
          query={query}
          isSearching={isLoading}
          users={results.users}
          posts={results.posts}
          groups={results.groups}
        />
      </section>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24, color: 'var(--text-secondary)' }}>Loading explore...</div>}>
      <SearchContent />
    </Suspense>
  );
}
