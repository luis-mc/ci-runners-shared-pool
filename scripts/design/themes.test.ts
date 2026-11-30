/**
 * The colour themes guard (design system tokens.md, Colour themes; UX-17, UX-55, UX-60):
 *  - every theme defines every colour token, in dark, in light by choice and in light under the system setting;
 *  - the token CSS is the one the theme data produces (no hand edit, no drift);
 *  - every text pair meets 4.5:1 and every border 3:1, in every theme and mode;
 *  - no theme sets anything but token values (colour, effect, shadow and radius tokens).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  THEME_DATA,
  DEFAULT_THEME,
  TERMINAL,
  TERMINAL_LIGHT,
  TERMINAL_PALETTES,
  type Palette,
  type ThemeData,
} from './themes.data.ts';
import { colourTokens, effectTokens, lookTokens, mix, ratio } from './themes.ts';

const readCss = (rel: string): string =>
  readFileSync(new URL(`../../packages/ui/src/${rel}`, import.meta.url), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
const css = readCss('tokens.css');
const shapeCss = readCss('layouts/current/current.css');

interface Rule {
  readonly media: string;
  readonly selectors: readonly string[];
  readonly decls: Map<string, string>;
}

const norm = (v: string): string =>
  v.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();

function parse(source: string): Rule[] {
  const rules: Rule[] = [];
  let media = '';
  let i = 0;
  while (i < source.length) {
    const open = source.indexOf('{', i);
    if (open < 0) break;
    const head = source.slice(i, open).trim();
    if (head.startsWith('@media')) {
      media = head;
      i = open + 1;
      continue;
    }
    const close = source.indexOf('}', open);
    const decls = new Map<string, string>();
    for (const d of source.slice(open + 1, close).split(/;\s*(?![^()]*\))/)) {
      const at = d.indexOf(':');
      if (at > 0) decls.set(d.slice(0, at).trim(), norm(d.slice(at + 1)));
    }
    rules.push({
      media,
      selectors: head.split(',').map((s) => s.trim().replace(/\s+/g, ' ')),
      decls,
    });
    i = close + 1;
    if (source.slice(i).match(/^\s*\}/)) {
      media = '';
      i = source.indexOf('}', i) + 1;
    }
  }
  return rules;
}

const rules = parse(css);
const shapeRules = parse(shapeCss);
const ds = (s: string): string => s.replace(/'/g, '');

/** The Terminal layout's scope of a theme selector (layouts/current/current.css): its root class on the page root, or on a sample. */
const shaped = (sel: string): string =>
  sel.startsWith(':root')
    ? `:root.layout-terminal${sel.slice(5)}`
    : `.layout-terminal${sel}`;

function declared(selector: string, media: string, shape = false): Map<string, string> {
  const [set, key, sel] = shape
    ? [shapeRules, '--ds-radius-1', shaped(selector)]
    : [rules, '--ds-color-page', selector];
  const hit = set.find(
    (r) => r.media === media && r.selectors.map(ds).includes(sel) && r.decls.has(key),
  );
  if (!hit) throw new Error(`no rule ${sel} in ${media || 'the page'}`);
  return hit.decls;
}

/** The theme id a rule is keyed on: the theme's id, or `terminal-green` for the Terminal base. */
const idOf = (t: ThemeData): string => (t.id === 'terminal' ? 'terminal-green' : t.id);

const LIGHT_MEDIA = '@media (prefers-color-scheme: light)';
type Mode = 'dark' | 'light';
const MODES: readonly Mode[] = ['dark', 'light'];

/** The three places a theme's mode is written: [selector, media]. */
function places(t: ThemeData, mode: Mode, attr = 'data-theme-id'): [string, string][] {
  const name =
    attr === 'data-theme-id' ? `[data-theme-id=${idOf(t)}]` : `[data-theme-name=${t.id}]`;
  if (mode === 'dark')
    return [
      [name, ''],
      [`[data-theme=dark]${name}`, ''],
      [`[data-theme=dark] ${name}`, ''],
    ];
  return [
    [`:root:not([data-theme=dark])${name}`, LIGHT_MEDIA],
    [`[data-theme=light]${name}`, ''],
    [`[data-theme=light] ${name}`, ''],
  ];
}

