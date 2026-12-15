import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SCHEME_ID,
  SCHEME_CHOICES,
  THEME_CHOICES,
  isSchemeId,
  resolveSchemeId,
} from '../themes';
import { TERMINAL_LAYOUT } from './registry';
import { PICTURE_IDS } from './visuals';
import {
  DEFAULT_LAYOUT_SLUG,
  LAYOUT_ORDER,
  LAYOUT_SLUGS,
  LAYOUTS,
  PENDING_LAYOUT_SLUGS,
  defaultThemeAlias,
  isLayoutSlug,
  layoutOf,
  resolveLook,
} from './registry';
import { TEST_LAYOUT } from './__tests__/testLayout';

// The server keeps its own list of the 10 slugs (apps/controller/internal/auth/preferences.go, CRSP468). Read as
// text, so a typo on either side fails here.
const goFile = join(
  import.meta.dirname,
  '../../../../apps/controller/internal/auth/preferences.go',
);
function goList(name: string): string[] {
  const src = readFileSync(goFile, 'utf8');
  const m = new RegExp(`var ${name} = \\[\\]string\\{([^}]*)\\}`).exec(src);
  if (!m?.[1]) throw new Error(`${name} not found in preferences.go`);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1] as string);
}

describe('layout slugs', () => {
  it('are the 10, Terminal first and the default (D461, D469; was Radar, D326)', () => {
    expect(LAYOUT_SLUGS).toHaveLength(10);
    expect(new Set(LAYOUT_SLUGS).size).toBe(10);
    expect(LAYOUT_SLUGS[0]).toBe('current');
    expect(DEFAULT_LAYOUT_SLUG).toBe('current');
  });

  it('match the server list, in the same order', () => {
    expect([...LAYOUT_SLUGS]).toEqual(goList('LayoutSlugs'));
  });

  it('give every layout a <slug>-default theme id, the form the server builds', () => {
    const src = readFileSync(goFile, 'utf8');
    expect(src).toContain('ids = append(ids, l+"-default")');
    for (const s of LAYOUT_SLUGS) expect(defaultThemeAlias(s)).toBe(`${s}-default`);
  });

  it('recognise a slug and refuse anything else', () => {
    expect(isLayoutSlug('neon')).toBe(true);
    expect(isLayoutSlug('Neon')).toBe(false);
    expect(isLayoutSlug(undefined)).toBe(false);
  });
});

