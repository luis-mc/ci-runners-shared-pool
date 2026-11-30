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
  rememberThemeMode(theme);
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
      .then((p) => on && applyTheme(p.theme))
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [client]);
  return null;
}
