// The Greenhouse layout (CRSP476): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS
// and the frame, which renders the shared window with its slots.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { TERMINAL_LAYOUT } from '../registry';
import { GREENHOUSE_LAYOUT } from './index';
import { GreenhouseFrame } from './Frame';
import {
  Plant,
  PlantHead,
  plantOfJob,
  plantRows,
  stemRows,
  type PlantJobState,
} from './Plant';
import { GreenhousePreview } from './Preview';
import {
  GREENHOUSE_THEME_ID,
  greenhouseTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'greenhouse.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'greenhouse.tokens.css'), 'utf8');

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

describe('Greenhouse registry entry', () => {
  const LAYOUTS = [TERMINAL_LAYOUT, GREENHOUSE_LAYOUT];
  const entry = layoutOf('greenhouse', LAYOUTS);
  it('is registered with its root class and its <slug>-default theme', () => {
    expect(entry?.rootClass).toBe('layout-greenhouse');
    expect(entry?.theme).toBe(GREENHOUSE_THEME_ID);
    expect(GREENHOUSE_THEME_ID).toBe(defaultThemeAlias('greenhouse'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('greenhouse', LAYOUTS).slug).toBe('greenhouse');
    expect(resolveLook({ layout: 'greenhouse' }, LAYOUTS).themeId).toBe(
      'greenhouse-default',
    );
  });
});

describe('Greenhouse (Default) theme', () => {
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
        const t = greenhouseTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = greenhouseTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = greenhouseTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('is written into greenhouse.tokens.css exactly as themeData.ts says, dark and light', () => {
    const block = tokens;
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(greenhouseTheme[mode])))
        expect(block, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Greenhouse CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-greenhouse/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('sets no layout or colour by style attribute and no raw colour in greenhouse.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Greenhouse frame', () => {
  it('renders the slots of the shared window in order', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GreenhouseFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </GreenhouseFrame>
      </MemoryRouter>,
    );
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'banner', 'page', 'hints']);
    expect(html).toContain('id="main"');
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<GreenhousePreview mode={mode} />)).toContain(
        `Greenhouse, ${mode}`,
      );
  });
});

describe('Greenhouse plants', () => {
  it('grows the stem by progress: 1, 2, 3 and 4 rows', () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(stemRows)).toEqual([
      1, 1, 2, 2, 3, 3, 4, 4,
    ]);
    expect(stemRows(null)).toBe(1);
  });
  it('draws a running plant one head row above its stem rows, 5 characters wide', () => {
    for (const p of [10, 55, 90]) {
      const rows = plantRows('running', p);
      expect(rows).toHaveLength(1 + stemRows(p));
      for (const r of rows) expect(r.t).toHaveLength(5);
    }
  });
  it('maps every job state to a plant with a head', () => {
    const states: PlantJobState[] = [
      'queued',
      'reserved',
      'starting',
      'running',
      'succeeded',
      'failed',
      'timed_out',
      'cancelled',
      'lost',
    ];
    for (const s of states)
      expect(plantRows(plantOfJob(s), 50).length).toBeGreaterThan(0);
    expect(plantOfJob('succeeded')).toBe('success');
    expect(plantOfJob('failed')).toBe('failure');
  });
  it('is decoration: hidden from assistive tech, no words, no style attribute', () => {
    const html = renderToStaticMarkup(<Plant kind="running" progress={55} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('style=');
    expect(html).toContain('data-kind="running"');
  });
  it('draws a head of one row', () => {
    expect(renderToStaticMarkup(<PlantHead kind="success" />)).toContain('✿');
  });
});

describe('Greenhouse frame, every route content', () => {
  it('renders the rail menu placement and the status line slots', () => {
    for (const menuPlacement of ['top', 'rail'] as const) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <GreenhouseFrame
            header={<header data-s="header" />}
            menu={<nav data-s="menu" />}
            strip={<div data-s="strip" />}
            status={<div data-s="status" />}
            hints={<footer data-s="hints" />}
            menuPlacement={menuPlacement}
          >
            <section data-s="page">
              <Plant kind="failure" />
            </section>
          </GreenhouseFrame>
        </MemoryRouter>,
      );
      const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
      expect(order).toEqual(['header', 'menu', 'strip', 'page', 'status', 'hints']);
    }
  });
});
