/**
 * LOOK344 (port of LOOK303, LOOK315, LOOK319, LOOK320, LOOK279): the state colours, the Radar's motion tokens and the
 * frame width, in the theme data and in the token CSS (design system tokens.md, State colours and Motion).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TERMINAL, TERMINAL_LIGHT, THEME_DATA, type Palette } from './themes.data.ts';
import { colourTokens, hueGap, NEUTRAL_RATIO, neutralGrey, ratio } from './themes.ts';

const css = readFileSync(
  new URL('../../packages/ui/src/tokens.css', import.meta.url),
  'utf8',
).replace(/\/\*[\s\S]*?\*\//g, '');

const MODES = ['dark', 'light'] as const;
const palettes: { name: string; mode: (typeof MODES)[number]; p: Palette }[] = [
  ...THEME_DATA.flatMap((t) => MODES.map((mode) => ({ name: t.id, mode, p: t[mode] }))),
  ...Object.keys(TERMINAL).flatMap((k) =>
    MODES.map((mode) => ({
      name: `terminal-${k}`,
      mode,
      p: (mode === 'dark' ? TERMINAL : TERMINAL_LIGHT)[k as keyof typeof TERMINAL],
    })),
  ),
];

describe('state colours (LOOK303, D531)', () => {
  it('every palette has a running colour', () => {
    for (const { name, mode, p } of palettes)
      expect(p.running, `${name} ${mode}`).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('a single-colour palette runs in its accent colour and is told by a stripe; the others run in a colour other than done', () => {
    for (const { name, mode, p } of palettes) {
      if (p.stripe) expect(p.running, `${name} ${mode}`).toBe(p.primary);
      else expect(p.running, `${name} ${mode}`).not.toBe(p.done);
    }
    const stripes = new Set(palettes.filter((x) => x.p.stripe).map((x) => x.name));
    expect([...stripes].sort()).toEqual([
      'phosphor',
      'terminal',
      'terminal-amber',
      'terminal-btop',
      'terminal-green',
      'terminal-ice',
    ]);
  });

  it('running is readable on the page and its text is readable on its fill (4.5:1)', () => {
    for (const { name, mode, p } of palettes) {
      const t = colourTokens(p, mode);
      expect(
        ratio(t.running as string, p.page),
        `${name} ${mode} running`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        ratio(t['on-running'] as string, t.running as string),
        `${name} ${mode} on-running`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        ratio(t['on-running-tint'] as string, t['running-tint'] as string),
        `${name} ${mode} tint`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(t['running-bg']).toBe(t['running-tint']);
    }
  });

  it('neutral is a pure grey that reads 4.65:1 on the page and on the surface, the dimmest that does', () => {
    for (const { name, mode, p } of palettes) {
      const n = colourTokens(p, mode).neutral as string;
      expect(n, `${name} ${mode}`).toMatch(/^#([0-9a-f]{2})\1\1$/);
      expect(ratio(n, p.page), `${name} ${mode} page`).toBeGreaterThanOrEqual(
        NEUTRAL_RATIO,
      );
      expect(ratio(n, p.surface), `${name} ${mode} surface`).toBeGreaterThanOrEqual(
        NEUTRAL_RATIO,
      );
      expect(n).toBe(neutralGrey(p.page, p.surface, mode));
    }
  });

  it('the stripe colours are set in a single-colour look only; failed is hatched only where it is near done or waiting', () => {
    for (const { name, mode, p } of palettes) {
      const t = colourTokens(p, mode);
      if (!p.stripe) {
        expect(t['running-alt'], `${name} ${mode}`).toBe('initial');
        expect(t['problem-alt'], `${name} ${mode}`).toBe('initial');
        continue;
      }
      expect(t['running-alt'], `${name} ${mode}`).toMatch(/^#[0-9a-f]{6}$/);
      const near = hueGap(p.problem, p.done) <= 40 || hueGap(p.problem, p.needs) <= 40;
      if (near) expect(t['problem-alt'], `${name} ${mode}`).toMatch(/^#[0-9a-f]{6}$/);
      else expect(t['problem-alt'], `${name} ${mode}`).toBe('initial');
    }
  });

  it('failed is hatched in Phosphor, Terminal Amber and Terminal btop, and in no other palette (LOOK309)', () => {
    const hatched = new Set(
      palettes
        .filter((x) => colourTokens(x.p, x.mode)['problem-alt'] !== 'initial')
        .map((x) => x.name),
    );
    expect([...hatched].sort()).toEqual(['phosphor', 'terminal-amber', 'terminal-btop']);
  });

  it('hueGap is the shortest way round the circle', () => {
    expect(hueGap('#ff0000', '#ff0000')).toBe(0);
    expect(hueGap('#ff0000', '#00ffff')).toBe(180);
    expect(hueGap('#ff0010', '#ff1000')).toBeLessThan(10);
  });

  it('the token CSS declares every state token in the default theme', () => {
    for (const k of [
      'running',
      'running-bg',
      'on-running',
      'running-tint',
      'on-running-tint',
      'neutral',
      'running-alt',
      'problem-alt',
    ])
      expect(css, k).toContain(`--ds-color-${k}:`);
  });
});

describe('motion tokens of the Radar (LOOK315, LOOK319, LOOK320)', () => {
  const root = css.slice(
    css.indexOf(':root {'),
    css.indexOf('}', css.indexOf(':root {')),
  );
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
  const value = (name: string): string | undefined =>
    new RegExp(`--ds-${name}:\\s*([^;]+);`).exec(root)?.[1]?.trim();

  it('has the travel, sweep, trail, blip and pulse durations and the two done durations', () => {
    expect(value('duration-travel')).toBe('5000ms');
    expect(value('duration-sweep')).toBe('12000ms');
    expect(value('duration-trail')).toBe('20000ms');
    expect(value('duration-blip')).toBe('3000ms');
    expect(value('duration-pulse')).toBe('4000ms');
    expect(value('duration-done')).toBe('180000ms');
    expect(value('duration-done-failed')).toBe('600000ms');
  });

  it('has the dash pattern of a dotted, subtle line', () => {
    expect(value('dash-dotted')).toBe('1 5');
  });

  it('stills the motion under reduced motion, but keeps how long a finished job stays (the mark is steady, it does not fade)', () => {
    for (const k of ['travel', 'sweep', 'trail', 'blip', 'pulse'])
      expect(reduced, k).toMatch(new RegExp(`--ds-duration-${k}:\\s*0ms;`));
    expect(reduced).not.toMatch(/--ds-duration-done(-failed)?:/);
  });
});

describe('frame width (LOOK279)', () => {
  it('the wide frame fills the window', () => {
    expect(css).toMatch(/--ds-frame-wide:\s*100%;/);
    expect(css).not.toContain('96rem');
  });
});
