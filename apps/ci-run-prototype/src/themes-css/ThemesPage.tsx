// LOOK240, LOOK272: the frame of the Prototype: the Review bar (Prototype, Research, and the clock: Pause or Play, the
// second of the recording, Restart, a named moment), then the Theme switcher (Layout, Colour scheme, the Theme's name),
// then the console. The switcher writes root attributes only (`themeRoot.ts`). The clock is `sim.tsx`: `?t=`, `?pause=1`
// and `?preset=` open it at a moment, as they did in the old prototype.
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button, SelectField, Tabs } from '@snap/ui';
import { PRESETS, useSim } from '../sim';
import {
  DEFAULT_SCHEME,
  THEME_LAYOUTS,
  crtOfSearch,
  setCrt,
  type CrtStrength,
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
];

/** The clock of the simulated pool, in the Review chrome: it is not part of the product screen. */
function SimBar() {
  const { t, paused, setPaused, restart, jump } = useSim();
  const here = [...PRESETS].reverse().find((p) => t >= p.t - 12 && t <= p.t + 40);
  return (
    <div className="tc-sim" data-tc-sim>
      <Button kind="default" onPress={() => setPaused(!paused)}>
        {paused ? 'Play' : 'Pause'}
      </Button>
      <span className="tc-sim__t" data-tc-sim-t>
        t = {t} s
      </span>
      <Button kind="default" onPress={restart}>
        Restart
      </Button>
      <SelectField
        label="Moment"
        value={here?.id ?? ''}
        choices={[
          { value: '', label: 'Pick a moment' },
          ...PRESETS.map((p) => ({ value: p.id, label: p.label })),
        ]}
        onChange={(v) => {
          const p = PRESETS.find((x) => x.id === v);
          if (!p) return;
          const u = new URL(window.location.href);
          u.searchParams.set('preset', p.id);
          const problem = (p as { problem?: string }).problem;
          if (problem) u.searchParams.set('problem', problem);
          else u.searchParams.delete('problem');
          window.history.replaceState(window.history.state, '', u);
          jump(p.t);
        }}
      />
    </div>
  );
}

export function ThemesPage({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTheme, getTheme);
  const [crt, setCrtState] = useState<CrtStrength>(() =>
    crtOfSearch(window.location.search),
  );
  return (
    <>
      <div className="tc-review" data-tc-review>
        <span className="tc-review__name">Review app</span>
        <Tabs
          label="Review app areas"
          tabs={SECTIONS.map(({ id, label }) => ({ id, label }))}
          current="prototype"
          onChange={(id) => {
            const to = SECTIONS.find((s) => s.id === id)?.to;
            if (to && id !== 'prototype') window.location.assign(to);
          }}
        />
        <SimBar />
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
        {theme.layout === 'current' && (
          <SelectField
            label="CRT: Subtle / Full"
            value={crt}
            choices={[
              { value: 'subtle', label: 'Subtle' },
              { value: 'full', label: 'Full' },
            ]}
            onChange={(v) => {
              const c: CrtStrength = v === 'full' ? 'full' : 'subtle';
              setCrtState(c);
              setCrt(c);
            }}
          />
        )}
        <p className="tc-switch__theme">
          Theme: <strong data-tc-theme>{themeName(theme)}</strong>
        </p>
      </div>
      <div data-tc-console>{children}</div>
    </>
  );
}
