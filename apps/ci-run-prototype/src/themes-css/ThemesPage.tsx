// LOOK240, LOOK272: the frame of the Prototype: the Review bar (Prototype, Research, and the clock: Pause or Play, the
// second of the recording, Restart, a named moment), then the Theme switcher (Layout, Colour scheme, CRT, the Theme's name),
// then the console. The switcher writes root attributes only (`themeRoot.ts`). The clock is `sim.tsx`: `?t=`, `?pause=1`
// and `?preset=` open it at a moment, as they did in the old prototype.
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button, SelectField, Tabs } from '@snap/ui';
import { PRESETS, useSim } from '../sim';
import {
  setDiskState,
  diskStateNow,
  setWslState,
  wslStateNow,
  type DiskState,
  type WslState,
} from './demo/proto/machineDisk';
import {
  firstRunOn,
  firstRunWorld,
  leaveFirstRun,
  restartFirstRun,
} from './demo/proto/world';
import {
  DEFAULT_SCHEME,
  THEME_LAYOUTS,
  CRT_NAMES,
  CRT_STRENGTHS,
  setCrt,
  THEME_SCHEMES,
  getTheme,
  isLayoutId,
  setTheme,
  subscribeTheme,
  themeName,
} from './themeRoot';

/** The settings of the Review app that ride on every address as query params, beside the console's own (LOOK298). */
const REVIEW_KEYS = [
  'layout',
  'scheme',
  'crt',
  'preset',
  'problem',
  't',
  'pause',
] as const;

/**
 * LOOK298: the address is the console's own path (`/runs/8000003/jobs/9000041`), the Review settings are extra query
 * params. An old `?page=<path>` link becomes that path once, at load. A navigation of the console builds its address
 * from the path alone, so every history write that carries none of the settings gets the current ones added.
 */
export function installRealPaths(): void {
  const here = new URL(window.location.href);
  const page = here.searchParams.get('page');
  if (page && page.startsWith('/')) {
    const to = new URL(page, here.origin);
    for (const k of REVIEW_KEYS)
      if (here.searchParams.has(k) && !to.searchParams.has(k))
        to.searchParams.set(k, here.searchParams.get(k) ?? '');
    window.history.replaceState(window.history.state, '', to);
  } else if (page !== null) {
    here.searchParams.delete('page');
    window.history.replaceState(window.history.state, '', here);
  }
  // LOOK416 (F1): a fresh install opens on its checklist, not on the overview of a pool that is not there yet.
  if (
    here.searchParams.get('preset') === 'firstrun' &&
    here.pathname === '/' &&
    firstRunOn()
  ) {
    const to = new URL('/setup', here.origin);
    here.searchParams.forEach((v, k) => to.searchParams.set(k, v));
    to.searchParams.set('wizard', '1');
    window.history.replaceState(window.history.state, '', to);
  }
  const carry = (
    url: string | URL | null | undefined,
  ): string | URL | null | undefined => {
    if (url === null || url === undefined) return url;
    const u = new URL(String(url), window.location.href);
    if (u.origin !== window.location.origin) return url;
    if (REVIEW_KEYS.some((k) => u.searchParams.has(k) && k !== 't' && k !== 'pause'))
      return url;
    const now = new URL(window.location.href);
    for (const k of REVIEW_KEYS) {
      const v = now.searchParams.get(k);
      if (v !== null && !u.searchParams.has(k)) u.searchParams.set(k, v);
    }
    u.searchParams.delete('page');
    return u.pathname + u.search + u.hash;
  };
  for (const m of ['pushState', 'replaceState'] as const) {
    const orig = window.history[m].bind(window.history);
    window.history[m] = (state: unknown, title: string, url?: string | URL | null) =>
      orig(state, title, carry(url));
  }
}

const SECTIONS = [
  { id: 'prototype', label: 'Prototype', to: '/' },
  { id: 'research', label: 'Research', to: '/research' },
];

/** The clock of the simulated pool, in the Review chrome: it is not part of the product screen. */
const WSL_STATES = [
  { value: 'none', label: 'No proposal' },
  { value: 'proposed', label: 'Proposal waiting' },
  { value: 'approved_waiting', label: 'Approved, waiting for idle' },
  { value: 'applying', label: 'Applying' },
  { value: 'done', label: 'Done' },
  { value: 'failed', label: 'Failed and restored' },
  { value: 'job_arrived', label: 'Job arrived, stopped' },
  { value: 'expired', label: 'Approval expired' },
  { value: 'dismissed', label: 'Not now' },
];
const DISK_STATES = [
  { value: 'ok', label: 'Disk fine' },
  { value: 'low', label: 'Disk low' },
  { value: 'home_full', label: 'One work area full' },
  { value: 'unknown', label: 'Disk not readable' },
];

function SimBar() {
  const [, setPicked] = useState(0);
  const { t, paused, setPaused, restart, jump } = useSim();
  const first = firstRunOn();
  const here = first
    ? PRESETS.find((p) => p.id === 'firstrun')
    : [...PRESETS]
        .reverse()
        .find((p) => p.id !== 'firstrun' && t >= p.t - 12 && t <= p.t + 40);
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
        label="WSL limit"
        value={wslStateNow()}
        choices={WSL_STATES}
        onChange={(v) => {
          setWslState(v as WslState);
          setPicked((n) => n + 1);
        }}
      />
      <SelectField
        label="Disk"
        value={diskStateNow()}
        choices={DISK_STATES}
        onChange={(v) => {
          setDiskState(v as DiskState);
          setPicked((n) => n + 1);
        }}
      />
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
          // LOOK416: First run starts a fresh install in this tab; any other moment is the full demo pool, so a first run in
          // progress is put away. Both reload, because the pool's machines are read once at load.
          if (p.id === 'firstrun' || firstRunWorld()) {
            const to = new URL(window.location.href);
            to.searchParams.set('preset', p.id);
            const prob = (p as { problem?: string }).problem;
            if (prob) to.searchParams.set('problem', prob);
            else to.searchParams.delete('problem');
            to.searchParams.delete('t');
            if (p.id === 'firstrun') {
              restartFirstRun();
              to.pathname = '/setup';
              to.searchParams.set('wizard', '1');
            } else {
              leaveFirstRun();
              to.pathname = '/';
            }
            window.location.assign(to);
            return;
          }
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
        <SelectField
          label="CRT"
          value={theme.crt}
          choices={CRT_STRENGTHS.map((c) => ({ value: c, label: CRT_NAMES[c] }))}
          onChange={(v) => setCrt(CRT_STRENGTHS.find((c) => c === v) ?? 'off')}
        />
        <p className="tc-switch__theme">
          Theme: <strong data-tc-theme>{themeName(theme)}</strong>
        </p>
      </div>
      <div data-tc-console>{children}</div>
    </>
  );
}
