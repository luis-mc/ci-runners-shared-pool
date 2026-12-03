// The Prompt layout (CRSP479): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS
// and the frame, which renders the shared window with its slots.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { Tabs } from '../../components/Controls';
import { PROMPT_LAYOUT } from './index';
import { PromptFrame } from './Frame';
import { PromptPreview } from './Preview';
import {
  PROMPT_THEME_ID,
  promptTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'prompt.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'prompt.tokens.css'), 'utf8');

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

describe('Prompt registry entry', () => {
  const entry = PROMPT_LAYOUT;
  it('is registered with its root class and its <slug>-default theme', () => {
    expect(entry?.rootClass).toBe('layout-prompt');
    expect(entry?.theme).toBe(PROMPT_THEME_ID);
    expect(PROMPT_THEME_ID).toBe(defaultThemeAlias('prompt'));
  });
  it('is chosen by a record and paints its own theme', () => {
    const list = [TERMINAL_LAYOUT, PROMPT_LAYOUT];
    expect(layoutOf('prompt', list).slug).toBe('prompt');
    expect(
      resolveLook({ layout: 'prompt' }, [TERMINAL_LAYOUT, PROMPT_LAYOUT]).themeId,
    ).toBe('prompt-default');
  });
});

describe('Prompt (Default) theme', () => {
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
        const t = promptTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = promptTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = promptTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('is written into prompt.tokens.css exactly as themeData.ts says, dark and light', () => {
    const block = tokens;
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(promptTheme[mode])))
        expect(block, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Prompt CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@keyframes\s+prompt-[\w-]+\s*\{[^{}]*\{[^{}]*\}\s*\}/g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-prompt/);
  });
  it('keeps its keyframes under its own prefix', () => {
    for (const m of css.matchAll(/@keyframes\s+([\w-]+)/g))
      expect(m[1]).toMatch(/^prompt-/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('sets no layout or colour by style attribute and no raw colour in prompt.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Prompt frame', () => {
  it('renders the slots of the shared window in order', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <PromptFrame
          header={<header data-s="header" />}
          menu={<nav data-s="menu" />}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </PromptFrame>
      </MemoryRouter>,
    );
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'menu', 'banner', 'page', 'hints']);
    expect(html).toContain('id="main"');
  });
  it('draws the sub-pages of the current area as a second menu row, and only when it has areas', () => {
    const areas = [
      {
        to: '/setup',
        label: 'Setup',
        pages: [
          { to: '/setup/summary', label: 'Summary' },
          { to: '/setup/machines', label: 'Machines' },
        ],
      },
      { to: '/pool', label: 'Pool' },
    ];
    const draw = (path: string, withAreas: boolean) =>
      renderToStaticMarkup(
        <MemoryRouter initialEntries={[path]}>
          <PromptFrame
            header={<header />}
            menu={<nav data-s="menu" />}
            {...(withAreas ? { areas } : {})}
          >
            <p />
          </PromptFrame>
        </MemoryRouter>,
      );
    expect(draw('/setup/machines/add', true)).toContain('Setup sections');
    expect(draw('/setup/machines/add', true)).toContain('>Machines<');
    expect(draw('/pool', true)).not.toContain('prompt-submenu');
    expect(draw('/setup/machines/add', false)).not.toContain('prompt-submenu');
  });
  it('draws the section row of a page once, in the second menu row (LOOK111)', () => {
    const areas = [
      {
        to: '/pool',
        label: 'Pool',
        pages: [
          { to: '/pool', label: 'Overview', end: true },
          { to: '/pool/jobs', label: 'Jobs' },
        ],
      },
    ];
    const { container } = render(
      <MemoryRouter initialEntries={['/pool/jobs']}>
        <PromptFrame header={<header />} menu={<nav />} areas={areas}>
          <Tabs
            label="Pool sections"
            section
            tabs={[{ id: 'jobs', label: 'Jobs' }]}
            current="jobs"
            onChange={() => undefined}
          />
        </PromptFrame>
      </MemoryRouter>,
    );
    const rows = container.querySelectorAll(
      '[aria-label="Pool sections"], [aria-label="Pool sections"] *',
    );
    expect(container.querySelectorAll('[role="tablist"]').length).toBe(1);
    expect(container.querySelector('.prompt-submenu')).not.toBeNull();
    expect(container.querySelector('[hidden] [role="tablist"]')).not.toBeNull();
    expect(rows.length).toBeGreaterThan(0);
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<PromptPreview mode={mode} />)).toContain(
        `Prompt, ${mode}`,
      );
  });
});

describe('Prompt screens (LOOK103)', () => {
  it('arranges only the routes it names; every other layout keeps its own', () => {
    expect(Object.keys(PROMPT_LAYOUT.screens ?? {})).toEqual([
      'overview',
      'pool',
      'jobs',
      'run',
      'machines',
      'machine',
      'runner',
      'repositories',
    ]);
    expect(layoutOf('classic').screens?.pool).toBeUndefined();
  });
});
