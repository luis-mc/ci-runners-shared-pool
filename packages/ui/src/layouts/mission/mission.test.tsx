// The Mission Control layout (CRSP483): the registry entry, the default theme (data, CSS and contrast), the scope of the
// CSS, the rail the frame asks of the menu, and the preview. The entry is not registered until the join, so the lists
// here are built by the test.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TopMenu } from '../../components/Shell';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { MISSION_LAYOUT } from './index';
import { MissionFrame } from './Frame';
import { MissionPreview } from './Preview';
import {
  MISSION_THEME_ID,
  missionTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'mission.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'mission.tokens.css'), 'utf8');
const LIST = [TERMINAL_LAYOUT, MISSION_LAYOUT];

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

describe('Mission Control registry entry', () => {
  it('has its root class and its <slug>-default theme', () => {
    expect(MISSION_LAYOUT.slug).toBe('mission');
    expect(MISSION_LAYOUT.rootClass).toBe('layout-mission');
    expect(MISSION_LAYOUT.theme).toBe(MISSION_THEME_ID);
    expect(MISSION_THEME_ID).toBe(defaultThemeAlias('mission'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('mission', LIST).slug).toBe('mission');
    expect(resolveLook({ layout: 'mission' }, LIST).layout).toBe(MISSION_LAYOUT);
  });
});

describe('Mission Control (Default) theme', () => {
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
        const t = missionTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = missionTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = missionTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('is written into mission.tokens.css exactly as themeData.ts says, dark and light', () => {
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(missionTheme[mode])))
        expect(tokens, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Mission Control CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-mission/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('holds no raw colour in mission.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Mission Control frame', () => {
  const items = [
    { to: '/', label: 'Overview', end: true },
    {
      to: '/setup/machines',
      label: 'Machines',
      pages: [{ to: '/setup/machines/add', label: 'Add a machine' }],
    },
  ];
  const render = (menu: React.ReactNode, at = '/setup/machines') =>
    renderToStaticMarkup(
      <MemoryRouter initialEntries={[at]}>
        <MissionFrame
          header={<header data-s="header" />}
          menu={menu}
          banner={<div data-s="banner" />}
          hints={<footer data-s="hints" />}
        >
          <p data-s="page" />
        </MissionFrame>
      </MemoryRouter>,
    );
  it('stands the areas in a rail of numbered keys, even when the page asks for the top row', () => {
    const html = render(<TopMenu items={items} />);
    expect(html).toContain('ds-topmenu--rail');
    expect(html).toContain('data-menu="rail"');
    expect(html).toContain('aria-keyshortcuts="2"');
    expect(html).toContain('Add a machine');
  });
  it('renders the slots in order: header, rail, banner, page, hints', () => {
    const html = render(<TopMenu items={items} />);
    const order = [...html.matchAll(/data-s="(\w+)"|ds-topmenu--rail/g)].map(
      (m) => m[1] ?? 'menu',
    );
    expect(order).toEqual(['header', 'menu', 'banner', 'page', 'hints']);
    expect(html).toContain('id="main"');
  });
  it('leaves a menu that is not a TopMenu as it is', () => {
    expect(render(<nav data-s="menu" />)).toContain('data-s="menu"');
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<MissionPreview mode={mode} />)).toContain(
        `Mission Control, ${mode}`,
      );
  });
});
