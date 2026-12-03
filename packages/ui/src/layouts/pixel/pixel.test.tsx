// The Pixel layout (CRSP485): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS, the
// bitmaps, and the frame rendered with the shared parts a page puts into it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Pane } from '../../components/Pane';
import { StatTile } from '../../components/StatTile';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { ADVANCE, glyphCells, hasGlyph, spriteRows } from './bitmaps';
import { PixelFrame } from './Frame';
import { PIXEL_LAYOUT } from './index';
import { PixelPreview } from './Preview';
import { Bot, PixelText, Sprite } from './Sprite';
import {
  PIXEL_THEME_ID,
  pixelTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'pixel.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'pixel.tokens.css'), 'utf8');
const LAYOUTS_UNDER_TEST = [TERMINAL_LAYOUT, PIXEL_LAYOUT];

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

describe('Pixel registry entry', () => {
  it('has its root class and its <slug>-default theme', () => {
    expect(PIXEL_LAYOUT.slug).toBe('pixel');
    expect(PIXEL_LAYOUT.rootClass).toBe('layout-pixel');
    expect(PIXEL_LAYOUT.theme).toBe(PIXEL_THEME_ID);
    expect(PIXEL_THEME_ID).toBe(defaultThemeAlias('pixel'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('pixel', LAYOUTS_UNDER_TEST).slug).toBe('pixel');
    expect(resolveLook({ layout: 'pixel' }, LAYOUTS_UNDER_TEST).themeId).toBe(
      'pixel-default',
    );
  });
});

describe('Pixel (Default) theme', () => {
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
        const t = pixelTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = pixelTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = pixelTheme[mode];
      for (const k of ['ok', 'waiting', 'problem', 'note'] as const)
        expect(ratio(t[`${k}-bg`], t[k])).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: the focus ring is 3:1 on the page`, () => {
      const t = pixelTheme[mode];
      expect(ratio(t['bg-0'], t.focus)).toBeGreaterThanOrEqual(3);
    });
  }
  it('is written into pixel.tokens.css exactly as themeData.ts says, dark and light', () => {
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(pixelTheme[mode])))
        expect(tokens, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Pixel CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@') && !/^(\d+%|from|to)$/.test(s));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(20);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-pixel/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('holds no raw colour', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
  it('steps its motion and keeps every frame at 500 ms or less', () => {
    expect(css).not.toMatch(/ease|cubic-bezier/);
    for (const m of css.matchAll(/animation:[^;]*?\b(\d+(?:\.\d+)?)(ms|s)\b/g)) {
      const ms = m[2] === 's' ? Number(m[1]) * 1000 : Number(m[1]);
      expect(ms / 2).toBeLessThanOrEqual(500);
    }
  });
});

describe('Pixel bitmaps', () => {
  it('draws every sprite on an 8 by 8 grid', () => {
    for (const name of [
      'bot-idle',
      'bot-work-a',
      'bot-work-b',
      'bot-start',
      'bot-wait',
      'bot-problem',
      'bot-done',
      'bot-off',
      'bot-failed',
      'bot-paused',
      'bot-load-a',
      'bot-load-b',
      'machine',
      'machine-off',
    ] as const) {
      const rows = spriteRows(name);
      expect(rows, name).toHaveLength(8);
      for (const r of rows) expect(r).toHaveLength(8);
    }
  });
  it('has a face for capitals, digits and the signs the console uses, five cells wide', () => {
    for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:-/%>()+#?!') {
      expect(hasGlyph(ch), ch).toBe(true);
      for (const [x, y] of glyphCells(ch)) {
        expect(x).toBeLessThan(5);
        expect(y).toBeLessThan(7);
      }
    }
    expect(ADVANCE).toBe(6);
  });
});

describe('Pixel parts', () => {
  it('keeps the real text readable and hides the drawing from assistive technology', () => {
    const html = renderToStaticMarkup(<PixelText text="Overview 4" scale={4} />);
    expect(html).toContain('<span class="px-sr">Overview 4</span>');
    expect(html.match(/aria-hidden="true"/g)?.length).toBe(2);
    expect(html).toContain('shape-rendering="crispEdges"');
  });
  it('draws a sprite and a bot as decoration only', () => {
    expect(renderToStaticMarkup(<Sprite name="machine" />)).toContain(
      'aria-hidden="true"',
    );
    const work = renderToStaticMarkup(<Bot pose="work" />);
    expect(work).toContain('px-bot__b');
    expect(renderToStaticMarkup(<Bot pose="done" />)).not.toContain('px-bot__b');
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<PixelPreview mode={mode} />)).toContain(
        `Pixel, ${mode}`,
      );
  });
});

describe('Pixel frame', () => {
  const frame = (placement?: 'top' | 'rail') =>
    renderToStaticMarkup(
      <MemoryRouter>
        <PixelFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          status={<footer data-s="status" />}
          hints={<footer data-s="hints" />}
          {...(placement ? { menuPlacement: placement } : {})}
        >
          <Pane title="Machines">
            <StatTile label="Online" value="4" />
          </Pane>
        </PixelFrame>
      </MemoryRouter>,
    );
  it('renders the slots of the shared window in order, around one main column', () => {
    const html = frame();
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'banner', 'status', 'hints']);
    expect(html.match(/id="main"/g)).toHaveLength(1);
    expect(html).toContain('ds-pane');
    expect(html).toContain('ds-stat');
  });
  it('puts the menu in a column with the page beside it when asked for a rail', () => {
    const html = frame('rail');
    expect(html).toContain('data-menu="rail"');
    expect(html).toContain('ds-frame__body');
  });
  it('adds a cartridge strip that assistive technology skips', () => {
    expect(frame()).toMatch(/class="px-cartridge" aria-hidden="true"/);
  });
});

describe('Pixel arranges Pool > Jobs and the run page (LOOK100)', () => {
  it('opts in to the job list and its own screens; no other layout does', async () => {
    const { LAYOUTS } = await import('../registry');
    const pixel = LAYOUTS.find((l) => l.slug === 'pixel');
    expect(pixel?.jobsBoard).toBe(true);
    // LOOK99 (Overview), LOOK100 (jobs and run) and CRSP581 (the Setup routes).
    expect(Object.keys(pixel?.screens ?? {}).sort()).toEqual([
      'addMachine',
      'jobs',
      'look',
      'machine',
      'machines',
      'overview',
      'repositories',
      'run',
      'runner',
      'suggestions',
    ]);
    const others = LAYOUTS.filter((l) => l.slug !== 'pixel').filter((l) => l.jobsBoard);
    expect(others).toEqual([]);
  });
});
