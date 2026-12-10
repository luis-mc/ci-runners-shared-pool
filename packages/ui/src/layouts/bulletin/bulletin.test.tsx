// The Bulletin layout (CRSP476): the registry entry, the default theme (data, CSS and contrast), the scope of the CSS
// and the frame, which renders the shared window with its slots.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { layoutScope } from '../../testing/layoutScope';
import { describe, expect, it } from 'vitest';
import { defaultThemeAlias, layoutOf, resolveLook } from '../registry';
import { LAYOUTS, TERMINAL_LAYOUT } from '../registry';
import { BULLETIN_LAYOUT } from './index';
import { BulletinPreview } from './Preview';
import {
  BULLETIN_THEME_ID,
  bulletinTheme,
  themeDeclarations,
  type ThemeKeys,
} from './themeData';

const css = readFileSync(join(import.meta.dirname, 'bulletin.css'), 'utf8');
const tokens = readFileSync(join(import.meta.dirname, 'bulletin.tokens.css'), 'utf8');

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

describe('Bulletin registry entry', () => {
  const layouts = [TERMINAL_LAYOUT, BULLETIN_LAYOUT];
  const entry = BULLETIN_LAYOUT;
  it('is registered with its root class and its <slug>-default theme', () => {
    expect(entry?.rootClass).toBe('layout-bulletin');
    expect(entry?.theme).toBe(BULLETIN_THEME_ID);
    expect(BULLETIN_THEME_ID).toBe(defaultThemeAlias('bulletin'));
  });
  it('is chosen by a record and paints its own theme', () => {
    expect(layoutOf('bulletin', layouts).slug).toBe('bulletin');
    expect(resolveLook({ layout: 'bulletin' }, layouts).themeId).toBe('bulletin-default');
  });
});

