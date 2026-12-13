// The Mission Control layout (CRSP483): the registry entry, the default theme (data, CSS and contrast), the scope of the
// CSS, the arrangement of the frame (the prototype's rail beside the content column, CRSP509), and the preview. The entry is not registered until the join, so the lists
// here are built by the test.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { layoutScope } from '../../testing/layoutScope';
import { describe, expect, it } from 'vitest';
import { TERMINAL_LAYOUT, defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { MISSION_LAYOUT } from './index';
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
    .filter((s) => s && !s.startsWith('@'))
    // the steps of a @keyframes block are not selectors
    .filter((s) => !/^(\d+%|from|to)(\s*,\s*(\d+%|from|to))*$/.test(s));
  /** The parts of a selector list: a comma inside :is( ) or [ ] does not start a new selector. */
  const topLevelParts = (sel: string): string[] => {
    const out: string[] = [];
    let depth = 0;
    let cur = '';
    for (const ch of sel) {
      if (ch === '(' || ch === '[') depth++;
      if (ch === ')' || ch === ']') depth--;
      if (ch === ',' && depth === 0) {
        out.push(cur);
        cur = '';
      } else cur += ch;
    }
    return [...out, cur];
  };
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      // a comma inside :is( ) or [ ] does not start a new selector
      for (const part of topLevelParts(sel))
        expect(part.trim(), part).toMatch(layoutScope('mission'));
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('holds no raw colour in mission.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Mission Control preview', () => {
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<MissionPreview mode={mode} />)).toContain(
        `Mission Control, ${mode}`,
      );
  });
});

describe('Mission Control page bodies (CRSP509, the prototype wall)', () => {
  const rule = (sel: string) => {
    const i = css.indexOf(`${sel} {`);
    return i < 0 ? '' : css.slice(i, css.indexOf('}', i));
  };
  it('lays the Overview counters in one row of six at 1100 px and wider, three at 720 px, two on a phone', () => {
    expect(
      rule(".layout-mission [data-screen='overview'] .ds-page > .ds-stat-grid"),
    ).toContain('display: contents');
    expect(css).toMatch(
      /@media \(min-width: 1100px\)[\s\S]*\[data-screen='overview'\] \.ds-page \{\s*grid-template-columns: repeat\(12/,
    );
    expect(css).toMatch(
      /@media \(min-width: 720px\)[\s\S]*\.ds-stat-grid > \.ds-stat \{\s*grid-column: span 2/,
    );
    expect(rule(".layout-mission [data-screen='overview'] .ds-page")).toContain(
      'repeat(2, minmax(0, 1fr))',
    );
  });
  it('draws a counter with the bar of its state on top and the value large', () => {
    expect(rule('.layout-mission .ds-stat')).toContain(
      'border-block-start: var(--ds-border-thick) solid var(--mission-tone)',
    );
    for (const tone of ['ok', 'info', 'warn', 'problem'])
      expect(css).toContain(`.layout-mission .ds-stat[data-tone='${tone}']`);
  });
  it('puts the Overview sections in the prototype order: counters, machines, queue and labels, best next change, timeline', () => {
    expect(
      rule(".layout-mission [data-screen='overview'] .ds-page > .ds-card-grid"),
    ).toContain('order: 1');
    expect(
      rule(
        ".layout-mission [data-screen='overview'] .ds-page > .ds-card-grid ~ .ds-card-grid",
      ),
    ).toContain('order: 2');
    expect(
      rule(
        ".layout-mission [data-screen='overview'] .ds-page > .ds-pane:has(.ds-timeline)",
      ),
    ).toContain('order: 4');
  });
  it('sets the title line of every page: the lead beside the title on its baseline', () => {
    expect(rule('.layout-mission .ds-page-header__text')).toContain(
      'align-items: baseline',
    );
  });
});

describe('Mission Control type face (CRSP509 wave 4)', () => {
  const face = readFileSync(join(import.meta.dirname, 'font.css'), 'utf8');
  it('ships JetBrains Mono under its own family name, from files in the layout folder', () => {
    const urls = [...face.matchAll(/url\('\.\/([^']+)'\)/g)].map((m) => m[1]!);
    expect(face).toContain("font-family: 'Mission JetBrains Mono'");
    expect(urls).toEqual([
      'fonts/jetbrains-mono-latin-ext-wght-normal.woff2',
      'fonts/jetbrains-mono-latin-wght-normal.woff2',
    ]);
    for (const u of urls)
      expect(readFileSync(join(import.meta.dirname, u)).byteLength).toBeGreaterThan(
        10_000,
      );
  });
  it('is the first family of the Mission root, and only the console loads it', () => {
    expect(css).toMatch(/--ds-font-body:\s*'Mission JetBrains Mono',/);
    const wrapper = readFileSync(
      join(import.meta.dirname, '../../mission-font.css'),
      'utf8',
    );
    expect(wrapper).toContain("@import './layouts/mission/font.css';");
    const ui = readFileSync(join(import.meta.dirname, '../../ui.css'), 'utf8');
    expect(ui).not.toContain('mission-font');
    const main = readFileSync(
      join(import.meta.dirname, '../../../../../apps/controller-console/src/main.tsx'),
      'utf8',
    );
    expect(main).toContain("import '@crsp/ui/mission-font.css';");
  });
});

describe('mission state tokens (LOOK303)', () => {
  it('sets running, neutral and the alt colours in dark, light and the system light block', () => {
    expect(tokens.match(/--ds-color-running: /g)).toHaveLength(4);
    expect(tokens.match(/--ds-color-neutral: /g)).toHaveLength(4);
    expect(tokens.match(/--ds-color-problem-alt: initial;/g)).toHaveLength(4);
  });
  it('draws the timeline and the note edge with the running token, not done or note (LOOK303)', () => {
    expect(css).toContain('--tl-fill: var(--ds-color-running);');
    expect(css).toContain('border-inline-start-color: var(--ds-color-running);');
  });
});