describe('registry', () => {
  it('holds the registered layouts, each slug once, in the picker order (Terminal first), and none pending', () => {
    expect(LAYOUTS.map((l) => l.slug)).toEqual([...LAYOUT_ORDER]);
    expect([...LAYOUT_ORDER].sort()).toEqual([...LAYOUT_SLUGS].sort());
    expect(LAYOUT_ORDER).toEqual([
      'current',
      'radar',
      'bulletin',
      'phosphor',
      'neon',
      'gates',
      'prompt',
      'mission',
      'pixel',
      'sheet',
    ]);
    expect(PENDING_LAYOUT_SLUGS).toHaveLength(LAYOUT_SLUGS.length - LAYOUTS.length);
    expect(PENDING_LAYOUT_SLUGS).not.toContain('current');
    expect(PENDING_LAYOUT_SLUGS).toEqual([]);
  });

  it('gives each entry its own <slug>-default scheme (LOOK286) and a root class', () => {
    for (const l of LAYOUTS) {
      expect(l.theme).toBe(defaultThemeAlias(l.slug));
      expect(l.rootClass).toMatch(/^layout-[a-z]+$/);
    }
    // Every layout but Terminal offers its own scheme in the list; Terminal's paints Terminal Dracula (D469).
    for (const l of LAYOUTS.slice(1))
      expect(SCHEME_CHOICES.map((t) => t.id)).toContain(l.theme);
    expect(LAYOUTS[0]?.rootClass).toBe('layout-terminal');
    expect(LAYOUTS[0]?.theme).toBe('current-default');
    expect(resolveSchemeId(LAYOUTS[0]?.theme)).toBe('terminal-dracula');
  });

  it('mounts the same Frame for every layout, with the same frame features, and no screen or Jobs flag (D442, D467, D474)', () => {
    for (const l of LAYOUTS) {
      // LOOK261 (D442; was `l.Frame` is the shared frame): no layout brings a frame of its own, the app mounts `Frame`.
      expect(l).not.toHaveProperty('Frame');
      expect(l.numberKeys).toBe(true);
      expect(l.statTile).toEqual({ glyph: true, linkLine: true });
      expect(l.headerNeeds).toBe(true);
      expect(l.screens).toBeUndefined();
      expect(l.jobsView).toBeUndefined();
      expect(l.jobsFirst).toBeUndefined();
      expect(l.jobsBoard).toBeUndefined();
      expect(typeof l.Preview).toBe('function');
    }
    expect(LAYOUTS.map((l) => l.rootClass)).toEqual([
      'layout-terminal',
      ...LAYOUT_ORDER.slice(1).map((s) => `layout-${s}`),
    ]);
  });

  it("keeps Terminal's own bare entry for the layout context default", () => {
    expect(TERMINAL_LAYOUT.slug).toBe('current');
    expect(TERMINAL_LAYOUT.Preview).toBe(LAYOUTS[0]?.Preview);
    expect(TERMINAL_LAYOUT).not.toHaveProperty('Frame');
    expect(TERMINAL_LAYOUT.theme).toBe('current-default');
  });

  it('keeps the test layout out of the registry', () => {
    expect(LAYOUTS).not.toContain(TEST_LAYOUT);
  });

  it('falls back to Terminal for an unknown or missing slug, and keeps a chosen one (D461)', () => {
    expect(layoutOf('current').slug).toBe('current');
    expect(layoutOf('nope').slug).toBe('current');
    expect(layoutOf(undefined).slug).toBe('current');
    expect(layoutOf(42).slug).toBe('current');
    expect(layoutOf('neon').slug).toBe('neon');
    expect(layoutOf('radar').slug).toBe('radar');
  });

  it('knows the ten layouts and none of the six removed ones (LOOK175)', () => {
    expect(LAYOUT_SLUGS).toHaveLength(10);
    for (const gone of ['classic', 'tree', 'pulse', 'ledger', 'greenhouse', 'poolmap']) {
      expect(isLayoutSlug(gone)).toBe(false);
      expect(layoutOf(gone).slug).toBe('current');
      const look = resolveLook({ layout: gone, theme: `${gone}-default` });
      expect(look.layout.slug).toBe('current');
      expect(look.themeId).toBe('micro-c64');
    }
  });
});

