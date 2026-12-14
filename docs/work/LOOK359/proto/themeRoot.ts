// LOOK240 (owner decision D442): a Theme is a Layout plus a Colour scheme, and both are only CSS. Choosing one sets
// attributes on the page root and nothing else: the React tree, the views, the words and the data never read it.
// This module is the one place the root attributes are written; the switcher, the address (?layout=&scheme=) and the
// console's own Settings > Appearance all go through `setTheme`.
import { THEME_CHOICES, TERMINAL_CHOICE_PREFIX } from './snap/ui/themes';

/** The layouts this section covers, in the order the switcher shows them. `rootClass` is the class main's CSS is scoped to. */
export const THEME_LAYOUTS = [
  { id: 'current', name: 'Terminal', rootClass: 'layout-terminal' },
  { id: 'radar', name: 'Radar', rootClass: 'layout-radar' },
  { id: 'bulletin', name: 'Bulletin', rootClass: 'layout-bulletin' },
  { id: 'phosphor', name: 'Phosphor', rootClass: 'layout-phosphor' },
  { id: 'neon', name: 'Neon', rootClass: 'layout-neon' },
  { id: 'gates', name: 'Gate Board', rootClass: 'layout-gates' },
  { id: 'prompt', name: 'Prompt', rootClass: 'layout-prompt' },
  { id: 'mission', name: 'Mission Control', rootClass: 'layout-mission' },
  { id: 'pixel', name: 'Pixel', rootClass: 'layout-pixel' },
  { id: 'sheet', name: 'Worksheet', rootClass: 'layout-sheet' },
] as const;
export type ThemeLayoutId = (typeof THEME_LAYOUTS)[number]['id'];

/** The layouts whose own palette the console offers as `<slug>-default` (every layout of main). */
const LAYOUT_PALETTES = [
  ['radar', 'Radar'],
  ['bulletin', 'Bulletin'],
  ['phosphor', 'Phosphor CRT'],
  ['neon', 'Neon'],
  ['gates', 'Gate Board'],
  ['prompt', 'Prompt'],
  ['mission', 'Mission Control'],
  ['pixel', 'Pixel'],
  ['sheet', 'Worksheet'],
] as const;

/** LOOK278 (D516): the 80s machine schemes of the Terminal layout, colour only. */
export const MACHINE_SCHEMES = [
  { id: 'vt100-green', name: 'VT100 green' },
  { id: 'ibm-amber', name: 'IBM amber' },
  { id: 'micro-c64', name: 'Micro (C64)' },
] as const;

/** Every colour scheme the console offers: its twelve themes, the three 80s machines, then each layout's own palette. */
export const THEME_SCHEMES: readonly { id: string; name: string }[] = [
  ...THEME_CHOICES.map((t) => ({ id: t.id, name: t.name })),
  ...MACHINE_SCHEMES,
  ...LAYOUT_PALETTES.map(([slug, name]) => ({
    id: `${slug}-default`,
    name: `${name} palette`,
  })),
];

/** The scheme a layout used to paint in by default: the Theme the switcher opens with for that layout. */
export const DEFAULT_SCHEME: Readonly<Record<ThemeLayoutId, string>> = {
  current: 'micro-c64',
  radar: 'radar-default',
  bulletin: 'bulletin-default',
  phosphor: 'phosphor-default',
  neon: 'neon-default',
  gates: 'gates-default',
  prompt: 'prompt-default',
  mission: 'mission-default',
  pixel: 'pixel-default',
  sheet: 'sheet-default',
};

/** LOOK280: the CRT layer is the third axis of a Theme, on every layout (`data-crt` on the root). Off draws nothing. */
export const CRT_STRENGTHS = ['off', 'subtle', 'full'] as const;
export type CrtStrength = (typeof CRT_STRENGTHS)[number];
export const CRT_NAMES: Readonly<Record<CrtStrength, string>> = {
  off: 'Off',
  subtle: 'Subtle',
  full: 'Full',
};
/** The CRT a layout opens with: Terminal Full (D517), Phosphor Full (LOOK284), every other layout Off. */
export const DEFAULT_CRT: Readonly<Record<ThemeLayoutId, CrtStrength>> = {
  current: 'full',
  radar: 'off',
  bulletin: 'off',
  phosphor: 'full',
  neon: 'off',
  gates: 'off',
  prompt: 'off',
  mission: 'off',
  pixel: 'off',
  sheet: 'off',
};

export interface Theme {
  layout: ThemeLayoutId;
  scheme: string;
  crt: CrtStrength;
}

export const isLayoutId = (v: unknown): v is ThemeLayoutId =>
  THEME_LAYOUTS.some((l) => l.id === v);
export const isSchemeId = (v: unknown): v is string =>
  THEME_SCHEMES.some((s) => s.id === v);

