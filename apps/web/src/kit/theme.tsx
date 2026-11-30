// The site's nod to the console: the same twelve themes and two modes, applied to the whole page (owner, 29 Nov).
// Names and the apply functions are the console's own (@crsp/ui themes.ts); nothing is redefined here.
import { useCallback, useSyncExternalStore } from 'react';
import { THEME_CHOICES, applyThemeChoice, savedThemeChoice } from '@crsp/ui';
import { content } from '../content.ts';

export type Mode = 'dark' | 'light';
const MODE_STORE = 'crsp.site.mode';
/** The site's default look: Terminal Dracula, dark (owner, 29 Nov). A visitor's own choice wins after that. */
export const DEFAULT_CHOICE = 'terminal-dracula';

function readMode(): Mode {
  try {
    const v = window.localStorage.getItem(MODE_STORE);
    if (v === 'dark' || v === 'light') return v;
  } catch {
    // Storage may be blocked.
  }
  return 'dark';
}

function applyMode(mode: Mode): void {
  document.documentElement.setAttribute('data-theme', mode);
  try {
    window.localStorage.setItem(MODE_STORE, mode);
  } catch {
    // The choice still applies for this visit.
  }
}

export interface ThemeState {
  /** One of THEME_CHOICES ids: `phosphor` … `nord`, `terminal-green` … `terminal-mocha`. */
  theme: string;
  mode: Mode;
  themes: readonly { id: string; name: string }[];
  setTheme: (id: string) => void;
  setMode: (mode: Mode) => void;
  nextTheme: () => void;
  toggleMode: () => void;
}

interface Chosen {
  theme: string;
  mode: Mode;
}

const listeners = new Set<() => void>();
/** What the server writes into the page. The first paint is set by `public/theme-init.js`; this only mirrors it. */
const SERVER: Chosen = { theme: DEFAULT_CHOICE, mode: 'dark' };
let current: Chosen | undefined;

function read(): Chosen {
  if (!current) current = { theme: savedThemeChoice(), mode: readMode() };
  return current;
}

function set(next: Partial<Chosen>): void {
  current = { ...read(), ...next };
  if (next.theme) applyThemeChoice(next.theme);
  if (next.mode) applyMode(next.mode);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The theme of the page. Every switcher on a page shares it. */
export function useTheme(): ThemeState {
  const now = useSyncExternalStore(subscribe, read, () => SERVER);
  const setTheme = useCallback((id: string) => set({ theme: id }), []);
  const setMode = useCallback((mode: Mode) => set({ mode }), []);
  const nextTheme = useCallback(() => {
    const i = THEME_CHOICES.findIndex((t) => t.id === read().theme);
    set({ theme: THEME_CHOICES[(i + 1) % THEME_CHOICES.length]!.id });
  }, []);
  const toggleMode = useCallback(
    () => set({ mode: read().mode === 'dark' ? 'light' : 'dark' }),
    [],
  );
  return {
    theme: now.theme,
    mode: now.mode,
    themes: THEME_CHOICES,
    setTheme,
    setMode,
    nextTheme,
    toggleMode,
  };
}

/**
 * The header switcher, unstyled beyond `kit.css`: a labelled select for the theme and a button for the mode.
 * `variant="select"` is the plain form. A concept that wants its own look (swatches, a cycle key, a status-bar
 * segment) calls `useTheme()` and draws it, keeping a real control with a label.
 */
export function ThemeSwitcher({ className }: { className?: string }) {
  const t = useTheme();
  const other = content.themes.modes.find((m) => m.id !== t.mode)!;
  return (
    <div className={`kit-theme kit-js ${className ?? ''}`}>
      <label className="kit-theme__label">
        <span className="kit-theme__text">{content.themes.switcherLabel}</span>
        <select
          className="kit-theme__select"
          value={t.theme}
          onChange={(e) => t.setTheme(e.target.value)}
        >
          {t.themes.map((th) => (
            <option key={th.id} value={th.id}>
              {th.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="kit-theme__mode"
        onClick={t.toggleMode}
        aria-label={`${content.themes.modeLabel}: ${other.label}`}
      >
        {other.label}
      </button>
    </div>
  );
}