describe('colour schemes (D459, D461)', () => {
  it('are the 12 themes + the 3 machine schemes + the 9 layout palettes (24 choices; the word default is stored, not offered, LOOK287, LOOK359)', () => {
    expect(SCHEME_CHOICES).toHaveLength(24);
    expect(new Set(SCHEME_CHOICES.map((s) => s.id)).size).toBe(24);
    expect(SCHEME_CHOICES.slice(0, 12).map((s) => s.id)).toEqual(
      THEME_CHOICES.map((t) => t.id),
    );
    expect(SCHEME_CHOICES.slice(12, 15).map((s) => s.id)).toEqual([
      'vt100-green',
      'ibm-amber',
      'micro-c64',
    ]);
    const palettes = SCHEME_CHOICES.slice(15);
    expect(palettes.map((s) => s.id)).toEqual(
      LAYOUT_ORDER.slice(1).map((slug) => `${slug}-default`),
    );
    for (const p of palettes) expect(p.name).toMatch(/ palette$/);
    expect(isSchemeId('default')).toBe(true);
    expect(isSchemeId('current-default')).toBe(false);
  });

  it('are the ids the server accepts; the server alone adds current-default, which reads as default', () => {
    const src = readFileSync(goFile, 'utf8');
    // The server builds `ids` as "default", the 12 themes, then `<slug>-default` for each of its 10 layouts.
    expect(src).toContain('ids = append(ids, l+"-default")');
    expect(src).toContain('ids := []string{"default",');
    for (const t of THEME_CHOICES) expect(src).toContain(`"${t.id}"`);
    for (const m of ['vt100-green', 'ibm-amber', 'micro-c64'])
      expect(src).toContain(`"${m}"`);
    for (const s of SCHEME_CHOICES.slice(15))
      expect(LAYOUT_SLUGS).toContain(s.id.replace(/-default$/, '') as never);
    expect(resolveSchemeId('current-default')).toBe(DEFAULT_SCHEME_ID);
    expect(resolveSchemeId('default')).toBe(DEFAULT_SCHEME_ID);
    expect(resolveSchemeId('nord')).toBe('nord');
    expect(resolveSchemeId('radar-default')).toBe('radar-default');
  });

  it('keep a picked scheme under every layout (D461)', () => {
    for (const theme of ['nord', 'pixel-default', 'terminal-amber']) {
      const ids = LAYOUT_ORDER.map((layout) => resolveLook({ layout, theme }).themeId);
      expect(new Set(ids)).toEqual(new Set([theme]));
    }
  });

  it("paint the layout's own scheme for default, a missing or an unknown value (LOOK286)", () => {
    for (const theme of ['default', undefined, 'gone']) {
      for (const layout of LAYOUT_ORDER) {
        const want = layout === 'current' ? 'micro-c64' : `${layout}-default`;
        expect(resolveLook({ layout, theme }).themeId).toBe(want);
      }
    }
  });
});

describe('picture ids (D458)', () => {
  it('are the 11 pictures after List and Timeline, in the fixed order of the tab row', () => {
    expect([...PICTURE_IDS]).toEqual([
      'steps',
      'board',
      'radar',
      'tree',
      'table',
      'map',
      'gates',
      'telemetry',
      'yard',
      'session',
      'worksheet',
    ]);
  });
});

describe('resolveLook', () => {
  it('gives the contract defaults with no record: Terminal, default colours (D461, D469)', () => {
    for (const none of [undefined, null, {}]) {
      const look = resolveLook(none);
      expect(look.layout.slug).toBe('current');
      expect(look.themeId).toBe('micro-c64');
      expect(look.mode).toBe('system');
      expect(look.textSize).toBe(100);
      expect(look.graphs).toBe('blocks');
    }
  });

  it('keeps every value of a good record', () => {
    const look = resolveLook(
      { layout: 'sheet', theme: 'nord', mode: 'light', textSize: 70, graphs: 'dots' },
      [TEST_LAYOUT],
    );
    expect(look.layout).toBe(TEST_LAYOUT);
    expect(look).toMatchObject({
      themeId: 'nord',
      mode: 'light',
      textSize: 70,
      graphs: 'dots',
    });
  });

  it('falls back field by field on old or bad values', () => {
    const look = resolveLook({
      layout: 'gone',
      theme: 'gone',
      mode: 'purple',
      textSize: 75,
      graphs: 'lines',
    });
    expect(look.layout.slug).toBe('current');
    expect(look.themeId).toBe('micro-c64');
    expect(look.mode).toBe('system');
    expect(look.textSize).toBe(100);
    expect(look.graphs).toBe('blocks');
  });

  it('keeps a chosen Terminal layout and its own theme (CRSP558)', () => {
    const look = resolveLook({ layout: 'current', theme: 'default' });
    expect(look.layout.slug).toBe('current');
    expect(look.themeId).toBe('micro-c64');
  });

  it('paints the layout default theme for the stored word "default"', () => {
    expect(resolveLook({ layout: 'current', theme: 'default' }).themeId).toBe(
      'micro-c64',
    );
    expect(resolveLook({ layout: 'current', theme: 'current-default' }).themeId).toBe(
      'micro-c64',
    );
    const t = resolveLook({ layout: 'sheet', theme: 'default' }, [TEST_LAYOUT]);
    expect(t.themeId).toBe('nord');
  });
});
