'use client';

import { Suspense, useState, useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { SmartSearchBox } from '@/components/search/SmartSearchBox';
import { SearchResults } from '@/components/search/SearchResults';
import { useSearchStore } from '@/store/useSearchStore';

function SearchContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const queryRef = useRef(initialQuery.trim());
  const { results, isLoading, search } = useSearchStore();

  useEffect(() => {
    const trimmed = initialQuery.trim();
    queryRef.current = trimmed;
    setQuery(trimmed);
    if (trimmed) {
      search(trimmed);
    }
  }, [initialQuery, search]);

  const handleSearch = useCallback(
    (newQuery: string) => {
      const trimmed = newQuery.trim();
      if (queryRef.current === trimmed) return;
      queryRef.current = trimmed;
      setQuery(trimmed);
      search(trimmed);
    },
    [search],
  );

  return (
    <div>
      <header className="x-sticky-header" style={{ padding: '10px 16px' }}>
        <SmartSearchBox
          onQuerySubmit={handleSearch}
          liveUpdatePage
          initialValue={query}
          placeholder="Search people, posts, communities, #topics"
        />
      </header>

      <section aria-label="Search results">
        <SearchResults
          query={query}
          isSearching={isLoading}
          users={results.users}
          posts={results.posts}
          groups={results.groups}
          hashtags={results.hashtags}
          onSelectTopic={handleSearch}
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
