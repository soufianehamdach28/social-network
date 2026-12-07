'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Link2 } from 'lucide-react';

interface GifItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  tags: string;
  category: string;
}

const GIF_CATEGORIES = [
  { id: 'all', label: 'Trending' },
  { id: 'celebrate', label: 'Celebrate' },
  { id: 'funny', label: 'Funny' },
  { id: 'reactions', label: 'Reactions' },
  { id: 'coding', label: 'Coding' },
  { id: 'love', label: 'Love' },
  { id: 'coffee', label: 'Coffee' },
] as const;

const CURATED_GIFS: GifItem[] = [
  {
    id: 'celebrate-1',
    title: 'Party Celebration',
    url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/200w.gif',
    tags: 'celebrate party dance happy excited hooray',
    category: 'celebrate',
  },
  {
    id: 'celebrate-2',
    title: 'Standing Ovation Applause',
    url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1Ts4/200w.gif',
    tags: 'applause clap bravo congrats celebrate',
    category: 'celebrate',
  },
  {
    id: 'celebrate-3',
    title: 'Fireworks Launch',
    url: 'https://media.giphy.com/media/26tOZ42Mg6pbTUPHW/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/26tOZ42Mg6pbTUPHW/200w.gif',
    tags: 'fireworks launch celebrate new year boom',
    category: 'celebrate',
  },
  {
    id: 'reactions-1',
    title: 'Mind Blown',
    url: 'https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/200w.gif',
    tags: 'mind blown wow amazed shocked reaction',
    category: 'reactions',
  },
  {
    id: 'reactions-2',
    title: 'Thumbs Up Approved',
    url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/111ebonMs90YLu/200w.gif',
    tags: 'thumbs up yes approve nice good job kid',
    category: 'reactions',
  },
  {
    id: 'reactions-3',
    title: 'Yes! Victory',
    url: 'https://media.giphy.com/media/3ohzdIuqJoo8QdKlnW/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/3ohzdIuqJoo8QdKlnW/200w.gif',
    tags: 'yes awesome hell yeah excited reaction',
    category: 'reactions',
  },
  {
    id: 'reactions-4',
    title: 'Thinking Deeply',
    url: 'https://media.giphy.com/media/a5viI92PAF89q/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/a5viI92PAF89q/200w.gif',
    tags: 'thinking hmm curious idea batman',
    category: 'reactions',
  },
  {
    id: 'funny-1',
    title: 'Popcorn Watching',
    url: 'https://media.giphy.com/media/uWzS6ZLs0AaVOJlgRd/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/uWzS6ZLs0AaVOJlgRd/200w.gif',
    tags: 'popcorn drama watching funny eating',
    category: 'funny',
  },
  {
    id: 'funny-2',
    title: 'Laughing Hard',
    url: 'https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/10JhviFuU2gWD6/200w.gif',
    tags: 'laugh haha lol funny hilarious',
    category: 'funny',
  },
  {
    id: 'coding-1',
    title: 'Fast Coding Mode',
    url: 'https://media.giphy.com/media/13HgwGsXF0aiGY/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/13HgwGsXF0aiGY/200w.gif',
    tags: 'coding programming hacker typing fast dev',
    category: 'coding',
  },
  {
    id: 'coding-2',
    title: 'Cat Coding on Laptop',
    url: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/200w.gif',
    tags: 'cat typing laptop coding work funny',
    category: 'coding',
  },
  {
    id: 'coding-3',
    title: 'Ship It Rocket',
    url: 'https://media.giphy.com/media/mi6DsSSNKDbUY/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/mi6DsSSNKDbUY/200w.gif',
    tags: 'rocket launch deploy ship coding startup',
    category: 'coding',
  },
  {
    id: 'love-1',
    title: 'Sending Hearts',
    url: 'https://media.giphy.com/media/26BRv0ThflsHCqDrG/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/26BRv0ThflsHCqDrG/200w.gif',
    tags: 'love heart cute warm thanks',
    category: 'love',
  },
  {
    id: 'love-2',
    title: 'Thank You!',
    url: 'https://media.giphy.com/media/osjgQPWRx3cac/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/osjgQPWRx3cac/200w.gif',
    tags: 'thank you thanks love appreciate',
    category: 'love',
  },
  {
    id: 'coffee-1',
    title: 'Morning Coffee Pour',
    url: 'https://media.giphy.com/media/3oriO04qxVReM5rJEA/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/3oriO04qxVReM5rJEA/200w.gif',
    tags: 'coffee morning cafe espresso vibe',
    category: 'coffee',
  },
  {
    id: 'coffee-2',
    title: 'Coffee Time',
    url: 'https://media.giphy.com/media/DrJm6F9poo4aA/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/DrJm6F9poo4aA/200w.gif',
    tags: 'coffee break sip relax morning',
    category: 'coffee',
  },
  {
    id: 'reactions-5',
    title: 'Mic Drop',
    url: 'https://media.giphy.com/media/15BuyagtKucHm/giphy.gif',
    previewUrl: 'https://media.giphy.com/media/15BuyagtKucHm/200w.gif',
    tags: 'mic drop boom done boss reaction',
    category: 'reactions',
  },
];

