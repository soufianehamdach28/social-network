'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { Search } from 'lucide-react';

interface EmojiEntry {
  char: string;
  keywords: string;
  category: string;
}

const CATEGORIES = [
  { id: 'smileys', label: 'Smileys', icon: '😀' },
  { id: 'gestures', label: 'Gestures', icon: '👋' },
  { id: 'hearts', label: 'Hearts', icon: '❤️' },
  { id: 'party', label: 'Fun', icon: '🎉' },
  { id: 'food', label: 'Food', icon: '☕' },
  { id: 'objects', label: 'Tech', icon: '🚀' },
] as const;

const EMOJIS: EmojiEntry[] = [
  // Smileys
  { char: '😀', keywords: 'grinning happy smile face', category: 'smileys' },
  { char: '😃', keywords: 'smile happy joy', category: 'smileys' },
  { char: '😄', keywords: 'smile laugh happy', category: 'smileys' },
  { char: '😁', keywords: 'grin beam happy', category: 'smileys' },
  { char: '😆', keywords: 'laugh haha lol', category: 'smileys' },
  { char: '😅', keywords: 'sweat smile nervous laugh', category: 'smileys' },
  { char: '🤣', keywords: 'rofl lol laugh crying funny', category: 'smileys' },
  { char: '😂', keywords: 'joy tears laugh funny lol', category: 'smileys' },
  { char: '🙂', keywords: 'slightly smiling ok', category: 'smileys' },
  { char: '😉', keywords: 'wink flirt playful', category: 'smileys' },
  { char: '😊', keywords: 'blush happy warm smile', category: 'smileys' },
  { char: '😍', keywords: 'heart eyes love crush', category: 'smileys' },
  { char: '🥰', keywords: 'smiling hearts love adore', category: 'smileys' },
  { char: '😘', keywords: 'kiss love', category: 'smileys' },
  { char: '😎', keywords: 'cool sunglasses vibe', category: 'smileys' },
  { char: '🤩', keywords: 'star struck excited wow amazing', category: 'smileys' },
  { char: '🥳', keywords: 'party celebrate birthday', category: 'smileys' },
  { char: '😏', keywords: 'smirk sly', category: 'smileys' },
  { char: '🤔', keywords: 'thinking hmm wonder idea', category: 'smileys' },
  { char: '🤨', keywords: 'raised eyebrow skeptical', category: 'smileys' },
  { char: '😐', keywords: 'neutral meh', category: 'smileys' },
  { char: '🙄', keywords: 'eye roll whatever', category: 'smileys' },
  { char: '😮', keywords: 'wow surprised open mouth', category: 'smileys' },
  { char: '🤯', keywords: 'mind blown shocked amazed', category: 'smileys' },
  { char: '😳', keywords: 'flushed embarrassed shy', category: 'smileys' },
  { char: '🥺', keywords: 'pleading cute puppy eyes', category: 'smileys' },
  { char: '😢', keywords: 'cry sad tear', category: 'smileys' },
  { char: '😭', keywords: 'sob crying sad loud', category: 'smileys' },
  { char: '😤', keywords: 'triumph proud frustrated', category: 'smileys' },
  { char: '😠', keywords: 'angry mad', category: 'smileys' },
  { char: '😴', keywords: 'sleep tired zzz', category: 'smileys' },
  { char: '🤗', keywords: 'hug warm welcome', category: 'smileys' },
  { char: '🤭', keywords: 'giggle oops shy', category: 'smileys' },
  { char: '🫡', keywords: 'salute respect yes sir', category: 'smileys' },
  { char: '🫠', keywords: 'melting hot awkward', category: 'smileys' },
  { char: '🤓', keywords: 'nerd glasses geek dev', category: 'smileys' },

  // Gestures
  { char: '👋', keywords: 'wave hello hi bye', category: 'gestures' },
  { char: '🙌', keywords: 'raised hands hooray praise', category: 'gestures' },
  { char: '👏', keywords: 'clap applause bravo congrats', category: 'gestures' },
  { char: '👍', keywords: 'thumbs up yes good approve like', category: 'gestures' },
  { char: '👎', keywords: 'thumbs down no dislike', category: 'gestures' },
  { char: '👌', keywords: 'ok perfect nice', category: 'gestures' },
  { char: '✌️', keywords: 'peace victory v', category: 'gestures' },
  { char: '🤞', keywords: 'crossed fingers luck hope', category: 'gestures' },
  { char: '🤝', keywords: 'handshake deal agree', category: 'gestures' },
  { char: '🙏', keywords: 'pray please thanks grateful', category: 'gestures' },
  { char: '💪', keywords: 'muscle strong gym power', category: 'gestures' },
  { char: '🫶', keywords: 'heart hands love', category: 'gestures' },
  { char: '👀', keywords: 'eyes look watching curious', category: 'gestures' },
  { char: '🧠', keywords: 'brain smart mind think', category: 'gestures' },
  { char: '👆', keywords: 'point up this', category: 'gestures' },
  { char: '👇', keywords: 'point down below', category: 'gestures' },
  { char: '👉', keywords: 'point right link', category: 'gestures' },
  { char: '✊', keywords: 'fist power solidarity', category: 'gestures' },

  // Hearts & Vibes
  { char: '❤️', keywords: 'red heart love like', category: 'hearts' },
  { char: '🩷', keywords: 'pink heart love', category: 'hearts' },
  { char: '🧡', keywords: 'orange heart love', category: 'hearts' },
  { char: '💛', keywords: 'yellow heart love', category: 'hearts' },
  { char: '💚', keywords: 'green heart love', category: 'hearts' },
  { char: '💙', keywords: 'blue heart love', category: 'hearts' },
  { char: '💜', keywords: 'purple heart love', category: 'hearts' },
  { char: '🖤', keywords: 'black heart dark', category: 'hearts' },
  { char: '🤍', keywords: 'white heart pure', category: 'hearts' },
  { char: '💔', keywords: 'broken heart sad', category: 'hearts' },
  { char: '❤️‍🔥', keywords: 'heart on fire passion', category: 'hearts' },
  { char: '💕', keywords: 'two hearts love', category: 'hearts' },
  { char: '💖', keywords: 'sparkling heart love', category: 'hearts' },
  { char: '🔥', keywords: 'fire hot lit trending awesome', category: 'hearts' },
  { char: '✨', keywords: 'sparkles magic shine new', category: 'hearts' },
  { char: '⭐', keywords: 'star favorite', category: 'hearts' },
  { char: '🌟', keywords: 'glowing star shine', category: 'hearts' },
  { char: '💯', keywords: '100 hundred perfect facts', category: 'hearts' },

  // Fun & Celebration
  { char: '🎉', keywords: 'party popper celebrate launch', category: 'party' },
  { char: '🎊', keywords: 'confetti celebrate', category: 'party' },
  { char: '🏆', keywords: 'trophy win award champion', category: 'party' },
  { char: '🥇', keywords: 'gold medal first winner', category: 'party' },
  { char: '🎯', keywords: 'target bullseye goal focus', category: 'party' },
  { char: '🎮', keywords: 'gaming video game controller', category: 'party' },
  { char: '🎵', keywords: 'music note song', category: 'party' },
  { char: '🎶', keywords: 'music notes vibes', category: 'party' },
  { char: '🎬', keywords: 'movie film cinema', category: 'party' },
  { char: '🎨', keywords: 'art paint design creative', category: 'party' },
  { char: '📸', keywords: 'camera photo flash picture', category: 'party' },
  { char: '⚽', keywords: 'soccer football sport', category: 'party' },
  { char: '🏀', keywords: 'basketball sport', category: 'party' },
  { char: '✈️', keywords: 'airplane travel flight trip', category: 'party' },
  { char: '🌍', keywords: 'earth world globe', category: 'party' },
  { char: '🌈', keywords: 'rainbow pride color', category: 'party' },
  { char: '☀️', keywords: 'sun sunny morning bright', category: 'party' },
  { char: '🌙', keywords: 'moon night dark', category: 'party' },

  // Food & Coffee
  { char: '☕', keywords: 'coffee espresso morning cafe', category: 'food' },
  { char: '🍵', keywords: 'tea matcha green', category: 'food' },
  { char: '🍕', keywords: 'pizza food', category: 'food' },
  { char: '🍔', keywords: 'burger food', category: 'food' },
  { char: '🌮', keywords: 'taco food', category: 'food' },
  { char: '🍣', keywords: 'sushi food', category: 'food' },
  { char: '🍜', keywords: 'ramen noodles soup', category: 'food' },
  { char: '🍩', keywords: 'donut sweet', category: 'food' },
  { char: '🍰', keywords: 'cake birthday dessert', category: 'food' },
  { char: '🍫', keywords: 'chocolate sweet', category: 'food' },
  { char: '🍓', keywords: 'strawberry fruit', category: 'food' },
  { char: '🥑', keywords: 'avocado food', category: 'food' },
  { char: '🥂', keywords: 'cheers toast celebrate', category: 'food' },
  { char: '🥤', keywords: 'drink soda', category: 'food' },

  // Tech & Objects
  { char: '🚀', keywords: 'rocket launch ship startup fast', category: 'objects' },
  { char: '💻', keywords: 'laptop computer code dev work', category: 'objects' },
  { char: '📱', keywords: 'phone mobile app', category: 'objects' },
  { char: '⚡', keywords: 'lightning bolt fast energy zap', category: 'objects' },
  { char: '💡', keywords: 'light bulb idea tip', category: 'objects' },
  { char: '🔧', keywords: 'wrench tool fix build', category: 'objects' },
  { char: '🛠️', keywords: 'tools build engineering', category: 'objects' },
  { char: '📦', keywords: 'package ship box release', category: 'objects' },
  { char: '📈', keywords: 'chart growth stonks up', category: 'objects' },
  { char: '🔒', keywords: 'lock security private', category: 'objects' },
  { char: '🔑', keywords: 'key access secret', category: 'objects' },
  { char: '✅', keywords: 'check done yes complete', category: 'objects' },
  { char: '❌', keywords: 'cross no wrong cancel', category: 'objects' },
  { char: '⚠️', keywords: 'warning alert caution', category: 'objects' },
  { char: '💬', keywords: 'speech bubble chat comment talk', category: 'objects' },
  { char: '📌', keywords: 'pin bookmark save', category: 'objects' },
  { char: '🔗', keywords: 'link url chain', category: 'objects' },
  { char: '📚', keywords: 'books learn read study', category: 'objects' },
];

