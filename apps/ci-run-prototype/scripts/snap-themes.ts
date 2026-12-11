/**
 * LOOK303: the prototype's copy of scripts/design/themes.ts. It reads the snapshot's theme data (snap/ui/themeData.ts), adds the
 * running and neutral tokens and the stripe tokens of a single-colour look, and keeps the swatch selectors of the snapshot.
 * Builds the token values of each theme from `themes.data.ts` and writes them as CSS (design system tokens.md,
 * Colour themes). Pure functions; `gen-themes.ts` writes the file, `themes.test.ts` proves it is current.
 */
import {
  DEFAULT_THEME,
  TERMINAL,
  TERMINAL_LIGHT,
  TERMINAL_PALETTES,
  THEME_DATA,
  type Palette,
  type ThemeData,
} from '../src/themes-css/snap/ui/themeData.ts';

type Rgb = readonly [number, number, number];
const toRgb = (h: string): Rgb => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const toHex = (c: Rgb): string =>
  '#' + c.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
/** `t` of `b` over `a`. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [toRgb(a), toRgb(b)];
  return toHex(
    [0, 1, 2].map(
      (i) => (x[i] as number) * (1 - t) + (y[i] as number) * t,
    ) as unknown as Rgb,
  );
}
function lum(h: string): number {
  const lin = (c: number): number => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const [r, g, b] = toRgb(h);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
export function ratio(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const TONES = [
  ['done', 'done', 'onok'],
  ['note', 'note', 'onnote'],
  ['running', 'running', 'onnote'],
  ['needs-you', 'needs', 'onwaiting'],
  ['problem', 'problem', 'onproblem'],
] as const;

/** LOOK303: the neutral state colour (cancelled, skipped, stopped): a pure grey, the dimmest that is 4.65:1 on the page and the surface (AA with margin). */
function neutralGrey(page: string, surface: string): string {
  const dark = lum(surface) < 0.3;
  const grey = (v: number): string => '#' + [v, v, v].map((n) => n.toString(16).padStart(2, '0')).join('');
  let best = dark ? 255 : 0;
  for (let v = best; v >= 0 && v <= 255; v += dark ? -1 : 1) {
    if (ratio(grey(v), page) >= 4.65 && ratio(grey(v), surface) >= 4.65) best = v;
    else break;
  }
  return grey(best);
}

/** The smallest gap in hue (degrees) between `a` and each of `others`. */
export function hueGap(a: string, ...others: string[]): number {
  const hue = (h: string): number => {
    const [r, g, b] = toRgb(h).map((v) => v / 255) as [number, number, number];
    const mx = Math.max(r, g, b);
    const d = mx - Math.min(r, g, b);
    if (d === 0) return 0;
    const k = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (k * 60 + 360) % 360;
  };
  return Math.min(
    ...others.map((o) => {
      const x = Math.abs(hue(a) - hue(o));
      return Math.min(x, 360 - x);
    }),
  );
}

/** Every colour token of one mode of one theme, name (without prefix) to value. */
export function colourTokens(p: Palette, mode: 'dark' | 'light'): Record<string, string> {
  const t: Record<string, string> = {
    page: p.page,
    surface: p.surface,
    text: p.text,
    'text-muted': p.muted,
    'text-inactive': p.inactive,
    border: p.border,
    divider: mix(p.surface, p.border, 0.3),
    primary: p.primary,
    'on-primary': p.onprimary,
    focus: p.primary,
    selection: p.sel,
  };
  t.neutral = neutralGrey(p.page, p.surface);
  // A single-colour look (D531): running keeps the accent colour; its stripe is the colour and this thinned one, and it moves.
  if (p.stripe) {
    t['running-alt'] = mix(p.surface, p.running, 0.3);
  } else {
    // Every theme block says it, so a block of distinct hues never inherits the stripe of the default (Phosphor) block.
    t['running-alt'] = 'initial';
  }
  // LOOK309 (D539): a single-colour look whose failed colour is within 40 degrees of hue of done or of waiting cannot tell failed
  // by colour; failed then gets a cross-hatch, drawn with this thinned colour. Set there only; every other block says `initial`.
  t['problem-alt'] = p.stripe && hueGap(p.problem, p.done, p.needs) < 40 ? mix(p.surface, p.problem, 0.3) : 'initial';
  t.accent = p.accent ?? p.note;
  t.warm = p.warm ?? p.needs;
  for (const [name, key, onKey] of TONES) {
    const tone = p[key];
    // A tint is the tone thinly mixed into the surface; thin enough that the tone still reads as text on it.
    let tint = mix(p.surface, tone, mode === 'dark' ? 0.14 : 0.12);
    for (const k of [0.1, 0.07, 0.05]) {
      if (ratio(tone, tint) >= 4.5) break;
      tint = mix(p.surface, tone, k);
    }
    // The text on the solid fill is a key of the theme (D156), not derived here; themes.test.ts checks 4.5:1.
    const on = p[onKey];
    t[name] = tone;
    t[`${name}-bg`] = tint;
    t[`on-${name}`] = on;
    t[`${name}-tint`] = tint;
    t[`on-${name}-tint`] = tone;
  }
  return t;
}

