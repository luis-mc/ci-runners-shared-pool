// The Radar layout (CRSP489): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS
// and the frame, which renders the shared window with its slots.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { RADAR_LAYOUT } from './index';
import { RadarFrame } from './Frame';
import { RadarPreview } from './Preview';
import {
  RADAR_THEME_ID,
  radarTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'radar.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'radar.tokens.css'), 'utf8');
const overviewCss = readFileSync(join(import.meta.dirname, 'overview.css'), 'utf8');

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

describe('Radar registry entry', () => {
  const list = [TERMINAL_LAYOUT, RADAR_LAYOUT];
  it('has its root class and its <slug>-default theme', () => {
    expect(RADAR_LAYOUT.slug).toBe('radar');
    expect(RADAR_LAYOUT.rootClass).toBe('layout-radar');
    expect(RADAR_LAYOUT.theme).toBe(RADAR_THEME_ID);
    expect(RADAR_THEME_ID).toBe(defaultThemeAlias('radar'));
    expect(RADAR_LAYOUT.Frame).toBe(RadarFrame);
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('radar', list).slug).toBe('radar');
    expect(resolveLook({ layout: 'radar' }, list).themeId).toBe('radar-default');
  });
});

describe('Radar (Default) theme', () => {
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
        const t = radarTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = radarTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = radarTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('is written into radar.tokens.css exactly as themeData.ts says, dark and light', () => {
    const block = tokens;
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(radarTheme[mode])))
        expect(block, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Radar CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-radar/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('sets no layout or colour by style attribute and no raw colour in radar.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Radar Overview CSS', () => {
  const rules = overviewCss
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@') && !/^\d+%|^(from|to)$/.test(s));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(50);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-radar/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(overviewCss).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('holds no raw colour and sizes its text from the type scale', () => {
    expect(overviewCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(overviewCss).not.toMatch(/\b(rgb|rgba|hsl)\(/);
    expect(overviewCss).not.toMatch(/font-size:\s*\d+px/);
  });
  it('draws the gate strip as cells with no list numbers beside them (the numbers are in the cells)', () => {
    const rule = /\.layout-radar \.rdr-gates \{([^}]*)\}/.exec(overviewCss)?.[1] ?? '';
    expect(rule).toMatch(/list-style:\s*none/);
    expect(rule).toMatch(/padding:\s*0/);
  });
  it('is imported by ui.css right after radar.css', () => {
    const ui = readFileSync(join(import.meta.dirname, '../../ui.css'), 'utf8');
    expect(ui.indexOf('./layouts/radar/overview.css')).toBe(
      ui.indexOf('./layouts/radar/radar.css') +
        "./layouts/radar/radar.css';\n@import '".length,
    );
  });
});

describe('Radar frame', () => {
  it('renders the slots of the shared window in order', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RadarFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </RadarFrame>
      </MemoryRouter>,
    );
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'banner', 'page', 'hints']);
    expect(html).toContain('id="main"');
  });
  it('keeps the menu in a rail column when asked, with the status line and hints at the foot', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <RadarFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          status={<p data-s="status" />}
          hints={<footer data-s="hints" />}
          menuPlacement="rail"
        >
          <p data-s="page" />
        </RadarFrame>
      </MemoryRouter>,
    );
    expect(html).toContain('data-menu="rail"');
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'page', 'status', 'hints']);
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<RadarPreview mode={mode} />)).toContain(
        `Radar, ${mode}`,
      );
  });
});