interface EmojiPickerPopoverProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  placement?: 'down' | 'up';
  align?: 'left' | 'right';
}

export function EmojiPickerPopover({
  onSelect,
  onClose,
  placement = 'down',
  align = 'left',
}: EmojiPickerPopoverProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('smileys');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKey, true);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey, true);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return EMOJIS.filter((e) => e.keywords.includes(q) || e.char === q);
    }
    return EMOJIS.filter((e) => e.category === activeCategory);
  }, [query, activeCategory]);

  const positionStyle: React.CSSProperties =
    placement === 'up'
      ? {
          top: 'auto',
          bottom: 'calc(100% + 18px)',
          left: align === 'left' ? -6 : 'auto',
          right: align === 'right' ? -6 : 'auto',
          background: 'var(--bg-base)',
          boxShadow: 'var(--shadow-lg)',
          zIndex: 85,
        }
      : {
          background: 'var(--bg-base)',
          boxShadow: 'var(--shadow-lg)',
        };

  return (
    <div
      ref={containerRef}
      className="composer-popover"
      style={positionStyle}
      role="dialog"
      aria-label="Emoji picker"
    >
      {/* Search bar */}
      <div className="composer-popover-search">
        <Search size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search emojis..."
          aria-label="Search emojis"
        />
      </div>

      {/* Category tabs */}
      {!query.trim() && (
        <div className="composer-emoji-tabs" role="tablist">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={activeCategory === cat.id}
              title={cat.label}
              onClick={() => setActiveCategory(cat.id)}
              className={`composer-emoji-tab ${activeCategory === cat.id ? 'active' : ''}`}
            >
              <span>{cat.icon}</span>
            </button>
          ))}
        </div>
      )}

      {/* Emoji grid */}
      <div className="composer-emoji-grid">
        {filtered.length === 0 ? (
          <div className="composer-empty-state">No emojis found</div>
        ) : (
          filtered.map((item) => (
            <button
              key={`${item.category}-${item.char}`}
              type="button"
              onClick={() => onSelect(item.char)}
              className="composer-emoji-btn"
              title={item.keywords.split(' ')[0]}
            >
              {item.char}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