const REQUIRED_COLOURS = [
  'page',
  'surface',
  'text',
  'text-muted',
  'text-inactive',
  'border',
  'divider',
  'primary',
  'on-primary',
  'focus',
  'selection',
  'accent',
  'warm',
  ...['done', 'note', 'needs-you', 'problem'].flatMap((n) => [
    n,
    `${n}-bg`,
    `on-${n}`,
    `${n}-tint`,
    `on-${n}-tint`,
  ]),
];
/** A theme block holds colours only (CRSP466); shape tokens sit in the Terminal layout's CSS. */
const ALLOWED = /^--ds-color-/;
const SHAPE_ALLOWED =
  /^--ds-(look-|radius-[123]$|glow-focus$|scanline-focus$|shadow-[23]$)/;

describe('every theme defines every token', () => {
  it('has the seven themes, Phosphor default', () => {
    expect(THEME_DATA.map((t) => t.id)).toEqual([
      'phosphor',
      'tokyo-night',
      'catppuccin',
      'gruvbox',
      'solarized',
      'nord',
      'terminal',
    ]);
    expect(DEFAULT_THEME).toBe('phosphor');
  });

  for (const t of THEME_DATA)
    for (const mode of MODES)
      it(`${t.id} ${mode}: all colour tokens, and only colours; values are the data`, () => {
        const want: Record<string, string> = Object.fromEntries(
          Object.entries(colourTokens(t[mode], mode)).map(([k, v]) => [
            `--ds-color-${k}`,
            v,
          ]),
        );
        for (const k of REQUIRED_COLOURS)
          expect(want[`--ds-color-${k}`], `${t.id} ${mode} ${k}`).toBeTruthy();
        for (const [sel, media] of places(t, mode)) {
          const got = declared(sel, media);
          for (const [k, v] of Object.entries(want))
            expect(got.get(k), `${sel} ${k}`).toBe(norm(v));
          for (const k of got.keys())
            expect(k, `${sel} is a colour block`).toMatch(ALLOWED);
        }
      });

  for (const t of THEME_DATA)
    for (const mode of MODES)
      it(`${t.id} ${mode}: radius and effects are the Terminal layout's, under its root class (CRSP466)`, () => {
        const want: Record<string, string> = {
          ...Object.fromEntries(
            Object.entries(effectTokens(t[mode], mode, t.flat === true)).map(([k, v]) => [
              `--ds-${k}`,
              v,
            ]),
          ),
          '--ds-radius-1': t.radius[0],
          '--ds-radius-2': t.radius[1],
          '--ds-radius-3': t.radius[2],
        };
        for (const [sel, media] of places(t, mode)) {
          const got = declared(sel, media, true);
          for (const [k, v] of Object.entries(want))
            expect(got.get(k), `${sel} ${k}`).toBe(norm(v));
          for (const k of got.keys())
            expect(k, `${sel} is a shape block`).toMatch(SHAPE_ALLOWED);
        }
      });

  for (const t of THEME_DATA)
    for (const mode of MODES)
      it(`${t.id} ${mode}: a sample inside any page keeps its own mode`, () => {
        const got = declared(`:root [data-theme=${mode}][data-theme-id=${idOf(t)}]`, '');
        const want = colourTokens(t[mode], mode);
        for (const [k, v] of Object.entries(want))
          expect(got.get(`--ds-color-${k}`), `${t.id} ${mode} ${k}`).toBe(norm(v));
      });

  for (const t of THEME_DATA)
    for (const mode of MODES)
      it(`${t.id} ${mode}: the old name attribute still selects the same values`, () => {
        for (const [sel, media] of places(t, mode, 'data-theme-name')) {
          const got = declared(sel, media);
          const want = declared(
            sel.replace(/\[data-theme-name=[\w-]+\]/, `[data-theme-id=${idOf(t)}]`),
            media,
          );
          expect([...got]).toEqual([...want]);
        }
      });

  it('the page without a theme is Phosphor, dark and light', () => {
    const def = THEME_DATA.find((t) => t.id === DEFAULT_THEME) as ThemeData;
    const dark = declared(':root', '');
    const light = declared(':root:not([data-theme=dark])', LIGHT_MEDIA);
    const chosen = declared('[data-theme=light]', '');
    for (const [k, v] of Object.entries(colourTokens(def.dark, 'dark')))
      expect(dark.get(`--ds-color-${k}`)).toBe(v);
    for (const [k, v] of Object.entries(colourTokens(def.light, 'light'))) {
      expect(light.get(`--ds-color-${k}`)).toBe(v);
      expect(chosen.get(`--ds-color-${k}`)).toBe(v);
    }
  });
});

