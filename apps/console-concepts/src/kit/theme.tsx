// The theme of the review: Terminal Dracula, in dark (default) or light. The theme and its tokens are the shared
// UI package's own (@crsp/ui themes.ts, tokens.css); nothing is redefined here. The choice survives a reload.
import { useEffect, useState } from 'react';
import { applyThemeChoice } from '@crsp/ui';
import { ui } from '../data.ts';
import type { Mode } from '../screens.ts';

export const THEME_CHOICE = 'terminal-dracula';
const MODE_STORE = 'crsp.console-concepts.mode';

const listeners = new Set<() => void>();
let current: Mode = 'dark';
let started = false;

function readMode(): Mode {
  try {
    const v = window.localStorage.getItem(MODE_STORE);
    if (v === 'dark' || v === 'light') return v;
  } catch {
    // Storage may be blocked: the default applies.
  }
  return 'dark';
}

function apply(mode: Mode): void {
  document.documentElement.setAttribute('data-theme', mode);
  try {
    window.localStorage.setItem(MODE_STORE, mode);
  } catch {
    // The choice still applies for this visit.
  }
}

function start(): void {
  if (started) return;
  started = true;
  current = readMode();
  applyThemeChoice(THEME_CHOICE);
  apply(current);
}

/** The mode of the page and a way to change it. Every switch on a page shares it. */
export function useMode(): {
  mode: Mode;
  setMode: (m: Mode) => void;
  toggle: () => void;
} {
  start();
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  const setMode = (m: Mode) => {
    current = m;
    apply(m);
    listeners.forEach((l) => l());
  };
  return {
    mode: current,
    setMode,
    toggle: () => setMode(current === 'dark' ? 'light' : 'dark'),
  };
}

/** The Dark / Light switch: one real button that names the mode it switches to. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { mode, toggle } = useMode();
  const next = mode === 'dark' ? ui.review.light : ui.review.dark;
  return (
    <button
      type="button"
      className={`kit-theme ${className ?? ''}`}
      onClick={toggle}
      aria-label={`${ui.review.themeSwitch}: ${next}`}
    >
      {next}
    </button>
  );
}
