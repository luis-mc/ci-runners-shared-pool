// LOOK240: the frame of the section: the Review bar (the four sections), then the Theme switcher (Layout, Colour
// scheme, the Theme's name), then main's console. The switcher writes root attributes only (`themeRoot.ts`).
import { useSyncExternalStore, type ReactNode } from 'react';
import { SelectField, Tabs } from '@snap/ui';
import {
  DEFAULT_SCHEME,
  THEME_LAYOUTS,
  THEME_SCHEMES,
  getTheme,
  isLayoutId,
  setTheme,
  subscribeTheme,
  themeName,
} from './themeRoot';

/** The console page of the address (`?page=`), the Overview when none. */
export function pageOfSearch(search: string): string {
  const p = new URLSearchParams(search).get('page');
  return p && p.startsWith('/') ? p : '/';
}

/** Keeps the console page in the address, so a link opens the same page in the same Theme. */
export function writePage(page: string): void {
  const u = new URL(window.location.href);
  if (page === '/') u.searchParams.delete('page');
  else u.searchParams.set('page', page);
  window.history.replaceState(window.history.state, '', u);
}

const SECTIONS = [
  { id: 'prototype', label: 'Prototype', to: '/' },
  { id: 'research', label: 'Research', to: '/research' },
  { id: 'examples', label: 'Examples', to: '/states' },
  { id: 'themes', label: 'Themes as CSS', to: '/themes-css/' },
];

export function ThemesPage({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, getTheme);
  return (
    <>
      <div className="tc-review" data-tc-review>
        <span className="tc-review__name">Review app</span>
        <Tabs
          label="Review app areas"
          tabs={SECTIONS.map(({ id, label }) => ({ id, label }))}
          current="themes"
          onChange={(id) => {
            const to = SECTIONS.find((s) => s.id === id)?.to;
            if (to && id !== 'themes') window.location.assign(to);
          }}
        />
      </div>
      <div className="tc-switch" data-tc-switch>
        <SelectField
          label="Layout"
          value={theme.layout}
          choices={THEME_LAYOUTS.map((l) => ({ value: l.id, label: l.name }))}
          onChange={(v) => {
            if (isLayoutId(v)) setTheme({ layout: v, scheme: DEFAULT_SCHEME[v] });
          }}
        />
        <SelectField
          label="Colour scheme"
          value={theme.scheme}
          choices={THEME_SCHEMES.map((s) => ({ value: s.id, label: s.name }))}
          onChange={(v) => setTheme({ ...theme, scheme: v })}
        />
        <p className="tc-switch__theme">
          Theme: <strong data-tc-theme>{themeName(theme)}</strong>
        </p>
      </div>
      <div data-tc-console>{children}</div>
    </>
  );
}
