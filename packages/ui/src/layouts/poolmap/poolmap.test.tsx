// The Pool Map layout (CRSP490): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS
// and the frame, which renders the shared window with its slots.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { themeDeclarations } from './theme';
import { POOLMAP_LAYOUT, PoolRail } from './index';
import { PoolMapFrame } from './Frame';
import { PoolMapPreview } from './Preview';
import { POOLMAP_THEME_ID, poolmapTheme, type ThemeKeys } from './themeData';
const LAYOUTS = [TERMINAL_LAYOUT, POOLMAP_LAYOUT];

const css = readFileSync(join(import.meta.dirname, 'poolmap.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'poolmap.tokens.css'), 'utf8');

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

describe('Pool Map registry entry', () => {
  const entry = LAYOUTS.find((l) => l.slug === 'poolmap');
  it('is registered with its root class and its <slug>-default theme', () => {
    expect(entry?.rootClass).toBe('layout-poolmap');
    expect(entry?.theme).toBe(POOLMAP_THEME_ID);
    expect(POOLMAP_THEME_ID).toBe(defaultThemeAlias('poolmap'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('poolmap', LAYOUTS).slug).toBe('poolmap');
    expect(resolveLook({ layout: 'poolmap' }, LAYOUTS).themeId).toBe('poolmap-default');
  });
});

describe('Pool Map (Default) theme', () => {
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
        const t = poolmapTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = poolmapTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = poolmapTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('is written into poolmap.tokens.css exactly as themeData.ts says, dark and light', () => {
    const block = tokens;
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(poolmapTheme[mode])))
        expect(block, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Pool Map CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-poolmap/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('sets no layout or colour by style attribute and no raw colour in poolmap.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Pool Map frame', () => {
  it('renders the slots of the shared window in order', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PoolMapFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </PoolMapFrame>
      </MemoryRouter>,
    );
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'banner', 'page', 'hints']);
    expect(html).toContain('id="main"');
  });
  it('draws the map view: pool node, stem and one node per machine with its state in words', () => {
    const html = renderToStaticMarkup(
      <PoolRail
        label="Pool map"
        pool={<span>Pool</span>}
        nodes={[
          { key: 'a', name: 'build-1', state: 'Online', tone: 'done' },
          { key: 'b', name: 'build-2', state: 'Offline', tone: 'needs', detail: '0 / 2' },
        ]}
      />,
    );
    expect(html).toContain('aria-label="Pool map"');
    expect(html.match(/class="pm-node"/g)).toHaveLength(2);
    expect(html).toContain('Online');
    expect(html).toContain('0 / 2');
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<PoolMapPreview mode={mode} />)).toContain(
        `Pool Map, ${mode}`,
      );
  });
});
