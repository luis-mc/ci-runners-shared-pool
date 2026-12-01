// The Neon layout (CRSP477): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS,
// the motion rules and the frame, which renders the shared window with the content of every kind of page.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from '../../components/Button';
import { KeyHints } from '../../components/KeyHints';
import { NeedsYou } from '../../components/NeedsYou';
import { Pane } from '../../components/Pane';
import { StatTile } from '../../components/StatTile';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { NEON_LAYOUT, NeonFrame, NeonPreview } from './index';
import { NEON_THEME_ID, neonTheme, themeDeclarations, type ThemeKeys } from './themeData';

afterEach(cleanup);

const css = readFileSync(join(import.meta.dirname, 'neon.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'neon.tokens.css'), 'utf8');
const LIST = [TERMINAL_LAYOUT, NEON_LAYOUT];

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

describe('Neon registry entry', () => {
  it('has its root class and its <slug>-default theme', () => {
    expect(NEON_LAYOUT.slug).toBe('neon');
    expect(NEON_LAYOUT.rootClass).toBe('layout-neon');
    expect(NEON_LAYOUT.theme).toBe(NEON_THEME_ID);
    expect(NEON_THEME_ID).toBe(defaultThemeAlias('neon'));
    expect(NEON_LAYOUT.Frame).toBe(NeonFrame);
    expect(NEON_LAYOUT.Preview).toBe(NeonPreview);
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('neon', LIST).slug).toBe('neon');
    expect(resolveLook({ layout: 'neon' }, LIST).themeId).toBe('neon-default');
  });
});

describe('Neon (Default) theme', () => {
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
        const t = neonTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page, the surface and the row fill`, () => {
      const t = neonTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: the three tube stops are 4.5:1 on the page and the surface`, () => {
      const t = neonTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const stop of [t.accent, t.info, t.note])
          expect(ratio(bg, stop)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = neonTheme[mode];
      for (const k of ['ok', 'waiting', 'problem', 'note'] as const)
        expect(ratio(t[`${k}-bg`], t[k])).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: the border and the focus ring are 3:1 on the page`, () => {
      const t = neonTheme[mode];
      expect(ratio(t['bg-0'], t.border)).toBeGreaterThanOrEqual(3);
      expect(ratio(t['bg-0'], t.focus)).toBeGreaterThanOrEqual(3);
    });
  }
  it('is written into neon.tokens.css exactly as themeData.ts says, dark and light', () => {
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(neonTheme[mode])))
        expect(tokens, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Neon CSS', () => {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const noKeyframes = plain.replace(
    /@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g,
    '',
  );
  const rules = (noKeyframes + tokens.replace(/\/\*[\s\S]*?\*\//g, ''))
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(40);
    for (const sel of rules)
      for (const part of sel.split(',')) expect(part.trim(), part).toMatch(/layout-neon/);
  });
  it('has its own reduced motion block (UX-106) that stops animation and the horizon light', () => {
    const block = plain.slice(plain.indexOf('@media (prefers-reduced-motion: reduce)'));
    expect(block).toContain('animation: none !important');
    expect(block).toContain('transition: none !important');
    expect(block).toContain('.ds-header::before');
  });
  it('has a forced-colours block', () => {
    expect(css).toContain('@media (forced-colors: active)');
  });
  it('holds no raw colour', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(?:rgb|hsl)a?\(/);
  });
  it('strikes the title in at most 500 ms (D157)', () => {
    const m = /animation: nn-strike (\d+)ms/.exec(css);
    expect(Number(m?.[1])).toBeLessThanOrEqual(500);
  });
  it('loops only opacity and transform (the motion budget)', () => {
    for (const kf of plain.matchAll(
      /@keyframes (nn-[\w-]+) \{((?:[^{}]*\{[^{}]*\})*[^{}]*)\}/g,
    )) {
      const props = [...(kf[2] ?? '').matchAll(/([a-z-]+):/g)].map((p) => p[1]);
      for (const p of props) expect(['opacity', 'transform'], kf[1]).toContain(p);
    }
    for (const m of plain.matchAll(/animation: ([\w-]+) (\d+)ms[^;]*infinite/g))
      expect(Number(m[2]), m[1]).toBeGreaterThanOrEqual(1000);
  });
  it('sets no layout or colour by style attribute in its parts', () => {
    const src = ['Frame.tsx', 'Preview.tsx']
      .map((f) => readFileSync(join(import.meta.dirname, f), 'utf8'))
      .join('');
    expect(src).not.toMatch(/style=\{/);
  });
});

const wrap = (n: React.ReactNode) => <MemoryRouter>{n}</MemoryRouter>;

describe('Neon frame', () => {
  it('renders the slots of the shared window in order', () => {
    const html = renderToStaticMarkup(
      wrap(
        <NeonFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </NeonFrame>,
      ),
    );
    expect([...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1])).toEqual([
      'header',
      'menu',
      'banner',
      'page',
      'hints',
    ]);
    expect(html).toContain('id="main"');
  });

  const pages: Record<string, React.ReactNode> = {
    'overview: tiles, needs you, panes': (
      <>
        <NeedsYou
          items={[{ id: 'a', tone: 'needs-you', text: 'build-linux-03 is offline' }]}
        />
        <div className="ds-stat-grid">
          <StatTile label="Running" value="8" tone="ok" glyph />
          <StatTile label="Queued" value="11" tone="warn" glyph />
          <StatTile label="No runner fits" value="5" tone="problem" glyph />
        </div>
        <Pane title="Machines" count={5}>
          <p>body</p>
        </Pane>
      </>
    ),
    'jobs: a table in a pane': (
      <Pane title="Jobs">
        <table className="ds-table">
          <thead>
            <tr>
              <th>Job</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>unit</td>
            </tr>
          </tbody>
        </table>
      </Pane>
    ),
    'wizard: a primary button': (
      <Pane title="Add a machine">
        <Button kind="primary" onPress={() => {}}>
          Next
        </Button>
      </Pane>
    ),
  };
  for (const [name, content] of Object.entries(pages))
    it(`renders ${name} inside the frame with the shared parts`, () => {
      const { container } = render(
        wrap(
          <NeonFrame header={<header>h</header>} menu={<nav>m</nav>} hints={<KeyHints />}>
            {content}
          </NeonFrame>,
        ),
      );
      expect(container.querySelector('main#main')).not.toBeNull();
      expect(
        container.querySelector('main#main .ds-pane, main#main .ds-needsyou'),
      ).not.toBeNull();
    });

  it('draws a preview in both modes, in its own colours', () => {
    for (const mode of ['dark', 'light'] as const) {
      const html = renderToStaticMarkup(<NeonPreview mode={mode} />);
      expect(html).toContain(`Neon, ${mode}`);
      expect(html).toContain(neonTheme[mode].accent);
    }
  });
});
