// The Sheet layout (CRSP486): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS,
// the column planner and the frame, which renders the shared window with the rail menu, the bar, the ruler and the
// row numbers around the page of every route.
import { cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { layoutScope, topLevelParts } from '../../testing/layoutScope';
import { afterEach, describe, expect, it } from 'vitest';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { SHEET_LAYOUT } from './index';
import { SheetPreview } from './Preview';
import { letter, readout, rowsOf, tracksFor, trackAt } from './grid';
import {
  SHEET_THEME_ID,
  sheetTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

afterEach(cleanup);

const css = readFileSync(join(import.meta.dirname, 'sheet.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'sheet.tokens.css'), 'utf8');
const LIST = [TERMINAL_LAYOUT, SHEET_LAYOUT];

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

describe('Sheet registry entry', () => {
  it('has its slug, root class and <slug>-default theme', () => {
    expect(SHEET_LAYOUT.slug).toBe('sheet');
    expect(SHEET_LAYOUT.rootClass).toBe('layout-sheet');
    expect(SHEET_LAYOUT.theme).toBe(SHEET_THEME_ID);
    expect(SHEET_THEME_ID).toBe(defaultThemeAlias('sheet'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('sheet', LIST).slug).toBe('sheet');
    expect(resolveLook({ layout: 'sheet' }, LIST).themeId).toBe('sheet-default');
  });
});

describe('Sheet (Default) theme', () => {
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
        const t = sheetTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = sheetTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = sheetTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('is written into sheet.tokens.css exactly as themeData.ts says, dark and light', () => {
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(sheetTheme[mode])))
        expect(tokens, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Sheet CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of topLevelParts(sel))
        expect(part.trim(), part).toMatch(layoutScope('sheet'));
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('holds no raw colour and no pixel type size in sheet.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/font-size:\s*[\d.]+px/);
  });
});

describe('Sheet column planner', () => {
  it('fits 2, 6, 8, 12, 14 and 16 tracks to the window width', () => {
    expect([360, 393, 768, 1024, 1300, 1600, 1920].map(tracksFor)).toEqual([
      2, 2, 6, 8, 12, 14, 16,
    ]);
  });
  it('builds column letters at run time', () => {
    expect([0, 1, 11].map(letter)).toEqual([
      String.fromCharCode(65),
      String.fromCharCode(66),
      String.fromCharCode(76),
    ]);
  });
  it('puts a position in a track and keeps it inside the grid', () => {
    expect(trackAt(0, 0, 1200, 12)).toBe(0);
    expect(trackAt(650, 0, 1200, 12)).toBe(6);
    expect(trackAt(5000, 0, 1200, 12)).toBe(11);
    expect(trackAt(-5, 0, 1200, 12)).toBe(0);
    expect(trackAt(10, 0, 0, 12)).toBe(0);
  });
  it('takes the blocks of a page as rows, through single wrappers', () => {
    const host = document.createElement('div');
    host.innerHTML = '<div><section></section><section></section><p></p></div>';
    expect(rowsOf(host).map((e) => e.tagName)).toEqual(['SECTION', 'SECTION', 'P']);
  });
  it('reads a field value or an accessible name for the bar', () => {
    const input = document.createElement('input');
    input.value = 'abc';
    expect(readout(input)).toBe('abc');
    const b = document.createElement('button');
    b.textContent = '  Add   a machine ';
    expect(readout(b)).toBe('Add a machine');
    b.setAttribute('aria-label', 'Named');
    expect(readout(b)).toBe('Named');
  });
});

describe('Sheet preview', () => {
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<SheetPreview mode={mode} />)).toContain(
        `Sheet, ${mode}`,
      );
  });
});