interface GifPickerModalProps {
  onSelect: (gifUrl: string, title?: string) => void;
  onClose: () => void;
  /**
   * 'modal' renders a centered dialog (used in CreatePost);
   * 'popover' renders an Instagram-style upward floating card above the chat composer.
   */
  mode?: 'modal' | 'popover';
}

export function GifPickerModal({ onSelect, onClose, mode = 'modal' }: GifPickerModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [remoteGifs, setRemoteGifs] = useState<GifItem[] | null>(null);
  const [isLoadingRemote, setIsLoadingRemote] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [failedIds, setFailedIds] = useState<Set<string>>(() => new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const giphyKey = process.env.NEXT_PUBLIC_GIPHY_API_KEY;

  useEffect(() => {
    inputRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (
        mode === 'popover' &&
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey, true);
    if (mode === 'popover') {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('keydown', handleKey, true);
      if (mode === 'popover') {
        document.removeEventListener('mousedown', handleClickOutside);
      }
    };
  }, [onClose, mode]);

  // Optional live Giphy API search when NEXT_PUBLIC_GIPHY_API_KEY is configured
  useEffect(() => {
    if (!giphyKey) return;
    const trimmed = query.trim();
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsLoadingRemote(true);
      try {
        const endpoint = trimmed
          ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(trimmed)}&limit=18&rating=pg`
          : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(giphyKey)}&limit=18&rating=pg`;
        const res = await fetch(endpoint, { signal: controller.signal });
        if (!res.ok) throw new Error('Giphy request failed');
        const json = await res.json();
        const mapped: GifItem[] = (json.data || []).map((g: any) => ({
          id: g.id,
          title: g.title || 'GIF',
          url: g.images?.downsized_medium?.url || g.images?.original?.url,
          previewUrl: g.images?.fixed_width_small?.url || g.images?.fixed_width?.url,
          tags: g.title || '',
          category: 'all',
        })).filter((g: GifItem) => Boolean(g.url));
        setRemoteGifs(mapped);
      } catch {
        setRemoteGifs(null);
      } finally {
        setIsLoadingRemote(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, giphyKey]);

  const displayedGifs = useMemo(() => {
    const source = remoteGifs && remoteGifs.length > 0 ? remoteGifs : CURATED_GIFS;
    const q = query.trim().toLowerCase();
    return source.filter((gif) => {
      if (failedIds.has(gif.id)) return false;
      if (remoteGifs && remoteGifs.length > 0) return true;
      const matchCat = category === 'all' || gif.category === category;
      if (!q) return matchCat;
      return (
        gif.title.toLowerCase().includes(q) ||
        gif.tags.toLowerCase().includes(q) ||
        gif.category.toLowerCase().includes(q)
      );
    });
  }, [query, category, remoteGifs, failedIds]);

  const handleCustomSubmit = () => {
    const trimmed = customUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    onSelect(trimmed, 'Custom GIF');
  };

  const isPopover = mode === 'popover';

  const content = (
    <>
      {/* Header */}
      <div className="composer-gif-header" style={isPopover ? { padding: '9px 10px' } : undefined}>
        <div
          className="composer-gif-search"
          style={isPopover ? { height: 34, padding: '0 10px' } : undefined}
        >
          <Search size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            placeholder={isPopover ? 'Search GIFs...' : 'Search GIFs (happy, coding, coffee, applause...)'}
            aria-label="Search GIFs"
            style={isPopover ? { fontSize: 13 } : undefined}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="modal-close"
              style={{ width: 22, height: 22 }}
              aria-label="Clear GIF search"
            >
              <X size={13} />
            </button>
          )}
        </div>
        {!isPopover && (
          <button
            type="button"
            onClick={onClose}
            className="modal-close"
            aria-label="Close GIF picker"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Category pills */}
      {!query.trim() && !remoteGifs && (
        <div className="composer-gif-cats" style={isPopover ? { padding: '7px 10px' } : undefined}>
          {GIF_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`composer-gif-cat ${category === cat.id ? 'active' : ''}`}
              style={isPopover ? { padding: '4px 10px', fontSize: 12 } : undefined}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* GIF Grid */}
      <div
        className="composer-gif-grid"
        style={
          isPopover
            ? { gridTemplateColumns: 'repeat(2, 1fr)', gap: 6, padding: '8px 10px', minHeight: 160 }
            : undefined
        }
      >
        {isLoadingRemote ? (
          <div className="composer-empty-state" style={{ gridColumn: '1 / -1' }}>
            Searching GIFs...
          </div>
        ) : displayedGifs.length === 0 ? (
          <div className="composer-empty-state" style={{ gridColumn: '1 / -1' }}>
            No matching GIFs — try another keyword or paste a GIF URL below.
          </div>
        ) : (
          displayedGifs.map((gif) => (
            <button
              key={gif.id}
              type="button"
              onClick={() => onSelect(gif.url, gif.title)}
              className="composer-gif-tile"
              title={gif.title}
            >
              <img
                src={gif.previewUrl}
                alt={gif.title}
                loading="lazy"
                onError={() =>
                  setFailedIds((prev) => {
                    const next = new Set(prev);
                    next.add(gif.id);
                    return next;
                  })
                }
              />
              <span className="composer-gif-badge">GIF</span>
            </button>
          ))
        )}
      </div>

      {/* Custom GIF URL fallback bar (div instead of form so popover mode never nests inside chat <form>) */}
      <div
        className="composer-gif-url-bar"
        style={isPopover ? { padding: '7px 10px' } : undefined}
      >
        <Link2 size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        <input
          type="url"
          value={customUrl}
          onChange={(e) => setCustomUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              handleCustomSubmit();
            }
          }}
          placeholder="Paste GIF URL (https://...)"
          aria-label="Paste GIF URL"
          style={isPopover ? { fontSize: 12.5, height: 28 } : undefined}
        />
        <button
          type="button"
          onClick={handleCustomSubmit}
          disabled={!/^https?:\/\//i.test(customUrl.trim())}
          className={`btn btn-cta btn-sm ${!/^https?:\/\//i.test(customUrl.trim()) ? 'btn-disabled' : ''}`}
          style={isPopover ? { height: 28, padding: '0 10px', fontSize: 12 } : undefined}
        >
          Send
        </button>
      </div>
    </>
  );

  if (isPopover) {
    return (
      <div
        ref={popoverRef}
        role="dialog"
        aria-label="Choose a GIF"
        style={{
          position: 'absolute',
          bottom: 'calc(100% + 18px)',
          right: -6,
          width: 336,
          maxWidth: 'calc(100vw - 32px)',
          height: 368,
          maxHeight: '60vh',
          background: 'var(--bg-base)',
          border: '1px solid var(--border-strong)',
          borderRadius: 16,
          boxShadow: 'var(--shadow-lg)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          zIndex: 85,
          animation: 'fadeSlideIn 140ms ease-out',
        }}
      >
        {content}
      </div>
    );
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div className="backdrop" onClick={onClose} aria-hidden="true" style={{ zIndex: 110 }} />
      <div
        className="modal-wrapper"
        style={{ zIndex: 111 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Choose a GIF"
      >
        <div className="modal-panel composer-gif-modal animate-scale-in">{content}</div>
      </div>
    </>,
    document.body,
  );
}
