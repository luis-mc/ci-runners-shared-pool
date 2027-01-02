// The colour themes the user can pick (design system tokens.md, Colour themes; UX-60). Only names live here;
// the values are tokens in tokens.css, so a theme changes token values and never a component (UX-55).
export interface ThemeInfo {
  readonly id: string;
  readonly name: string;
}

export const THEMES: readonly ThemeInfo[] = [
  { id: 'phosphor', name: 'Phosphor' },
  { id: 'tokyo-night', name: 'Tokyo Night' },
  { id: 'catppuccin', name: 'Catppuccin' },
  { id: 'gruvbox', name: 'Gruvbox' },
  { id: 'solarized', name: 'Solarized' },
  { id: 'nord', name: 'Nord' },
];

/** The palettes of the terminal theme (`data-pal` on the page root; green is the default and sets no attribute). */
export const TERMINAL_PALETTE_CHOICES: readonly ThemeInfo[] = [
  { id: 'green', name: 'Green' },
  { id: 'amber', name: 'Amber' },
  { id: 'ice', name: 'Ice' },
  { id: 'btop', name: 'btop' },
  { id: 'dracula', name: 'Dracula' },
  { id: 'mocha', name: 'Mocha' },
];
export const PALETTE_STORAGE = 'crsp.theme-palette';
/** How every theme draws charts: blocks, or dots (`data-graphs=dotted` on the page root; blocks sets none). */
export const GRAPHS_STORAGE = 'crsp.theme-graphs';
/** The text size choice (CRSP399): a percent of the base type scale, saved per user (`lookPreferences`). 100 is the base (`--ds-type-scale`). */
export const TEXT_SIZE_STEPS = [70, 80, 90, 100, 110, 120, 130] as const;
export const TEXT_SIZE_DEFAULT = 100;

/** The theme of a new install, and of a page where none is set: Terminal Dracula, dark (owner decision 29 Nov 2026, CRSP430; was Phosphor, LOOK D11). */
export const DEFAULT_THEME_ID = 'terminal';
/** The Terminal palette of a new install (CRSP430). A saved palette, green included, wins. */
export const DEFAULT_PALETTE_ID = 'dracula';
/** The colour theme Settings returns to when the choice leaves Terminal and none was used before. */
export const FALLBACK_COLOUR_THEME_ID = 'phosphor';

/** The id of a Terminal choice: `terminal-green` to `terminal-mocha` (CRSP358). */
export const TERMINAL_CHOICE_PREFIX = 'terminal-';
/** The one colour scheme list: the six colour themes, then the six palettes, named without the word Terminal (LOOK287; ids stay `terminal-<palette>`). */
export const THEME_CHOICES: readonly ThemeInfo[] = [
  ...THEMES,
  ...TERMINAL_PALETTE_CHOICES.map((p) => ({
    id: TERMINAL_CHOICE_PREFIX + p.id,
    name: p.name,
  })),
];

/** Where the choice is kept in this browser, so the page paints in it before anything loads (public/theme-init.js). */
export const THEME_NAME_STORAGE = 'crsp.theme-name';
export const THEME_MODE_STORAGE = 'crsp.theme-mode';

/** The mode of a new install, until the user chooses system or light. */
export const DEFAULT_THEME_MODE = 'dark';

/** The terminal theme (CRSP300): not one of the six colour themes; Settings offers it as Terminal Green, Amber and Ice. */
export const TERMINAL_THEME_ID = 'terminal';
/** Where the last colour theme is kept, so leaving Terminal brings it back. */
export const LAST_COLOUR_THEME_STORAGE = 'crsp.theme-last';

export function isThemeId(value: unknown): value is string {
  return value === TERMINAL_THEME_ID || THEMES.some((t) => t.id === value);
}

function remember(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage may be blocked; the choice still applies for this visit.
  }
}

/** The saved theme name of this browser, or the default. */
export function savedThemeName(): string {
  try {
    const v = window.localStorage.getItem(THEME_NAME_STORAGE);
    if (isThemeId(v)) return v;
  } catch {
    // Storage may be blocked.
  }
  return DEFAULT_THEME_ID;
}

/**
 * The theme id of a theme name and a Terminal palette: a colour theme is its own id, Terminal is `terminal-<palette>`
 * (`terminal-green` without a palette). `data-theme-id` on the page root is this id (CRSP465); `data-theme-name` and
 * `data-pal` stay set beside it.
 */
export function themeIdOf(name: string, palette: string | null | undefined): string {
  if (name !== TERMINAL_THEME_ID) return name;
  return TERMINAL_CHOICE_PREFIX + (palette && palette !== 'green' ? palette : 'green');
}

