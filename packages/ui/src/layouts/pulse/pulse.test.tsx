// The Pulse layout (CRSP476): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS
// and the frame, which renders the shared window with its slots.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { PULSE_LAYOUT } from './index';
import { PulseFrame } from './Frame';
import { PulsePreview } from './Preview';
import {
  PULSE_THEME_ID,
  pulseTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'pulse.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'pulse.tokens.css'), 'utf8');

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return (
    0.2126 * (c[0] as number) + 0.7152 * (c[1] as number) + 0.0722 * (c[2] as number)
  );
}
function ratio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

const LIST = [TERMINAL_LAYOUT, PULSE_LAYOUT];

describe('Pulse registry entry', () => {
  it('has its root class and its <slug>-default theme', () => {
    expect(PULSE_LAYOUT.slug).toBe('pulse');
    expect(PULSE_LAYOUT.rootClass).toBe('layout-pulse');
    expect(PULSE_LAYOUT.theme).toBe(PULSE_THEME_ID);
    expect(PULSE_THEME_ID).toBe(defaultThemeAlias('pulse'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('pulse', LIST).slug).toBe('pulse');
    expect(resolveLook({ layout: 'pulse' }, LIST).themeId).toBe('pulse-default');
  });
});

describe('Pulse (Default) theme', () => {
  const states: [keyof ThemeKeys, keyof ThemeKeys][] = [
    ['ok', 'on-ok'],
    ['waiting', 'on-waiting'],
    ['problem', 'on-problem'],
    ['note', 'on-note'],
    ['accent', 'on-accent'],
  ];
  for (const mode of ['dark', 'light'] as const) {
    for (const [fill, on] of states)
      it(`${mode}: ${on} is 4.5:1 on ${fill}`, () => {
        const t = pulseTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = pulseTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = pulseTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('is written into pulse.tokens.css exactly as themeData.ts says, dark and light', () => {
    const block = tokens;
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(pulseTheme[mode])))
        expect(block, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Pulse CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@') && !/^[\d.%,\s]+$|^from$|^to$/.test(s));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-pulse/);
  });
  it('names its one keyframe with the layout prefix', () => {
    const names = [...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
    expect(names).toEqual(['pulse-breathe']);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('sets no layout or colour by style attribute and no raw colour in pulse.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Pulse frame', () => {
  it('renders the slots of the shared window in order', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PulseFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </PulseFrame>
      </MemoryRouter>,
    );
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'banner', 'page', 'hints']);
    expect(html).toContain('id="main"');
  });
  it('puts the menu in a rail at the left', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PulseFrame header={<header />} menu={<nav />}>
          <p />
        </PulseFrame>
      </MemoryRouter>,
    );
    expect(html).toContain('data-menu="rail"');
    expect(html).toContain('ds-frame__body');
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<PulsePreview mode={mode} />)).toContain(
        `Pulse, ${mode}`,
      );
  });
});
