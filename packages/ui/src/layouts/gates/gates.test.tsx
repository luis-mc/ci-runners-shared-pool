// The Gate Board layout (CRSP478): the registry entry, the default theme (data, CSS and contrast), the scope of the
// CSS, the frame with the rail menu and the trace parts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TopMenu } from '../../components/Shell';
import { defaultThemeAlias, layoutOf, resolveLook, TERMINAL_LAYOUT } from '../registry';
import { useMachineListForm } from '../machineList';
import { GATES_LAYOUT, GatesFrame, GatesPreview, Rack, RouteStrip, Tag } from './index';
import {
  GATES_THEME_ID,
  gatesTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'gates.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'gates.tokens.css'), 'utf8');
const LIST = [TERMINAL_LAYOUT, GATES_LAYOUT];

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

describe('Gate Board layout entry', () => {
  it('has its slug, root class and <slug>-default theme', () => {
    expect(GATES_LAYOUT.slug).toBe('gates');
    expect(GATES_LAYOUT.rootClass).toBe('layout-gates');
    expect(GATES_LAYOUT.theme).toBe(GATES_THEME_ID);
    expect(GATES_THEME_ID).toBe(defaultThemeAlias('gates'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('gates', LIST).slug).toBe('gates');
    expect(resolveLook({ layout: 'gates' }, LIST).themeId).toBe('gates-default');
  });
});

describe('Gate Board (Default) theme', () => {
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
        const t = gatesTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page, the surface and the selection`, () => {
      const t = gatesTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1'], t['bg-2']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = gatesTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: the accent, the info colour and the focus ring are 3:1 on the page and the surface`, () => {
      const t = gatesTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.accent, t.info, t.focus, t.border])
          expect(ratio(bg, fg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3);
    });
  }
  it('is written into gates.tokens.css exactly as themeData.ts says, dark and light', () => {
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(gatesTheme[mode])))
        expect(tokens, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Gate Board CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(/layout-gates/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('writes no raw colour in gates.css and sizes text only in the type scale', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/font-size:\s*[\d.]+(px|rem)/);
  });
});

const items = [
  { to: '/overview', label: 'Overview' },
  {
    to: '/pool',
    label: 'Pool',
    pages: [
      { to: '/pool/live', label: 'Live' },
      { to: '/pool/setup', label: 'Setup' },
    ],
  },
  { to: '/settings', label: 'Settings' },
];

describe('Gate Board frame', () => {
  const render = (path: string, menuPlacement?: 'top' | 'rail') =>
    renderToStaticMarkup(
      <MemoryRouter initialEntries={[path]}>
        <GatesFrame
          header={<header data-s="header" />}
          menu={<TopMenu items={items} placement="rail" />}
          banner={<div data-s="banner" />}
          strip={<div data-s="strip" />}
          hints={<footer data-s="hints" />}
          {...(menuPlacement ? { menuPlacement } : {})}
        >
          <p data-s="page" />
        </GatesFrame>
      </MemoryRouter>,
    );
  it('draws the slots in order with the menu as the rail beside the page', () => {
    const html = render('/pool/live');
    const order = [...html.matchAll(/data-s="(\w+)"/g)].map((m) => m[1]);
    expect(order).toEqual(['header', 'banner', 'strip', 'page', 'hints']);
    expect(html).toContain('data-menu="rail"');
    expect(html).toContain('gates-shell');
    expect(html).toContain('gates-rail');
    expect(html).toContain('gates-col');
    expect(html).toContain('ds-topmenu--rail');
    expect(html).toContain('id="main"');
  });
  it('asks the Machines page for the row form (the pool size on the row)', () => {
    function Probe() {
      return <span data-form={useMachineListForm()} />;
    }
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <GatesFrame header={<header />} menu={<nav />}>
          <Probe />
        </GatesFrame>
      </MemoryRouter>,
    );
    expect(html).toContain('data-form="actions"');
  });
  it('keeps the rail when a page asks for the top menu', () => {
    expect(render('/overview', 'top')).toContain('data-menu="rail"');
  });
  it('shows the sub-pages under the open area only', () => {
    const html = render('/pool/live');
    expect(html).toContain('Setup');
    expect(render('/overview')).not.toContain('Setup');
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<GatesPreview mode={mode} />)).toContain(
        `Gate Board, ${mode}`,
      );
  });
});

describe('Gate Board trace parts', () => {
  it('shows the idle text with no chip and the chips with a Clear button when a job is selected', () => {
    const idle = renderToStaticMarkup(
      <RouteStrip
        label="You are here"
        chips={[]}
        idle="Select a job"
        clearLabel="Clear"
      />,
    );
    expect(idle).toContain('Select a job');
    expect(idle).not.toContain('gb-chip');
    const on = renderToStaticMarkup(
      <RouteStrip
        label="You are here"
        idle="Select a job"
        clearLabel="Clear"
        chips={[
          { key: 'repo', text: 'api', title: 'Repository' },
          { key: 'job', text: 'build', sub: 'waiting', title: 'Job' },
        ]}
      />,
    );
    expect(on).toContain('data-on="true"');
    expect(on).toContain('aria-current="true"');
    expect(on).toContain('Clear');
    expect(on).toContain(': waiting');
  });
  it('draws a tag with its text as the name, and the route state', () => {
    const html = renderToStaticMarkup(<Tag text="▣ m1 ■2" route="dim" hot />);
    expect(html).toContain('aria-label="▣ m1 ■2"');
    expect(html).toContain('data-route="dim"');
    expect(html).toContain('data-hot="true"');
  });
  it('draws the rack: a button for a held slot, a plain cell for a free one, the waiting tags', () => {
    const html = renderToStaticMarkup(
      <Rack
        title="Machines"
        rest={{ count: 2, word: 'machines' }}
        machines={[
          {
            id: 'm1',
            name: 'm1',
            state: 'busy',
            glyph: '▶',
            stateLabel: 'Busy',
            slots: [
              { n: 1, text: '▣ m1 ■1', held: { id: 'j1', route: 'on' } },
              { n: 2, text: '▣ m1 □2' },
            ],
            tickets: [{ id: 'j2', text: '▣ m1 #1' }],
          },
        ]}
      />,
    );
    expect(html).toContain('id="gb-m-m1"');
    expect(html.match(/<button[^>]*class="gb-cell"/g)).toHaveLength(1);
    expect(html).toContain('role="img"');
    expect(html).toContain('▣ m1 #1');
    expect(html).toContain('2 machines');
  });
});

describe('gates jobs seam (LOOK96)', () => {
  it('opts in to the jobs view', async () => {
    const { GATES_LAYOUT } = await import('./index');
    expect(GATES_LAYOUT.jobsFirst).toBe(true);
  });
  it('no registry entry opts in to the jobs view (D474)', async () => {
    const { LAYOUTS } = await import('../registry');
    // D474: Pool > Jobs behaves as Terminal's in every layout, so no registry entry sets the flag.
    expect(LAYOUTS.filter((l) => l.jobsFirst).map((l) => l.slug)).toEqual([]);
  });
});