function syncThemeId(): void {
  const root = document.documentElement;
  const name = root.getAttribute('data-theme-name');
  if (name)
    root.setAttribute('data-theme-id', themeIdOf(name, root.getAttribute('data-pal')));
}

/** Applies a theme by name to the page and remembers it for the next first paint. */
export function applyThemeName(id: string): void {
  if (!isThemeId(id)) return;
  document.documentElement.setAttribute('data-theme-name', id);
  syncThemeId();
  remember(THEME_NAME_STORAGE, id);
  if (id !== TERMINAL_THEME_ID) remember(LAST_COLOUR_THEME_STORAGE, id);
}

/** Remembers the mode (system, dark or light) for the next first paint; the server stays the source. */
export function rememberThemeMode(mode: string): void {
  remember(THEME_MODE_STORAGE, mode);
}

/** The saved terminal palette of this browser, or Dracula. */
export function savedPalette(): string {
  try {
    const v = window.localStorage.getItem(PALETTE_STORAGE);
    if (TERMINAL_PALETTE_CHOICES.some((p) => p.id === v)) return v as string;
  } catch {
    // Storage may be blocked.
  }
  return DEFAULT_PALETTE_ID;
}

/** Applies a terminal palette to the page and remembers it for the next first paint. */
export function applyPalette(id: string): void {
  if (!TERMINAL_PALETTE_CHOICES.some((p) => p.id === id)) return;
  if (id === 'green') document.documentElement.removeAttribute('data-pal');
  else document.documentElement.setAttribute('data-pal', id);
  syncThemeId();
  remember(PALETTE_STORAGE, id);
}

/** The colour theme to return to when the choice leaves Terminal: the last one used, or the default. */
export function lastColourTheme(): string {
  try {
    const v = window.localStorage.getItem(LAST_COLOUR_THEME_STORAGE);
    if (THEMES.some((t) => t.id === v)) return v as string;
  } catch {
    // Storage may be blocked.
  }
  return FALLBACK_COLOUR_THEME_ID;
}

/** The saved graph style of this browser: blocks (default) or dotted. */
export function savedGraphs(): 'blocks' | 'dotted' {
  try {
    if (window.localStorage.getItem(GRAPHS_STORAGE) === 'dotted') return 'dotted';
  } catch {
    // Storage may be blocked.
  }
  return 'blocks';
}

/** Applies a graph style to the page and remembers it for the next first paint. */
export function applyGraphs(style: 'blocks' | 'dotted'): void {
  if (style === 'dotted') document.documentElement.setAttribute('data-graphs', 'dotted');
  else document.documentElement.removeAttribute('data-graphs');
  remember(GRAPHS_STORAGE, style);
}

/** True for every Terminal palette. */
export function isTerminalChoice(id: string): boolean {
  return (
    id.startsWith(TERMINAL_CHOICE_PREFIX) &&
    TERMINAL_PALETTE_CHOICES.some((p) => TERMINAL_CHOICE_PREFIX + p.id === id)
  );
}

/** The palette of a Terminal choice (`terminal-amber` gives `amber`); green for anything else. */
export function terminalChoicePalette(id: string): string {
  return isTerminalChoice(id) ? id.slice(TERMINAL_CHOICE_PREFIX.length) : 'green';
}

/**
 * The one Theme choice of a saved name and palette. This is the migration of the old Look and Palette settings:
 * name `terminal` with palette X is the choice `terminal-X`; any colour theme keeps its own id. The storage keys
 * stay as they were, so nothing needs rewriting and the first paint (public/theme-init.js) is unchanged.
 */
export function themeChoiceOf(name: string, palette: string): string {
  if (name !== TERMINAL_THEME_ID) {
    return isThemeId(name) ? name : TERMINAL_CHOICE_PREFIX + DEFAULT_PALETTE_ID;
  }
  const pal = TERMINAL_PALETTE_CHOICES.some((p) => p.id === palette)
    ? palette
    : DEFAULT_PALETTE_ID;
  return TERMINAL_CHOICE_PREFIX + pal;
}

/** The saved Theme choice of this browser. */
export function savedThemeChoice(): string {
  return themeChoiceOf(savedThemeName(), savedPalette());
}

/** Applies one Theme choice: a colour theme, or Terminal with its palette; remembers it for the next first paint. */
export function applyThemeChoice(id: string): void {
  if (isTerminalChoice(id)) {
    applyPalette(terminalChoicePalette(id));
    applyThemeName(TERMINAL_THEME_ID);
  } else applyThemeName(id);
}

