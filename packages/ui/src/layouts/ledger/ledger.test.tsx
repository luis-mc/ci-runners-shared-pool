// The Ledger layout (CRSP487): its registry entry, the default theme (data, CSS and contrast), the scope of the CSS and
// the frame, which renders the shared window with its slots.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { Pane } from '../../components/Pane';
import { TopMenu } from '../../components/Shell';
import {
  LEDGER_LAYOUT,
  LEDGER_THEME_ID,
  LedgerFrame,
  LedgerPreview,
  ledgerTheme,
  themeDeclarations,
} from './index';
import type { ThemeKeys } from './themeData';

const css = readFileSync(join(import.meta.dirname, 'ledger.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'ledger.tokens.css'), 'utf8');
const layouts = [TERMINAL_LAYOUT, LEDGER_LAYOUT];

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

describe('Ledger registry entry', () => {
  it('has its root class and its <slug>-default theme', () => {
    expect(LEDGER_LAYOUT.slug).toBe('ledger');
    expect(LEDGER_LAYOUT.rootClass).toBe('layout-ledger');
    expect(LEDGER_LAYOUT.theme).toBe(LEDGER_THEME_ID);
    expect(LEDGER_THEME_ID).toBe(defaultThemeAlias('ledger'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('ledger', layouts).slug).toBe('ledger');
    expect(resolveLook({ layout: 'ledger' }, layouts).themeId).toBe('ledger-default');
  });
});

describe('Ledger (Default) theme', () => {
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
        const t = ledgerTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the counter, the paper and the head`, () => {
      const t = ledgerTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1'], t['bg-2']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint and on the paper`, () => {
      const t = ledgerTheme[mode];
      for (const k of ['ok', 'waiting', 'problem', 'note'] as const) {
        expect(ratio(t[`${k}-bg`], t[k]), k).toBeGreaterThanOrEqual(4.5);
        expect(ratio(t['bg-1'], t[k]), `${k} on paper`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
  it('is written into ledger.tokens.css exactly as themeData.ts says, dark and light', () => {
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(ledgerTheme[mode])))
        expect(tokens, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Ledger CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@') && !/^(from|to|\d+%)$/.test(s));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-ledger/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('holds no raw colour', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
  it('sizes its type in the scale, so the Text size choice moves it (UX-111)', () => {
    expect(css).not.toMatch(/font-size:\s*[\d.]+(px|rem)/);
  });
});

describe('Ledger frame', () => {
  it('renders the slots of the shared window in order', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <LedgerFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </LedgerFrame>
      </MemoryRouter>,
    );
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'banner', 'page', 'hints']);
    expect(html).toContain('id="main"');
  });
  it('holds the shared parts a route is made of: the menu in both places and panes of every tone', () => {
    const items = [
      { to: '/', label: 'Overview', end: true },
      { to: '/setup', label: 'Setup' },
    ];
    for (const placement of ['top', 'rail'] as const) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <LedgerFrame
            menuPlacement={placement}
            menu={<TopMenu items={items} placement={placement} />}
            header={<header />}
          >
            {(['ok', 'note', 'needs', 'problem', 'accent', 'quiet'] as const).map(
              (tone) => (
                <Pane key={tone} title={tone} tone={tone}>
                  <p>{tone}</p>
                </Pane>
              ),
            )}
          </LedgerFrame>
        </MemoryRouter>,
      );
      expect(html).toContain('Overview');
      expect(html.match(/class="ds-pane"/g)).toHaveLength(6);
      expect(html).toContain('data-tone="problem"');
    }
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<LedgerPreview mode={mode} />)).toContain(
        `Ledger, ${mode}`,
      );
  });
});
