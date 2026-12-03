// The Sheet layout (CRSP486): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS,
// the column planner and the frame, which renders the shared window with the rail menu, the bar, the ruler and the
// row numbers around the page of every route.
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { TopMenu } from '../../components/Shell';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { SHEET_LAYOUT } from './index';
import { SheetFrame } from './Frame';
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
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-sheet/);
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

describe('Sheet frame', () => {
  const AREAS = [
    { to: '/', label: 'Overview', end: true },
    {
      to: '/pool',
      label: 'Pool',
      pages: [{ to: '/pool/machines', label: 'Machines' }],
    },
  ];
  it('renders the slots of the shared window in order, with the menu on top', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/pool']}>
        <SheetFrame
          header={<header data-s="header" />}
          menu={<TopMenu items={AREAS} placement="top" />}
          banner={<div data-s="banner" />}
          status={<div data-s="status" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </SheetFrame>
      </MemoryRouter>,
    );
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'banner', 'page', 'status', 'hints']);
    expect(html).not.toContain('data-menu="rail"');
    expect(html).toContain('id="main"');
    expect(html).not.toContain('ds-topmenu--rail');
  });
  it('draws a ruler of letters and hides the bar and ruler from assistive technology', () => {
    const { container } = render(
      <MemoryRouter>
        <SheetFrame header={null} menu={null}>
          <p>page</p>
        </SheetFrame>
      </MemoryRouter>,
    );
    const top = container.querySelector('.sh-top');
    expect(top?.getAttribute('aria-hidden')).toBe('true');
    const letters = [...container.querySelectorAll('.sh-ruler__l')].map(
      (e) => e.textContent,
    );
    expect(letters.length).toBeGreaterThanOrEqual(2);
    expect(letters[0]).toBe('A');
  });
  it('numbers the blocks of every route page, from 1', () => {
    for (const blocks of [1, 2, 5]) {
      const { container, unmount } = render(
        <MemoryRouter>
          <SheetFrame header={null} menu={null}>
            <div>
              {Array.from({ length: blocks }, (_, i) => (
                <section key={i}>block {i}</section>
              ))}
            </div>
          </SheetFrame>
        </MemoryRouter>,
      );
      const rows = [...container.querySelectorAll('[data-sh-row]')].map((e) =>
        e.getAttribute('data-sh-row'),
      );
      expect(rows).toEqual(Array.from({ length: blocks }, (_, i) => String(i + 1)));
      unmount();
    }
  });
  it('moves the cursor with focus: the bar shows its address and content, the row is lit', () => {
    const { container } = render(
      <MemoryRouter>
        <SheetFrame header={null} menu={null}>
          <div>
            <section>
              <button type="button">First</button>
            </section>
            <section>
              <button type="button">Second one</button>
            </section>
          </div>
        </SheetFrame>
      </MemoryRouter>,
    );
    // the cursor starts in A1 (the page's first row), as in the prototype
    expect(container.querySelector('.sh-bar__addr')?.textContent).toBe('A1');
    const second = container.querySelectorAll('button')[1] as HTMLElement;
    act(() => {
      fireEvent.focus(second);
    });
    expect(container.querySelector('.sh-bar__addr')?.textContent).toBe(`${letter(0)}2`);
    expect(container.querySelector('.sh-bar__text')?.textContent).toBe('Second one');
    const rows = container.querySelectorAll('[data-sh-row]');
    expect(rows[0]?.hasAttribute('data-sh-lit')).toBe(false);
    expect(rows[1]?.getAttribute('data-sh-lit')).toBe('true');
    expect(container.querySelector('.sh-ruler__l[data-lit="true"]')?.textContent).toBe(
      letter(0),
    );
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<SheetPreview mode={mode} />)).toContain(
        `Sheet, ${mode}`,
      );
  });
});

describe('Sheet setup routes (LOOK108)', () => {
  it('places the Setup sections row above the console page on Add a machine', async () => {
    const { SheetAddMachine } = await import('./setup/index');
    const { container } = render(
      <SheetAddMachine
        title="Add a machine"
        lead=""
        data={undefined}
        slots={{ crumbs: <i />, wizard: <i />, sections: <nav data-s="sections" /> }}
      >
        <main data-s="page" />
      </SheetAddMachine>,
    );
    const order = [...container.querySelectorAll('[data-s]')].map((e) =>
      e.getAttribute('data-s'),
    );
    expect(order).toEqual(['sections', 'page']);
  });
  it('registers the Add a machine entry for the Sheet', async () => {
    const { LAYOUTS } = await import('../registry');
    const withEntry = LAYOUTS.filter((l) => l.screens?.addMachine);
    expect(withEntry.map((l) => l.slug)).toContain('sheet');
  });
});

describe('Sheet Pool setup (LOOK108)', () => {
  it('places the console parts in the prototype order in one column, and falls back to the console page without data', async () => {
    const { SheetRepositories } = await import('./setup/index');
    const part = (k: string) => <i data-s={k} />;
    const slots = {
      notices: part('notices'),
      health: part('health'),
      needsYou: part('needs'),
      using: part('using'),
      notUsing: part('not'),
      actionBar: part('bar'),
      githubApp: part('app'),
      runsOnPr: part('switch'),
      more: part('more'),
    };
    const data = { repositories: [], carriedBy: {}, runnersKnown: true };
    const { container } = render(
      <SheetRepositories title="Setup" lead="" data={data} slots={slots}>
        <main data-s="page" />
      </SheetRepositories>,
    );
    expect(
      [...container.querySelectorAll('[data-s]')].map((e) => e.getAttribute('data-s')),
    ).toEqual([
      'notices',
      'health',
      'needs',
      'using',
      'not',
      'bar',
      'app',
      'switch',
      'more',
    ]);
    const loading = render(
      <SheetRepositories title="Setup" lead="" data={undefined} slots={slots}>
        <main data-s="page" />
      </SheetRepositories>,
    );
    expect(loading.container.querySelector('[data-s="page"]')).not.toBeNull();
  });
});

describe('Sheet Suggestions (LOOK108)', () => {
  it('wraps the console page in the sheet page and falls back to the console page without data', async () => {
    const { SheetSuggestions } = await import('./setup/index');
    const slots = { page: <i data-s="list" /> };
    const data = { rows: [], pool: undefined };
    const full = render(
      <SheetSuggestions title="Suggestions" lead="" data={data} slots={slots}>
        <main data-s="page" />
      </SheetSuggestions>,
    );
    expect(
      full.container.querySelector('[data-screen="suggestions"] [data-s="list"]'),
    ).not.toBeNull();
    const bare = render(
      <SheetSuggestions title="Suggestions" lead="" data={undefined} slots={slots}>
        <main data-s="page" />
      </SheetSuggestions>,
    );
    expect(bare.container.querySelector('[data-s="page"]')).not.toBeNull();
  });
});