describe('contrast in every theme (UX-17)', () => {
  for (const t of THEME_DATA)
    for (const mode of MODES)
      it(`${t.id} ${mode}: text pairs 4.5:1, borders 3:1`, () => {
        const c = colourTokens(t[mode], mode);
        const at = (k: string): string => c[k] as string;
        const text: [string, string][] = [];
        for (const bg of ['page', 'surface', 'selection'])
          text.push(['text', bg], ['text-muted', bg]);
        for (const bg of ['page', 'surface']) text.push(['text-inactive', bg]);
        for (const bg of ['page', 'surface']) text.push(['primary', bg]);
        text.push(['on-primary', 'primary']);
        for (const n of ['done', 'note', 'needs-you', 'problem']) {
          text.push(
            [n, 'page'],
            [n, 'surface'],
            [`on-${n}`, n],
            [`on-${n}-tint`, `${n}-tint`],
            [`on-${n}-tint`, `${n}-bg`],
          );
        }
        for (const [fg, bg] of text)
          expect(ratio(at(fg), at(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
        for (const bg of ['page', 'surface'])
          expect(ratio(at('border'), at(bg)), `border on ${bg}`).toBeGreaterThanOrEqual(
            3,
          );
      });
});

describe('the tone of a pane in every theme (CRSP473, component 8)', () => {
  // A pane with a tone draws its border and its title in the state colour: ok, note, needs and problem are the
  // done, note, needs-you and problem tokens; quiet is the muted text colour. Title text 4.5:1, border 3:1, on the
  // page (the title sits cut into the border) and on the surface (the pane fill).
  const tones: [string, string][] = [
    ['ok', 'done'],
    ['note', 'note'],
    ['needs', 'needs-you'],
    ['problem', 'problem'],
    ['accent', 'accent'],
    ['quiet', 'text-muted'],
  ];
  for (const t of THEME_DATA)
    for (const mode of MODES)
      it(`${t.id} ${mode}: every tone colour reads as title text and as a border`, () => {
        const c = colourTokens(t[mode], mode);
        for (const [tone, token] of tones)
          for (const bg of ['page', 'surface']) {
            expect(
              ratio(c[token] as string, c[bg] as string),
              `${tone} title on ${bg}`,
            ).toBeGreaterThanOrEqual(4.5);
            expect(
              ratio(c[token] as string, c[bg] as string),
              `${tone} border on ${bg}`,
            ).toBeGreaterThanOrEqual(3);
          }
      });
  it('covers the 12 console themes in both modes', () => {
    expect(THEME_DATA.length * MODES.length).toBeGreaterThanOrEqual(12);
  });
});

describe('the text-on-state keys (D156, UX-104)', () => {
  const sets: [string, Palette, Mode][] = [];
  for (const t of THEME_DATA.filter((x) => x.id !== 'terminal'))
    for (const mode of MODES) sets.push([t.id, t[mode], mode]);
  for (const pal of TERMINAL_PALETTES) {
    sets.push([`terminal-${pal}`, TERMINAL[pal], 'dark']);
    sets.push([`terminal-${pal}`, TERMINAL_LIGHT[pal], 'light']);
  }
  it('covers the 12 console themes in both modes', () => {
    expect(sets).toHaveLength(24);
  });
  for (const [id, p, mode] of sets)
    it(`${id} ${mode}: each text-on-state key is 4.5:1 on its fill, and is the token written`, () => {
      const c = colourTokens(p, mode);
      const pairs = [
        ['on-done', p.onok, 'done'],
        ['on-needs-you', p.onwaiting, 'needs-you'],
        ['on-problem', p.onproblem, 'problem'],
        ['on-note', p.onnote, 'note'],
      ] as const;
      for (const [token, key, fill] of pairs) {
        expect(c[token], `${token} comes from the theme key`).toBe(key);
        expect(ratio(key, c[fill] as string), `${key} on ${fill}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });
});

describe('terminal palettes (data-pal)', () => {
  for (const pal of TERMINAL_PALETTES.filter((x) => x !== 'green'))
    for (const mode of MODES)
      it(`${pal} ${mode}: written after the mode rules, tokens only, contrast holds`, () => {
        const palette = mode === 'dark' ? TERMINAL[pal] : TERMINAL_LIGHT[pal];
        const base = `[data-theme-id=terminal-${pal}]`;
        const sels =
          mode === 'dark'
            ? [`:root${base}`, `:root${base}[data-theme=dark]`]
            : [`:root${base}[data-theme=light]`];
        const rule = (sel: string, media: string, shape: boolean): Rule | undefined =>
          (shape ? shapeRules : rules).find(
            (r) =>
              r.media === media &&
              r.selectors.map(ds).includes(shape ? shaped(sel) : sel),
          );
        const found = sels.map((s) => [rule(s, '', false), rule(s, '', true)] as const);
        if (mode === 'light') {
          const s = `:root${base}:not([data-theme=dark])`;
          found.push([rule(s, LIGHT_MEDIA, false), rule(s, LIGHT_MEDIA, true)]);
        }
        const want = colourTokens(palette, mode);
        for (const [r, shape] of found) {
          expect(r, `${pal} ${mode} rule`).toBeTruthy();
          expect(shape, `${pal} ${mode} shape rule`).toBeTruthy();
          for (const [k, v] of Object.entries(want))
            expect(r?.decls.get(`--ds-color-${k}`), k).toBe(norm(v));
          for (const k of r?.decls.keys() ?? []) expect(k).toMatch(ALLOWED);
          for (const [k, v] of Object.entries(lookTokens(palette)))
            expect(shape?.decls.get(`--ds-look-${k}`), k).toBe(norm(v));
          for (const k of shape?.decls.keys() ?? []) expect(k).toMatch(SHAPE_ALLOWED);
        }
        for (const bg of ['page', 'surface', 'selection'])
          for (const fg of ['text', 'text-muted'])
            expect(ratio(want[fg] as string, want[bg] as string)).toBeGreaterThanOrEqual(
              4.5,
            );
        for (const bg of ['page', 'surface'])
          expect(ratio(want.border as string, want[bg] as string)).toBeGreaterThanOrEqual(
            3,
          );
      });

  it('green has its own light form, and a Terminal light page is light', () => {
    const t = THEME_DATA.find((x) => x.id === 'terminal') as ThemeData;
    expect(t.light).toBe(TERMINAL_LIGHT.green);
    for (const pal of TERMINAL_PALETTES) {
      const c = colourTokens(TERMINAL_LIGHT[pal], 'light');
      expect(ratio(c.page as string, '#000000')).toBeGreaterThan(15);
    }
  });
});

describe('btop, Dracula and Mocha: a real light form and the look colours (CRSP397)', () => {
  const NEW = ['btop', 'dracula', 'mocha'] as const;
  it('the dark form has a pure black page; the light form is its own, tinted and light', () => {
    for (const pal of NEW) {
      expect(TERMINAL[pal].page, `${pal} dark page`).toBe('#000000');
      expect(TERMINAL_LIGHT[pal].page, `${pal} light page`).not.toBe('#ffffff');
      expect(ratio(TERMINAL_LIGHT[pal].page, '#000000')).toBeGreaterThan(12);
      for (const old of ['green', 'amber', 'ice'] as const)
        expect(TERMINAL_LIGHT[pal]).not.toBe(TERMINAL_LIGHT[old]);
    }
  });
  for (const pal of NEW)
    for (const mode of MODES) {
      const p = mode === 'dark' ? TERMINAL[pal] : TERMINAL_LIGHT[pal];
      it(`${pal} ${mode}: every colour pair of the palette and of its look tokens meets the rule`, () => {
        const c = colourTokens(p, mode);
        const l = lookTokens(p);
        const page = c.page as string;
        const surface = c.surface as string;
        for (const bg of [page, surface]) {
          for (const k of ['text', 'text-muted', 'done', 'note', 'needs-you', 'problem'])
            expect(ratio(c[k] as string, bg), `${k} on ${bg}`).toBeGreaterThanOrEqual(
              4.5,
            );
          // Text colours of the look: titles, the highlight (key hints), money and the gradient as text.
          for (const k of [
            'title',
            'hi',
            'money',
            'grad-end-text',
            'grad-start',
            'grad-mid',
          ])
            expect(
              ratio(l[k] as string, bg),
              `look ${k} on ${bg}`,
            ).toBeGreaterThanOrEqual(4.5);
          // The pane outlines are borders and the gradient fills graphics: 3:1.
          for (const k of ['box-1', 'box-2', 'box-3', 'box-4', 'grad-end'])
            expect(
              ratio(l[k] as string, bg),
              `look ${k} on ${bg}`,
            ).toBeGreaterThanOrEqual(3);
          // A lowlit zero carries nothing but "nothing": the one 3:1 exception (UX-96).
          expect(ratio(l.low as string, bg), `look low on ${bg}`).toBeGreaterThanOrEqual(
            3,
          );
        }
        expect(
          ratio(l.title as string, c.selection as string),
          'look title on selection',
        ).toBeGreaterThanOrEqual(4.5);
        // The highlight is an edge on a selected row (3:1); as text it sits on the page and the surface only.
        expect(
          ratio(l.hi as string, c.selection as string),
          'look hi on selection',
        ).toBeGreaterThanOrEqual(3);
        // A percent runs along the gradient: every step of it is text on the surface, 4.5:1.
        const [a, b] = [l['grad-start'] as string, l['grad-mid'] as string];
        const end = l['grad-end-text'] as string;
        for (let t = 0; t <= 1.0001; t += 0.1) {
          expect(
            ratio(mix(a, b, t), surface),
            `grad ${t.toFixed(1)}`,
          ).toBeGreaterThanOrEqual(4.5);
          expect(
            ratio(mix(b, end, t), surface),
            `grad ${(1 + t).toFixed(1)}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
});

describe('the Terminal layout carries the shape (CRSP466)', () => {
  const read = (rel: string): string =>
    readFileSync(new URL(`../../${rel}`, import.meta.url), 'utf8');
  it('the console page root has the layout class, and ui.css loads the layout CSS after the tokens', () => {
    expect(read('apps/controller-console/index.html')).toMatch(
      /<html[^>]*class="layout-terminal"/,
    );
    expect(read('apps/web/scripts/build.ts')).toMatch(
      /<html[^']*class="layout-terminal"/,
    );
    const ui = read('packages/ui/src/ui.css');
    expect(ui.indexOf("'./layouts/current/current.css'")).toBeGreaterThan(
      ui.indexOf("'./tokens.css'"),
    );
  });
  it('no theme block of tokens.css sets a shape token', () => {
    expect(css).not.toMatch(
      /--ds-(radius-[123]|glow-focus|scanline-focus|shadow-[23]|look-)/,
    );
  });
  it('every shape rule sits under the layout root class', () => {
    for (const r of shapeRules)
      for (const s of r.selectors) expect(s, s).toMatch(/\.layout-terminal/);
  });
});