function rgba(h: string, a: number): string {
  const [r, g, b] = toRgb(h);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

/** The effect tokens that follow the primary colour. */
export function effectTokens(
  p: Palette,
  mode: 'dark' | 'light',
  flat = false,
): Record<string, string> {
  if (flat)
    return {
      'glow-focus': `0 0 0 1px ${p.primary}`,
      'scanline-focus': 'none',
      'shadow-2': 'none',
      'shadow-3': 'none',
    };
  return mode === 'dark'
    ? {
        'glow-focus': `0 0 0 1px ${p.primary}, 0 0 8px ${rgba(p.primary, 0.55)}`,
        'scanline-focus': `repeating-linear-gradient(0deg, ${rgba(p.primary, 0.06)} 0 1px, transparent 1px 3px)`,
        'shadow-2': '0 0 0 1px rgba(0, 0, 0, 0.6)',
        'shadow-3': '0 0 0 1px rgba(0, 0, 0, 0.8)',
      }
    : {
        'glow-focus': `0 0 0 1px ${p.primary}`,
        'scanline-focus': 'none',
        'shadow-2': '0 2px 6px rgba(0, 0, 0, 0.12)',
        'shadow-3': '0 8px 24px rgba(0, 0, 0, 0.18)',
      };
}

/** The look tokens of a palette (CRSP397), name (without `--ds-look-`) to value; empty for a palette without them. */
export function lookTokens(p: Palette): Record<string, string> {
  const l = p.look;
  if (!l) return {};
  return {
    'box-1': l.box[0],
    'box-2': l.box[1],
    'box-3': l.box[2],
    'box-4': l.box[3],
    'grad-start': l.grad[0],
    'grad-mid': l.grad[1],
    'grad-end': l.grad[2],
    'grad-end-text': l.endText ?? l.grad[2],
    hi: l.hi,
    title: l.title,
    low: l.low,
    money: l.money,
  };
}

/** The colour declarations of one mode of one theme: what a theme block holds (CRSP466: colours only). */
export function themeDeclarations(
  t: ThemeData,
  mode: 'dark' | 'light',
  indent: string,
): string {
  return Object.entries(colourTokens(t[mode], mode))
    .map(([k, v]) => `${indent}--ds-color-${k}: ${v};`)
    .join('\n');
}

/** The shape declarations of one mode of one theme: radius, shadows, glow, scanline and the look tokens. They live in layouts/current/current.css. */
export function shapeDeclarations(
  t: ThemeData,
  mode: 'dark' | 'light',
  indent: string,
): string {
  const p = t[mode];
  const lines: string[] = [];
  for (const [k, v] of Object.entries(effectTokens(p, mode, t.flat === true)))
    lines.push(`--ds-${k}: ${v};`);
  for (const [k, v] of Object.entries(lookTokens(p))) lines.push(`--ds-look-${k}: ${v};`);
  t.radius.forEach((r, i) => lines.push(`--ds-radius-${i + 1}: ${r};`));
  return lines.map((l) => `${indent}${l}`).join('\n');
}

type Declarations = typeof themeDeclarations;
/** Turns one selector of the theme rules into the selectors a layout's stylesheet uses. */
type Scope = (selector: string) => string[];
const asIs: Scope = (s) => [s];

/** The root class of the Terminal layout (the shape CSS in layouts/current/current.css sits under it). */
export const TERMINAL_ROOT_CLASS = 'layout-terminal';
/** Terminal's scope: on the page root (which carries the class), and on a sample inside it (a theme preview, a swatch row). */
export const terminalScope: Scope = (s) =>
  s.startsWith(':root')
    ? [`:root.${TERMINAL_ROOT_CLASS}${s.slice(':root'.length)}`]
    : [`.${TERMINAL_ROOT_CLASS}${s}`, `.${TERMINAL_ROOT_CLASS} ${s}`];

const START =
  '/* themes:start (generated by scripts/design/gen-themes.ts; do not edit by hand) */';
const END = '/* themes:end */';
const SHAPE_START =
  '/* shape:start (generated by scripts/design/gen-themes.ts; do not edit by hand) */';
const SHAPE_END = '/* shape:end */';

/** `selectors { body }`, each selector scoped. */
function rule(sels: string[], body: string, scope: Scope, indent = ''): string {
  const all = sels.flatMap((s) => scope(s));
  return `${all.map((s) => indent + s).join(',\n')} {\n${body}\n${indent}}`;
}
const inLight = (css: string): string =>
  `@media (prefers-color-scheme: light) {\n${css}\n}`;

/** The default theme and the named themes: `decl` says what each block holds, `scope` where it applies. */
function renderBlocks(decl: Declarations, scope: Scope): string[] {
  const def = THEME_DATA.find((t) => t.id === DEFAULT_THEME) as ThemeData;
  const out: string[] = [];
  out.push(
    `/* Default: ${def.name}. Dark, then light under the system setting, then light by choice. */`,
  );
  out.push(rule([':root'], decl(def, 'dark', '  '), scope));
  out.push(
    inLight(
      rule([":root:not([data-theme='dark'])"], decl(def, 'light', '    '), scope, '  '),
    ),
  );
  out.push(rule(["[data-theme='light']"], decl(def, 'light', '  '), scope));
  for (const t of THEME_DATA) {
    // The id may sit on the page root or on any element (a swatch); a mode on an ancestor still applies.
    // `data-theme-name` (with `data-pal`) is the old pair, kept readable and kept working for one release (LOOK84).
    const id = t.id === 'terminal' ? 'terminal-green' : t.id;
    const bases = [`[data-theme-id='${id}']`, `[data-theme-name='${t.id}']`];
    const both = (f: (b: string) => string[]): string[] => bases.flatMap(f);
    out.push(`/* ${t.name} */\n${rule(bases, decl(t, 'dark', '  '), scope)}`);
    out.push(
      inLight(
        rule(
          both((b) => [
            `:root:not([data-theme='dark']) ${b}`,
            `:root:not([data-theme='dark'])${b}`,
          ]),
          decl(t, 'light', '    '),
          scope,
          '  ',
        ),
      ),
    );
    for (const mode of ['light', 'dark'] as const)
      out.push(
        rule(
          both((b) => [`[data-theme='${mode}'] ${b}`, `[data-theme='${mode}']${b}`]),
          decl(t, mode, '  '),
          scope,
        ),
      );
    // A sample of a theme (ThemePreview) sits inside a page in any theme and mode, so it pins its own mode with
    // more weight than the page's rules above: the light and the dark sample both win over the page's mode.
    for (const mode of ['light', 'dark'] as const)
      out.push(
        rule(
          both((b) => [`:root [data-theme='${mode}']${b}`]),
          decl(t, mode, '  '),
          scope,
        ),
      );
  }
  out.push(...renderPaletteBlocks(decl, scope));
  return out;
}

/** The part of tokens.css between the markers: colours only. */
export function renderThemeCss(): string {
  return [START, ...renderBlocks(themeDeclarations, asIs), END].join('\n');
}

/** The part of layouts/current/current.css between the markers: the Terminal layout's shape, under its root class. */
export function renderShapeCss(): string {
  return [SHAPE_START, ...renderBlocks(shapeDeclarations, terminalScope), SHAPE_END].join(
    '\n',
  );
}

/**
 * The terminal theme's amber, ice, btop, Dracula and Mocha palettes: `data-pal` on the page root (and on a theme preview, which is not the
 * root), after every mode rule so it wins. Each palette has a dark and a light form (CRSP371): dark is the default,
 * light follows the device under the system mode and applies by choice.
 */
function renderPaletteBlocks(decl: Declarations, scope: Scope): string[] {
  const t = THEME_DATA.find((x) => x.id === 'terminal') as ThemeData;
  return TERMINAL_PALETTES.filter((x) => x !== 'green').map((pal) => {
    // The id selector, and the old pair `data-theme-name='terminal'` with `data-pal` (still set by the page).
    const bases = [
      `[data-theme-id='terminal-${pal}']`,
      `[data-theme-name='terminal'][data-pal='${pal}']`,
    ];
    const both = { ...t, dark: TERMINAL[pal], light: TERMINAL_LIGHT[pal] };
    const dark = decl(both, 'dark', '  ');
    const light = decl(both, 'light', '  ');
    const lightIn = decl(both, 'light', '    ');
    return [
      `/* Terminal, ${pal} palette: dark, then light under the system setting, then light and dark by choice. */`,
      rule(
        bases.flatMap((b) => [
          `:root${b}`,
          `.ds-theme-swatch${b}[data-theme='dark']`,
          `.ds-theme-preview${b}[data-theme='dark']`,
        ]),
        dark,
        scope,
      ),
      inLight(
        rule(
          bases.map((b) => `:root${b}:not([data-theme='dark'])`),
          lightIn,
          scope,
          '  ',
        ),
      ),
      rule(
        bases.flatMap((b) => [
          `:root${b}[data-theme='light']`,
          `.ds-theme-swatch${b}[data-theme='light']`,
          `.ds-theme-preview${b}[data-theme='light']`,
        ]),
        light,
        scope,
      ),
      rule(
        bases.map((b) => `:root${b}[data-theme='dark']`),
        dark,
        scope,
      ),
    ].join('\n');
  });
}

export const MARKERS = { START, END, SHAPE_START, SHAPE_END };
