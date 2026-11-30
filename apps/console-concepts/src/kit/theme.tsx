// What a person chose in Settings > UX (LOOK78): layout, theme, mode, graphs and text size. Each is saved at once in
// localStorage and applied to the whole app at once: the theme as the shared --t-* variables (and the console's own
// --ds-color-* tokens, derived from them) on the document root, the mode as `data-theme` (dark or light).
import { useEffect, useSyncExternalStore } from 'react';
import { applyGraphs, applyTextSize } from '@crsp/ui';
import { ui } from '../data.ts';
import { DEFAULT_LAYOUT, layoutBySlug } from '../layouts/registry.ts';
import type { Mode } from '../screens.ts';
import { THEMES, dsCssVars, themeCssVars, type ThemeSet } from '../themes.ts';

export type ModeChoice = 'system' | 'dark' | 'light';
export type GraphsChoice = 'blocks' | 'dotted';

/** `default` is the layout's own theme, `<Layout name> (Default)`; else the id of one of the twelve console themes. */
export const DEFAULT_THEME = 'default';

export interface Prefs {
  layout: string;
  theme: string;
  mode: ModeChoice;
  graphs: GraphsChoice;
  textSize: number;
}

const STORE = 'crsp.console-concepts.prefs';
const TEXT_STEPS = [80, 90, 100, 110, 120, 130];

const initial: Prefs = {
  layout: DEFAULT_LAYOUT,
  theme: DEFAULT_THEME,
  mode: 'dark',
  graphs: 'blocks',
  textSize: 100,
};

function read(): Prefs {
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(STORE) ?? 'null',
    ) as Partial<Prefs> | null;
    if (!raw) return initial;
    return {
      layout: layoutBySlug(raw.layout) ? raw.layout! : initial.layout,
      theme:
        raw.theme === DEFAULT_THEME || THEMES.some((t) => t.id === raw.theme)
          ? raw.theme!
          : initial.theme,
      mode:
        raw.mode === 'system' || raw.mode === 'light' || raw.mode === 'dark'
          ? raw.mode
          : initial.mode,
      graphs: raw.graphs === 'dotted' ? 'dotted' : 'blocks',
      textSize: TEXT_STEPS.includes(raw.textSize ?? 0) ? raw.textSize! : 100,
    };
  } catch {
    return initial; // Storage may be blocked: the defaults apply.
  }
}

let prefs: Prefs = initial;
let started = false;
const listeners = new Set<() => void>();

const systemDark = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches;

/** The mode in force: `system` follows the device. */
export function resolveMode(choice: ModeChoice): Mode {
  return choice === 'system' ? (systemDark() ? 'dark' : 'light') : choice;
}

/** The theme set in force for a layout: its own default, or one of the twelve. */
export function themeSetOf(layout: string, theme: string): ThemeSet {
  const own = layoutBySlug(layout)?.theme ?? layoutBySlug(DEFAULT_LAYOUT)!.theme;
  return theme === DEFAULT_THEME ? own : (THEMES.find((t) => t.id === theme)?.set ?? own);
}

function apply(p: Prefs): void {
  const root = document.documentElement;
  const mode = resolveMode(p.mode);
  const vars = themeSetOf(p.layout, p.theme)[mode];
  root.setAttribute('data-theme', mode);
  root.setAttribute('data-mode', p.mode);
  root.setAttribute('data-layout', p.layout);
  root.setAttribute('data-theme-id', p.theme);
  root.style.colorScheme = mode;
  const all = { ...themeCssVars(vars), ...dsCssVars(vars) };
  for (const [k, v] of Object.entries(all)) root.style.setProperty(k, v);
  root.style.setProperty(
    '--ds-glow-focus',
    mode === 'dark'
      ? `0 0 0 1px ${vars.focus}, 0 0 8px color-mix(in srgb, ${vars.focus} 55%, transparent)`
      : `0 0 0 1px ${vars.focus}`,
  );
  applyGraphs(p.graphs);
  applyTextSize(p.textSize);
}

function start(): void {
  if (started) return;
  started = true;
  prefs = read();
  apply(prefs);
  if (typeof window.matchMedia === 'function')
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (prefs.mode !== 'system') return;
      apply(prefs);
      prefs = { ...prefs };
      listeners.forEach((l) => l());
    });
}

function update(patch: Partial<Prefs>): void {
  start();
  const next = { ...prefs, ...patch };
  if ((Object.keys(next) as (keyof Prefs)[]).every((k) => next[k] === prefs[k])) return;
  prefs = next;
  apply(prefs);
  try {
    window.localStorage.setItem(STORE, JSON.stringify(prefs));
  } catch {
    // The choice still applies for this visit.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => {
  start();
  return prefs;
};

/** The choices made and a way to change each. Every switch on a page shares them. */
export function usePrefs(): Prefs & {
  /** The mode in force: `dark` or `light`. */
  mode: Mode;
  modeChoice: ModeChoice;
  setLayout: (slug: string) => void;
  setTheme: (id: string) => void;
  setModeChoice: (m: ModeChoice) => void;
  setGraphs: (g: GraphsChoice) => void;
  setTextSize: (n: number) => void;
} {
  const p = useSyncExternalStore(subscribe, snapshot, snapshot);
  return {
    ...p,
    mode: resolveMode(p.mode),
    modeChoice: p.mode,
    setLayout: (layout) => update({ layout }),
    setTheme: (theme) => update({ theme }),
    setModeChoice: (mode) => update({ mode }),
    setGraphs: (graphs) => update({ graphs }),
    setTextSize: (textSize) => update({ textSize }),
  };
}

/** The mode of the page and a way to change it. */
export function useMode(): {
  mode: Mode;
  setMode: (m: Mode) => void;
  toggle: () => void;
} {
  const p = usePrefs();
  return {
    mode: p.mode,
    setMode: p.setModeChoice,
    toggle: () => p.setModeChoice(p.mode === 'dark' ? 'light' : 'dark'),
  };
}

/** Keeps the saved layout the one the address names, so the whole app follows the route. */
export function useRouteLayout(slug: string | undefined): void {
  const { setLayout } = usePrefs();
  useEffect(() => {
    if (slug && layoutBySlug(slug)) setLayout(slug);
  }, [slug, setLayout]);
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
      aria-label={`${ui.review.modeLabel}: ${next}`}
    >
      {next}
    </button>
  );
}

/** The theme list as a select: the layout's own theme first, then the twelve. */
export function ThemeSelect({ className }: { className?: string }) {
  const p = usePrefs();
  const own = layoutBySlug(p.layout);
  return (
    <select
      className={`kit-theme-select ${className ?? ''}`}
      aria-label={ui.review.themeLabel}
      value={p.theme}
      onChange={(e) => p.setTheme(e.target.value)}
    >
      <option value={DEFAULT_THEME}>
        {own?.name} {ui.review.themeDefaultSuffix}
      </option>
      {THEMES.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );
}
