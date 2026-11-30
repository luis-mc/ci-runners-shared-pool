// Applies the saved theme once signed in (UX-60). It sits in the shell, not in Settings, so the first JavaScript
// does not carry the Settings screen (web-console R6.14).
import {
  TERMINAL_THEME_ID,
  applyGraphs,
  applyPalette,
  applyTextSize,
  applyThemeName,
  rememberThemeMode,
  savedGraphs,
  savedPalette,
  savedTextSize,
  savedThemeName,
} from '@crsp/ui';
import { useEffect } from 'react';
import { unwrap, useClient, type Schemas } from '../api/api';

export function applyTheme(theme: Schemas['Theme']): void {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  root.setAttribute('data-mode', theme);
  rememberThemeMode(theme);
}

/** The mode of a preferences reply. A reply from before CRSP468 carried the mode as `theme`; it is still read. */
export function modeOf(p: { mode?: string; theme?: string }): Schemas['Theme'] {
  for (const v of [p.mode, p.theme]) {
    if (v === 'system' || v === 'dark' || v === 'light') return v;
  }
  return 'dark';
}

/** Loads the user's theme once signed in and applies it (UX-60). */
export function ThemeApplier() {
  const client = useClient();
  useEffect(() => {
    applyThemeName(savedThemeName());
    // The palette belongs to the Terminal theme: a saved colour theme gets none (CRSP430).
    if (savedThemeName() === TERMINAL_THEME_ID) applyPalette(savedPalette());
    applyGraphs(savedGraphs());
    applyTextSize(savedTextSize());
    let on = true;
    unwrap(client.GET('/api/v1/me/preferences'))
      .then((p) => on && applyTheme(modeOf(p)))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [client]);
  return null;
}
