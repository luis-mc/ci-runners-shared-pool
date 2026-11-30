// The Phosphor layout (CRSP482): the layout entry, the default theme (data, CSS and contrast), the scope of the CSS
// and the frame, which renders the shared window with its slots. The layout is registered at the join, so the tests
// build the list themselves.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { Pane } from '../../components/Pane';
import { StatTile } from '../../components/StatTile';
import { KeyHints } from '../../components/KeyHints';
import { PHOSPHOR_LAYOUT, PhosphorFrame, PhosphorPreview } from './index';
import {
  PHOSPHOR_THEME_ID,
  phosphorTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'phosphor.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'phosphor.tokens.css'), 'utf8');
const list = [TERMINAL_LAYOUT, PHOSPHOR_LAYOUT];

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

describe('Phosphor layout entry', () => {
  it('has its slug, root class and <slug>-default theme', () => {
    expect(PHOSPHOR_LAYOUT.slug).toBe('phosphor');
    expect(PHOSPHOR_LAYOUT.rootClass).toBe('layout-phosphor');
    expect(PHOSPHOR_LAYOUT.theme).toBe(PHOSPHOR_THEME_ID);
    expect(PHOSPHOR_THEME_ID).toBe(defaultThemeAlias('phosphor'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('phosphor', list).slug).toBe('phosphor');
    expect(resolveLook({ layout: 'phosphor' }, list).themeId).toBe('phosphor-default');
  });
});

describe('Phosphor (Default) theme', () => {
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
        const t = phosphorTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = phosphorTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = phosphorTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: the inverse title bar (page on text) and the border are readable`, () => {
      const t = phosphorTheme[mode];
      expect(ratio(t.text, t['bg-0'])).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['bg-0'], t.border)).toBeGreaterThanOrEqual(3);
    });
  }
  it('is written into phosphor.tokens.css exactly as themeData.ts says, dark and light', () => {
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(phosphorTheme[mode])))
        expect(tokens, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Phosphor CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@') && !/^(from|to|50%)$/.test(s));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-phosphor/);
  });
  it('has its own reduced motion block (UX-106) that stops the caret and the band', () => {
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(block).toContain('animation: none');
    expect(block).toContain('body::after');
  });
  it('writes no raw colour in phosphor.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Phosphor frame', () => {
  it('renders the slots of the shared window in order', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PhosphorFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </PhosphorFrame>
      </MemoryRouter>,
    );
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'banner', 'page', 'hints']);
    expect(html).toContain('id="main"');
  });
  it('holds the shared parts: a pane with a numbered title, a tile and the key hints', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PhosphorFrame
          header={<header />}
          menu={<nav />}
          hints={<KeyHints items={[{ keys: '?', does: 'Help' }]} />}
        >
          <Pane title="Jobs" number={1} tone="needs">
            <StatTile label="Waiting" value="3" tone="warn" />
          </Pane>
        </PhosphorFrame>
      </MemoryRouter>,
    );
    expect(html).toContain('class="ds-pane"');
    expect(html).toContain('data-tone="needs"');
    expect(html).toContain('class="ds-stat"');
    expect(html).toContain('ds-keyhints');
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<PhosphorPreview mode={mode} />)).toContain(
        `Phosphor, ${mode}`,
      );
  });
});