/**
 * LOOK260 (D442, D459, D461): the colour scheme of a Theme (Theme = Layout + Colour scheme, both only CSS). A scheme is
 * free of its layout: the layout never changes it. The wire field stays `theme` (no contract rename). 22 ids: `default`,
 * the 12 `THEME_CHOICES`, and one `<slug>-default` palette per layout but Terminal (its palette is Terminal Dracula,
 * already in the list). The server keeps the same ids (`auth.ThemeIDs`).
 */
export const SCHEME_DEFAULT = 'default';
/** What the word `default` paints: Terminal Dracula (D461 "default colours"; D469 replaces D326). */
export const DEFAULT_SCHEME_ID = TERMINAL_CHOICE_PREFIX + 'dracula';

/** The layouts whose own palette is offered as a scheme: slug, and the name the palette is called by (words: content "Look picker words"). */
const LAYOUT_PALETTE_NAMES: readonly (readonly [string, string])[] = [
  ['radar', 'Radar'],
  ['bulletin', 'Bulletin'],
  ['phosphor', 'Phosphor CRT'],
  ['neon', 'Neon'],
  ['gates', 'Gate Board'],
  ['prompt', 'Prompt'],
  ['mission', 'Mission Control'],
  ['pixel', 'Pixel'],
  ['sheet', 'Worksheet'],
];

/** LOOK359 (D516): the three 80s machine schemes, colour only, dark only (`layouts/current/eighties.tokens.css`). Terminal opens in Micro (C64). */
export const MACHINE_SCHEME_CHOICES: readonly ThemeInfo[] = [
  { id: 'vt100-green', name: 'VT100 green' },
  { id: 'ibm-amber', name: 'IBM amber' },
  { id: 'micro-c64', name: 'Micro (C64)' },
];
/** The scheme Terminal paints when none is picked: Micro (C64) (LOOK359, owner 14 Dec; was Terminal Dracula, D469). */
export const TERMINAL_OWN_SCHEME_ID = 'micro-c64';
/** True for the id of an 80s machine scheme. */
export function isMachineScheme(id: unknown): boolean {
  return MACHINE_SCHEME_CHOICES.some((m) => m.id === id);
}

/**
 * The 24 schemes of the one Colour scheme list (LOOK287, LOOK359): the six colour themes, the six Terminal palettes by their
 * own name (Green to Mocha, no "Terminal" before it), the three 80s machines, then each layout's own palette
 * (`<slug>-default`). The word `default` is stored and read but not offered.
 */
export const SCHEME_CHOICES: readonly ThemeInfo[] = [
  ...THEMES,
  ...TERMINAL_PALETTE_CHOICES.map((p) => ({
    id: TERMINAL_CHOICE_PREFIX + p.id,
    name: p.name,
  })),
  ...MACHINE_SCHEME_CHOICES,
  ...LAYOUT_PALETTE_NAMES.map(([slug, name]) => ({
    id: `${slug}-default`,
    name: `${name} palette`,
  })),
];

export type SchemeId = typeof SCHEME_DEFAULT | (string & {});

/** True for `default` and every id of `SCHEME_CHOICES`. */
export function isSchemeId(value: unknown): value is SchemeId {
  return value === SCHEME_DEFAULT || SCHEME_CHOICES.some((s) => s.id === value);
}

/**
 * The scheme id that paints for a saved value: `default`, `current-default` (Terminal's own palette), a missing or an
 * unknown value paint Terminal Dracula; any scheme id paints itself. Never depends on the layout.
 */
export function resolveSchemeId(value: unknown): string {
  return typeof value === 'string' && SCHEME_CHOICES.some((s) => s.id === value)
    ? value
    : DEFAULT_SCHEME_ID;
}

/**
 * LOOK359 (LOOK280, LOOK284): the CRT layer is the third axis of a Theme (Layout + Colour scheme + CRT), written as
 * `data-crt` on the page root and saved with the look. Off draws nothing. A look saved without it reads as its layout's default.
 */
export const CRT_STRENGTHS = ['off', 'subtle', 'full'] as const;
export type CrtStrength = (typeof CRT_STRENGTHS)[number];
export const CRT_DEFAULT: CrtStrength = 'off';
/** The CRT a layout opens with (by layout slug): Terminal and Phosphor Full, every other layout Off. */
export const CRT_BY_LAYOUT: Readonly<Record<string, CrtStrength>> = {
  current: 'full',
  phosphor: 'full',
};
export function isCrtStrength(value: unknown): value is CrtStrength {
  return CRT_STRENGTHS.some((c) => c === value);
}
/** The CRT a layout opens with. */
export function defaultCrtOf(layoutSlug: string): CrtStrength {
  return CRT_BY_LAYOUT[layoutSlug] ?? CRT_DEFAULT;
}
