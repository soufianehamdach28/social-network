import { create } from 'zustand';

export type ThemeMode = 'dark' | 'light';
export type ThemePreference = 'system' | ThemeMode;

interface ThemeState {
  preference: ThemePreference;
  theme: ThemeMode;
  setPreference: (preference: ThemePreference) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  initTheme: () => void;
}

const STORAGE_KEY = 'sayplaza_theme_preference';
const LEGACY_STORAGE_KEY = 'sayplaza_theme';

let systemListenerAttached = false;

function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function resolveTheme(preference: ThemePreference): ThemeMode {
  return preference === 'system' ? getSystemTheme() : preference;
}

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  }
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: 'system',
  theme: 'dark',

  setPreference: (preference) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
        if (preference === 'system') {
          localStorage.removeItem(STORAGE_KEY);
        } else {
          localStorage.setItem(STORAGE_KEY, preference);
        }
      } catch {
        // ignore storage errors
      }
    }
    const resolved = resolveTheme(preference);
    applyThemeToDom(resolved);
    set({ preference, theme: resolved });
  },

  setTheme: (theme) => {
    get().setPreference(theme);
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === 'dark' ? 'light' : 'dark';
    get().setPreference(next);
  },

  initTheme: () => {
    if (typeof window === 'undefined') return;

    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore
    }

    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      saved = null;
    }

    const preference: ThemePreference =
      saved === 'dark' || saved === 'light' ? saved : 'system';
    const resolved = resolveTheme(preference);

    applyThemeToDom(resolved);
    set({ preference, theme: resolved });

    // Live-sync whenever OS / browser color scheme changes while on System mode
    if (!systemListenerAttached && window.matchMedia) {
      systemListenerAttached = true;
      const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
      const handleSystemChange = (event: MediaQueryListEvent) => {
        if (get().preference !== 'system') return;
        const next: ThemeMode = event.matches ? 'light' : 'dark';
        applyThemeToDom(next);
        set({ theme: next });
      };

      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleSystemChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(handleSystemChange);
      }
    }
  },
}));
