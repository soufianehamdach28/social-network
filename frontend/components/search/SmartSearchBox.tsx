'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Users, Hash, Clock, ArrowUpRight, Loader2 } from 'lucide-react';
import api from '@/lib/axios';
import { Avatar } from '../ui/Avatar';

interface SuggestUser {
  id: string;
  first_last_name: string;
  avatar_url?: string | null;
  bio?: string | null;
  is_private?: boolean;
  is_following?: boolean;
  follows_you?: boolean;
  mutual_count?: number;
  followers_count?: number;
}

interface SuggestGroup {
  id: string;
  title: string;
  description?: string | null;
  is_member?: boolean;
  members_count?: number;
  _count?: { group_members?: number };
}

interface SuggestHashtag {
  id: string;
  name: string;
  usage_count?: number;
}

interface SuggestPayload {
  users: SuggestUser[];
  groups: SuggestGroup[];
  hashtags: SuggestHashtag[];
}

interface SmartSearchBoxProps {
  placeholder?: string;
  initialValue?: string;
  onQuerySubmit?: (query: string) => void;
  liveUpdatePage?: boolean;
}

const RECENT_STORAGE_KEY = 'sayplaza_recent_searches';
const MAX_RECENT = 5;

function loadRecent(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x) => typeof x === 'string').slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function saveRecent(term: string): string[] {
  const clean = term.trim();
  if (!clean || typeof window === 'undefined') return loadRecent();
  const next = [
    clean,
    ...loadRecent().filter((t) => t.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, MAX_RECENT);
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function highlightText(text: string, query: string) {
  const cleanQ = query.trim().replace(/^[@#]+/, '');
  if (!cleanQ) return text;
  const idx = text.toLowerCase().indexOf(cleanQ.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span style={{ color: 'var(--accent)', fontWeight: 800 }}>
        {text.slice(idx, idx + cleanQ.length)}
      </span>
      {text.slice(idx + cleanQ.length)}
    </>
  );
}

type FlatNavItem =
  | { kind: 'search'; query: string }
  | { kind: 'user'; user: SuggestUser }
  | { kind: 'group'; group: SuggestGroup }
  | { kind: 'hashtag'; tag: SuggestHashtag }
  | { kind: 'recent'; term: string };

const ROW_BASE_STYLE: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: 12,
  padding: '10px 14px',
  border: 'none',
  textAlign: 'left',
  cursor: 'pointer',
  color: 'var(--text-primary)',
  fontFamily: 'inherit',
  transition: 'background 140ms ease',
};

const ICON_CIRCLE_STYLE: React.CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: '50%',
  background: 'var(--bg-surface)',
  border: '1px solid var(--border)',
  color: 'var(--text-secondary)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const SECTION_HEADING_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 14px 4px',
  fontSize: 11.5,
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: 'var(--text-muted)',
};

const REL_PILL_STYLE: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  fontSize: 11,
  fontWeight: 600,
  color: 'var(--text-secondary)',
  background: 'var(--bg-surface)',
  border: '1px solid var(--border)',
  padding: '2px 8px',
  borderRadius: 9999,
  whiteSpace: 'nowrap',
  flexShrink: 0,
};

export function SmartSearchBox({
  placeholder = 'Search',
  initialValue = '',
  onQuerySubmit,
  liveUpdatePage = false,
}: SmartSearchBoxProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestPayload>({
    users: [],
    groups: [],
    hashtags: [],
  });
  const [recent, setRecent] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  useEffect(() => {
    setRecent(loadRecent());
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Fetch debounced ranked autocomplete suggestions
  useEffect(() => {
    if (!isOpen) return;

    const currentReq = ++reqIdRef.current;
    const delay = value.trim() ? 180 : 0;

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await api.get(`/search/suggest?q=${encodeURIComponent(value.trim())}`);
        if (currentReq !== reqIdRef.current) return;
        const data = res.data || {};
        setSuggestions({
          users: Array.isArray(data.users) ? data.users : [],
          groups: Array.isArray(data.groups) ? data.groups : [],
          hashtags: Array.isArray(data.hashtags) ? data.hashtags : [],
        });
        setActiveIndex(-1);
      } catch {
        // Silent fallback on transient error
      } finally {
        if (currentReq === reqIdRef.current) {
          setIsLoading(false);
        }
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [value, isOpen]);

  // Optional live page search sync (used on /search)
  useEffect(() => {
    if (!liveUpdatePage || !onQuerySubmit) return;
    const timer = setTimeout(() => {
      onQuerySubmit(value);
    }, 260);
    return () => clearTimeout(timer);
  }, [value, liveUpdatePage, onQuerySubmit]);

  const navigateSearch = useCallback(
    (q: string) => {
      const trimmed = q.trim();
      setIsOpen(false);
      setActiveIndex(-1);
      if (trimmed) {
        setRecent(saveRecent(trimmed));
      }
      if (onQuerySubmit) {
        setValue(trimmed);
        onQuerySubmit(trimmed);
      } else {
        router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
      }
    },
    [onQuerySubmit, router],
  );

  // Build flat keyboard-navigable list matching visual order
  const flatItems: FlatNavItem[] = [];
  const trimmed = value.trim();
  if (!trimmed) {
    for (const term of recent) flatItems.push({ kind: 'recent', term });
    for (const user of suggestions.users) flatItems.push({ kind: 'user', user });
    for (const tag of suggestions.hashtags) flatItems.push({ kind: 'hashtag', tag });
  } else {
    flatItems.push({ kind: 'search', query: trimmed });
    for (const user of suggestions.users) flatItems.push({ kind: 'user', user });
    for (const group of suggestions.groups) flatItems.push({ kind: 'group', group });
    for (const tag of suggestions.hashtags) flatItems.push({ kind: 'hashtag', tag });
  }

  const executeItem = (item: FlatNavItem) => {
    setIsOpen(false);
    setActiveIndex(-1);
    if (item.kind === 'search') {
      navigateSearch(item.query);
    } else if (item.kind === 'recent') {
      navigateSearch(item.term);
    } else if (item.kind === 'user') {
      if (trimmed) setRecent(saveRecent(trimmed));
      router.push(`/profile/${item.user.id}`);
    } else if (item.kind === 'group') {
      if (trimmed) setRecent(saveRecent(trimmed));
      router.push(`/groups/${item.group.id}`);
    } else if (item.kind === 'hashtag') {
      navigateSearch(`#${item.tag.name}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? flatItems.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && flatItems[activeIndex]) {
        executeItem(flatItems[activeIndex]);
      } else {
        navigateSearch(value);
      }
    }
  };

  const removeRecentTerm = (term: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = recent.filter((t) => t !== term);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const clearAllRecent = () => {
    setRecent([]);
    try {
      localStorage.removeItem(RECENT_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const getIndexOf = (predicate: (item: FlatNavItem) => boolean) =>
    flatItems.findIndex(predicate);

  const rowBg = (key: string, idx: number) =>
    activeIndex === idx || hoveredKey === key ? 'var(--bg-hover-pill)' : 'transparent';

  const hasAnySuggestions =
    suggestions.users.length > 0 ||
    suggestions.groups.length > 0 ||
    suggestions.hashtags.length > 0 ||
    (!trimmed && recent.length > 0);

  return (
    <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <div className="searchbar" style={{ width: '100%' }}>
        <Search size={17} className="searchbar-icon" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setValue(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-autocomplete="list"
          aria-expanded={isOpen}
          role="combobox"
          autoComplete="off"
          className="searchbar-input"
          style={{ outline: 'none', boxShadow: 'none' }}
        />
        {isLoading && isOpen ? (
          <span
            style={{
              position: 'absolute',
              right: 14,
              display: 'inline-flex',
              alignItems: 'center',
              color: 'var(--accent)',
              pointerEvents: 'none',
            }}
          >
            <Loader2 size={15} className="animate-spin" />
          </span>
        ) : value ? (
          <button
            type="button"
            onClick={() => {
              setValue('');
              inputRef.current?.focus();
              if (liveUpdatePage && onQuerySubmit) onQuerySubmit('');
            }}
            aria-label="Clear search"
            className="searchbar-clear"
          >
            <X size={13} />
          </button>
        ) : null}
      </div>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Search suggestions"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            right: 0,
            background: 'var(--bg-base)',
            border: '1px solid var(--border-strong)',
            borderRadius: 16,
            boxShadow: 'var(--shadow-lg)',
            overflowY: 'auto',
            overflowX: 'hidden',
            maxHeight: 460,
            zIndex: 90,
            paddingBottom: 6,
          }}
        >
          {/* Quick full-search row when typing */}
          {trimmed && (
            <button
              type="button"
              role="option"
              aria-selected={activeIndex === 0}
              onClick={() => navigateSearch(trimmed)}
              onMouseEnter={() => setHoveredKey('__search')}
              onMouseLeave={() => setHoveredKey(null)}
              style={{
                ...ROW_BASE_STYLE,
                background: rowBg('__search', 0),
                borderBottom: '1px solid var(--border)',
              }}
            >
              <span
                style={{
                  ...ICON_CIRCLE_STYLE,
                  background: 'var(--accent-muted)',
                  border: 'none',
                  color: 'var(--accent)',
                }}
              >
                <Search size={15} />
              </span>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                Search for &ldquo;{trimmed}&rdquo;
              </span>
              <ArrowUpRight size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            </button>
          )}

          {/* Recent searches when input is empty */}
          {!trimmed && recent.length > 0 && (
            <div style={{ paddingTop: 2 }}>
              <div style={SECTION_HEADING_STYLE}>
                <span>Recent</span>
                <button
                  type="button"
                  onClick={clearAllRecent}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--accent)',
                    fontSize: 12,
                    fontWeight: 600,
                    textTransform: 'none',
                    letterSpacing: 0,
                    cursor: 'pointer',
                    padding: '2px 6px',
                    borderRadius: 6,
                  }}
                >
                  Clear all
                </button>
              </div>
              {recent.map((term) => {
                const key = `recent-${term}`;
                const idx = getIndexOf((it) => it.kind === 'recent' && it.term === term);
                return (
                  <div
                    key={key}
                    role="option"
                    aria-selected={activeIndex === idx}
                    onClick={() => navigateSearch(term)}
                    onMouseEnter={() => setHoveredKey(key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    style={{
                      ...ROW_BASE_STYLE,
                      background: rowBg(key, idx),
                    }}
                  >
                    <span style={ICON_CIRCLE_STYLE}>
                      <Clock size={14} />
                    </span>
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        fontSize: 14,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {term}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => removeRecentTerm(term, e)}
                      aria-label={`Remove ${term}`}
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--text-muted)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        flexShrink: 0,
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Ranked People Suggestions */}
          {suggestions.users.length > 0 && (
            <div
              style={{
                borderTop: !trimmed && recent.length > 0 ? '1px solid var(--border)' : 'none',
                paddingTop: 2,
              }}
            >
              <div style={SECTION_HEADING_STYLE}>
                <span>{trimmed ? 'People' : 'Suggested people'}</span>
              </div>
              {suggestions.users.map((u) => {
                const key = `user-${u.id}`;
                const idx = getIndexOf((it) => it.kind === 'user' && it.user.id === u.id);
                const fullName = u.first_last_name || 'User';
                const handle = `@${fullName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`;
                const relLabel = u.is_following
                  ? 'Following'
                  : u.follows_you
                    ? 'Follows you'
                    : (u.mutual_count || 0) > 0
                      ? `${u.mutual_count} mutual`
                      : null;

                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === idx}
                    onClick={() => executeItem({ kind: 'user', user: u })}
                    onMouseEnter={() => setHoveredKey(key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    style={{
                      ...ROW_BASE_STYLE,
                      background: rowBg(key, idx),
                    }}
                  >
                    <Avatar size="sm" name={fullName} src={u.avatar_url || undefined} />
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <span
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          minWidth: 0,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 14,
                            fontWeight: 700,
                            color: 'var(--text-primary)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {highlightText(fullName, trimmed)}
                        </span>
                      </span>
                      <span
                        style={{
                          fontSize: 12.5,
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {highlightText(handle, trimmed)}
                      </span>
                    </span>
                    {relLabel && <span style={REL_PILL_STYLE}>{relLabel}</span>}
                  </button>
                );
              })}
            </div>
          )}

          {/* Ranked Communities */}
          {suggestions.groups.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 2 }}>
              <div style={SECTION_HEADING_STYLE}>
                <span>Communities</span>
              </div>
              {suggestions.groups.map((g) => {
                const key = `group-${g.id}`;
                const idx = getIndexOf((it) => it.kind === 'group' && it.group.id === g.id);
                const count = g._count?.group_members ?? g.members_count ?? 0;
                return (
                  <button
                    key={key}
                    type="button"
                    role="option"
                    aria-selected={activeIndex === idx}
                    onClick={() => executeItem({ kind: 'group', group: g })}
                    onMouseEnter={() => setHoveredKey(key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    style={{
                      ...ROW_BASE_STYLE,
                      background: rowBg(key, idx),
                    }}
                  >
                    <span style={ICON_CIRCLE_STYLE}>
                      <Users size={15} />
                    </span>
                    <span
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {highlightText(g.title, trimmed)}
                      </span>
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {count} {count === 1 ? 'member' : 'members'}
                      </span>
                    </span>
                    {g.is_member && <span style={REL_PILL_STYLE}>Joined</span>}
                  </button>
                );
              })}
            </div>
          )}

          {/* Ranked / Trending Hashtags */}
          {suggestions.hashtags.length > 0 && (
            <div
              style={{
                borderTop:
                  suggestions.users.length > 0 || suggestions.groups.length > 0
                    ? '1px solid var(--border)'
                    : 'none',
                paddingTop: 2,
              }}
            >
              <div style={SECTION_HEADING_STYLE}>
                <span>{trimmed ? 'Topics' : 'Trending topics'}</span>
              </div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 6,
                  padding: '6px 14px 8px',
                }}
              >
                {suggestions.hashtags.map((tag) => {
                  const key = `tag-${tag.id}`;
                  const idx = getIndexOf((it) => it.kind === 'hashtag' && it.tag.id === tag.id);
                  const active = activeIndex === idx || hoveredKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="option"
                      aria-selected={activeIndex === idx}
                      onClick={() => executeItem({ kind: 'hashtag', tag })}
                      onMouseEnter={() => setHoveredKey(key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '5px 11px',
                        borderRadius: 9999,
                        border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                        background: active ? 'var(--accent-muted)' : 'var(--bg-surface)',
                        color: active ? 'var(--accent)' : 'var(--text-primary)',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                        transition: 'all 140ms ease',
                      }}
                    >
                      <Hash size={13} />
                      <span>{highlightText(tag.name, trimmed)}</span>
                      {(tag.usage_count || 0) > 0 && (
                        <span
                          style={{
                            fontSize: 11,
                            color: 'var(--text-secondary)',
                            marginLeft: 2,
                          }}
                        >
                          {tag.usage_count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Loading Skeleton Rows */}
          {isLoading && !hasAnySuggestions && (
            <div style={{ padding: '6px 0' }} aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 14px',
                  }}
                >
                  <div className="skeleton" style={{ width: 34, height: 34, borderRadius: '50%', flexShrink: 0 }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div className="skeleton" style={{ height: 13, width: `${55 + i * 12}%`, borderRadius: 6 }} />
                    <div className="skeleton" style={{ height: 11, width: '40%', borderRadius: 6 }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* No matches */}
          {!isLoading && trimmed && !hasAnySuggestions && (
            <div
              style={{
                padding: '18px 16px',
                textAlign: 'center',
                fontSize: 13,
                color: 'var(--text-secondary)',
              }}
            >
              No quick matches — press Enter to search all posts.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