/** The Theme's name: layout + scheme + CRT. */
export function themeName(t: Theme): string {
  const l = THEME_LAYOUTS.find((x) => x.id === t.layout)?.name ?? t.layout;
  const s = THEME_SCHEMES.find((x) => x.id === t.scheme)?.name ?? t.scheme;
  return `${l} · ${s} · CRT ${CRT_NAMES[t.crt]}`;
}

/** The theme of the address, else Radar in its own palette (the console's default layout, D326). */
export function themeOfSearch(search: string): Theme {
  const p = new URLSearchParams(search);
  const layout = isLayoutId(p.get('layout'))
    ? (p.get('layout') as ThemeLayoutId)
    : 'radar';
  const scheme = isSchemeId(p.get('scheme'))
    ? (p.get('scheme') as string)
    : DEFAULT_SCHEME[layout];
  return { layout, scheme, crt: crtOfSearch(search, layout) };
}

/** Writes the theme on the root: the layout class and `data-layout`, then the scheme's attributes. Nothing else. */
export function applyThemeRoot(
  t: Theme,
  root: HTMLElement = document.documentElement,
): void {
  for (const l of THEME_LAYOUTS) root.classList.remove(l.rootClass);
  const layout = THEME_LAYOUTS.find((l) => l.id === t.layout) ?? THEME_LAYOUTS[0];
  root.classList.add(layout.rootClass);
  root.setAttribute('data-layout', layout.id);
  root.setAttribute('data-scheme', t.scheme);
  root.setAttribute('data-crt', t.crt);
  root.setAttribute('data-theme', 'dark');
  root.setAttribute('data-mode', 'dark');
  root.setAttribute('data-theme-id', t.scheme);
  if (t.scheme.startsWith(TERMINAL_CHOICE_PREFIX)) {
    root.setAttribute('data-theme-name', 'terminal');
    const pal = t.scheme.slice(TERMINAL_CHOICE_PREFIX.length);
    if (pal === 'green') root.removeAttribute('data-pal');
    else root.setAttribute('data-pal', pal);
  } else if (MACHINE_SCHEMES.some((m) => m.id === t.scheme)) {
    // An 80s machine paints through `data-theme-id` alone (eighties.tokens.css); the base under it is Terminal's.
    root.setAttribute('data-theme-name', 'terminal');
    root.removeAttribute('data-pal');
  } else if (t.scheme.endsWith('-default')) {
    // A layout palette paints through `data-theme-id` alone (its tokens file); the base under it is Terminal's.
    root.setAttribute('data-theme-name', 'terminal');
    root.removeAttribute('data-pal');
  } else {
    root.setAttribute('data-theme-name', t.scheme);
    root.removeAttribute('data-pal');
  }
}

/** The CRT strength of the address (`?crt=off|subtle|full`), else the layout's own default (LOOK280). */
export function crtOfSearch(search: string, layout: ThemeLayoutId): CrtStrength {
  const v = new URLSearchParams(search).get('crt');
  return CRT_STRENGTHS.find((c) => c === v) ?? DEFAULT_CRT[layout];
}

/** Sets the CRT strength on the root and in the address. */
export function setCrt(c: CrtStrength): void {
  current = { ...current, crt: c };
  document.documentElement.setAttribute('data-crt', c);
  const u = new URL(window.location.href);
  u.searchParams.set('crt', c);
  window.history.replaceState(window.history.state, '', u);
  for (const l of listeners) l();
}

// The theme on screen, shared by the switcher and the console's Settings (`lookPreferences.applyLook`).
let current: Theme = themeOfSearch(
  typeof window === 'undefined' ? '' : window.location.search,
);
const listeners = new Set<() => void>();

export function getTheme(): Theme {
  return current;
}

export function subscribeTheme(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Puts a theme on the root and in the address. */
export function setTheme(input: Omit<Theme, 'crt'> & { crt?: CrtStrength }): void {
  // Picking a layout always applies that layout's default CRT (LOOK284); `?crt=` and `?scheme=` override only on a fresh
  // page load. A scheme picked by hand keeps the layout and its CRT.
  const t: Theme = {
    ...input,
    crt: input.crt ?? (input.layout === current.layout ? current.crt : DEFAULT_CRT[input.layout]),
  };
  current = t;
  applyThemeRoot(t);
  const u = new URL(window.location.href);
  u.searchParams.set('layout', t.layout);
  u.searchParams.set('scheme', t.scheme);
  u.searchParams.set('crt', t.crt);
  window.history.replaceState(window.history.state, '', u);
  for (const l of listeners) l();
}

/** From the console's own look (Settings > Appearance): its layout slug and theme id, kept to what this section covers. */
export function setThemeFromLook(slug: string, themeId: string): void {
  const layout = isLayoutId(slug) ? slug : current.layout;
  const scheme = isSchemeId(themeId) ? themeId : current.scheme;
  if (layout !== current.layout || scheme !== current.scheme)
    setTheme({ layout, scheme });
}