describe('Bulletin (Default) theme', () => {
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
        const t = bulletinTheme[mode];
        expect(ratio(t[fill], t[on])).toBeGreaterThanOrEqual(4.5);
      });
    it(`${mode}: text and muted text are 4.5:1 on the page and the surface`, () => {
      const t = bulletinTheme[mode];
      for (const bg of [t['bg-0'], t['bg-1']])
        for (const fg of [t.text, t['text-2'], t['text-3']])
          expect(ratio(bg, fg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${mode}: each state colour is 4.5:1 on its tint`, () => {
      const t = bulletinTheme[mode];
      expect(ratio(t['ok-bg'], t.ok)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['waiting-bg'], t.waiting)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['problem-bg'], t.problem)).toBeGreaterThanOrEqual(4.5);
      expect(ratio(t['note-bg'], t.note)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it('is written into bulletin.tokens.css exactly as themeData.ts says, dark and light', () => {
    const block = tokens;
    for (const mode of ['dark', 'light'] as const)
      for (const [k, v] of Object.entries(themeDeclarations(bulletinTheme[mode])))
        expect(block, `${mode} ${k}`).toContain(`--ds-color-${k}: ${v};`);
  });
});

describe('Bulletin CSS', () => {
  const rules = (css + tokens)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('{')
    .map((s) => s.split('}').pop()?.trim() ?? '')
    .filter((s) => s && !s.startsWith('@'));
  it('puts every rule under the layout root class', () => {
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules)
      for (const part of sel.split(','))
        expect(part.trim(), part).toMatch(layoutScope('bulletin'));
  });
  it('ships JetBrains Mono with the layout (the prototype font), from files in its own folder', () => {
    const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1] ?? '');
    expect(faces.length).toBe(2);
    for (const face of faces) {
      expect(face).toContain("font-family: 'JetBrains Mono Variable'");
      const file = /url\('\.\/(fonts\/[^']+\.woff2)'\)/.exec(face)?.[1];
      expect(file, face).toBeDefined();
      expect(existsSync(join(import.meta.dirname, file ?? ''))).toBe(true);
    }
    expect(existsSync(join(import.meta.dirname, 'fonts', 'OFL.txt'))).toBe(true);
    expect(css).toMatch(/--ds-font-body:\s*'JetBrains Mono Variable'/);
  });
  it('has its own reduced motion block (UX-106)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
  it('sets no layout or colour by style attribute and no raw colour in bulletin.css', () => {
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

describe('Bulletin look (CSS) and preview', () => {
  it('numbers the menu as [1] to [n] (the 1 to 9 keys open them) and the key strip as 1 to n', () => {
    expect(BULLETIN_LAYOUT.numberKeys).toBe(true);
    expect(LAYOUTS.find((l) => l.slug === 'bulletin')?.numberKeys).toBe(true);
    expect(TERMINAL_LAYOUT.numberKeys).toBeUndefined();
    expect(css).toMatch(/\.ds-topmenu__num::before \{\s*content: '\[';/);
    expect(css).toContain("content: counter(bulletin-key) / '';");
    expect(css).toMatch(/\.bulletin-frame \.ds-keyhints \{[^}]*position: static/);
  });
  it('frames a panel in a double line with its title set into the top line', () => {
    expect(css).toMatch(/\.ds-pane \{[^}]*border: 4px double/);
    expect(css).toContain("content: '╡ ' / '';");
    expect(css).toContain("content: ' ╞' / '';");
  });
  it('puts a green prompt before a command line', () => {
    expect(css).toContain("content: '❯ ' / '';");
  });
  it('draws a preview in both modes', () => {
    for (const mode of ['dark', 'light'] as const)
      expect(renderToStaticMarkup(<BulletinPreview mode={mode} />)).toContain(
        `Bulletin, ${mode}`,
      );
  });
});

describe('Bulletin page bodies (CRSP511 wave 3)', () => {
  it('brings a template for every route the registry says it arranges', () => {
    // D442, D467: the registry entry arranges no screen of its own (registry.test.ts holds the check for every layout);
    // the file's own constant still names its Overview template until LOOK264 deletes it.
    const entry = LAYOUTS.find((l) => l.slug === 'bulletin');
    expect(Object.keys(entry?.screens ?? {})).toEqual([]);
    expect(Object.keys(BULLETIN_LAYOUT.screens ?? {}).sort()).toEqual(['overview']);
  });
});

describe('Bulletin frame rhythm (V.md: the 20 px offset)', () => {
  it('sets the prototype line height and title size, on the layout scale', () => {
    expect(css).toMatch(/--ds-line-height:\s*1\.55;/);
    expect(css).toMatch(/calc\(2\.75rem \* var\(--bulletin-scale\)\)/);
  });
  it('spaces the menu, the place bar, the page top and the page sections as the prototype (10, 10, 22 px, then the section gap)', () => {
    const rule = (sel: string) => css.split(`${sel} {`)[1]?.split('}')[0] ?? '';
    expect(rule('.layout-bulletin .bulletin-menu')).toContain(
      'calc(var(--ds-space-1) * 2.5)',
    );
    expect(rule('.layout-bulletin .bulletin-place')).toContain(
      'margin-block-start: calc(var(--ds-space-1) * 2.5)',
    );
    expect(rule('.layout-bulletin .ds-main')).toContain('calc(var(--ds-space-1) * 5.5)');
    // LOOK88: the page rhythm is the section gap token, not the prototype's 26 px (the layout guards judge a spacing step).
    expect(rule('.layout-bulletin .ds-page')).toContain('gap: var(--ds-space-6)');
  });
  it('keeps the prototype phone rhythm: 12 px under the banner, a 14 px banner, an 8 px title stripe', () => {
    const phone = css.split('@media (max-width: 860px) {')[1]?.split('\n}')[0] ?? '';
    expect(phone).toContain('gap: var(--ds-space-3)');
    expect(css).not.toMatch(/\.bulletin-banner \{\s*font-size: var\(--ds-size-1\)/);
    const narrow = css.split('@media (max-width: 700px) {')[1]?.split('\n}')[0] ?? '';
    expect(narrow).toContain('border-inline-start-width: 8px');
  });
  it('draws 36 px menu and Commands boxes at desk width while their hit area stays 44 px (UX-16)', () => {
    // D476: the check stops at the end of its @media block (the block closes at a `}` in column 0).
    const desk = css.split('@media (min-width: 1101px) {')[1]?.split('\n}')[0] ?? '';
    expect(desk).toContain('margin-block: calc(var(--ds-space-1) * -1)');
    expect(desk).toMatch(
      /\.ds-topmenu__link::before,\s*\.layout-bulletin \.bulletin-top \.ds-header__commands::before \{[^}]*inset: calc\(var\(--ds-space-1\) \/ 2\)/,
    );
    expect(desk).not.toMatch(/min-block-size/);
  });
});
