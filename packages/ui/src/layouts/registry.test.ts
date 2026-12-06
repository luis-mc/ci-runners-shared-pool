import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEME_CHOICES } from '../themes';
import {
  DEFAULT_LAYOUT_SLUG,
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
  it('are the 10, Terminal first, Bulletin the default (CRSP558)', () => {
    expect(LAYOUT_SLUGS).toHaveLength(10);
    expect(new Set(LAYOUT_SLUGS).size).toBe(10);
    expect(LAYOUT_SLUGS[0]).toBe('current');
    expect(DEFAULT_LAYOUT_SLUG).toBe('bulletin');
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
  it('holds the registered layouts, each slug once, and the rest pending', () => {
    expect(LAYOUTS.map((l) => l.slug)).toEqual([...LAYOUT_SLUGS]);
    expect(PENDING_LAYOUT_SLUGS).toHaveLength(LAYOUT_SLUGS.length - LAYOUTS.length);
    expect(PENDING_LAYOUT_SLUGS).not.toContain('current');
    expect(PENDING_LAYOUT_SLUGS).toEqual([]);
  });

  it('gives each entry a known default theme and a root class', () => {
    for (const l of LAYOUTS) {
      // A layout paints in a THEME_CHOICES id (Terminal) or in its own `<slug>-default` theme (theme.ts of its folder).
      expect([...THEME_CHOICES.map((t) => t.id), defaultThemeAlias(l.slug)]).toContain(
        l.theme,
      );
      expect(l.rootClass).toMatch(/^layout-[a-z]+$/);
    }
    expect(LAYOUTS[0]?.rootClass).toBe('layout-terminal');
    expect(LAYOUTS[0]?.theme).toBe('terminal-dracula');
  });

  it('keeps the test layout out of the registry', () => {
    expect(LAYOUTS).not.toContain(TEST_LAYOUT);
  });

  it('falls back to Bulletin for an unknown or missing slug, and keeps a chosen one', () => {
    expect(layoutOf('current').slug).toBe('current');
    expect(layoutOf('nope').slug).toBe('bulletin');
    expect(layoutOf(undefined).slug).toBe('bulletin');
    expect(layoutOf(42).slug).toBe('bulletin');
    expect(layoutOf('neon').slug).toBe('neon');
    expect(layoutOf('radar').slug).toBe('radar');
  });

  it('knows the ten layouts and none of the six removed ones (LOOK175)', () => {
    expect(LAYOUT_SLUGS).toHaveLength(10);
    for (const gone of ['classic', 'tree', 'pulse', 'ledger', 'greenhouse', 'poolmap']) {
      expect(isLayoutSlug(gone)).toBe(false);
      expect(layoutOf(gone).slug).toBe('bulletin');
      const look = resolveLook({ layout: gone, theme: `${gone}-default` });
      expect(look.layout.slug).toBe('bulletin');
      expect(look.themeId).toBe('bulletin-default');
    }
  });
});

describe('resolveLook', () => {
  it('gives the contract defaults with no record', () => {
    for (const none of [undefined, null, {}]) {
      const look = resolveLook(none);
      expect(look.layout.slug).toBe('bulletin');
      expect(look.themeId).toBe('bulletin-default');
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
    expect(look.layout.slug).toBe('bulletin');
    expect(look.themeId).toBe('bulletin-default');
    expect(look.mode).toBe('system');
    expect(look.textSize).toBe(100);
    expect(look.graphs).toBe('blocks');
  });

  it('keeps a chosen Terminal layout and its own theme (CRSP558)', () => {
    const look = resolveLook({ layout: 'current', theme: 'default' });
    expect(look.layout.slug).toBe('current');
    expect(look.themeId).toBe('terminal-dracula');
  });

  it('paints the layout default theme for the stored word "default"', () => {
    expect(resolveLook({ layout: 'current', theme: 'default' }).themeId).toBe(
      'terminal-dracula',
    );
    expect(resolveLook({ layout: 'current', theme: 'current-default' }).themeId).toBe(
      'terminal-dracula',
    );
    const t = resolveLook({ layout: 'sheet', theme: 'default' }, [TEST_LAYOUT]);
    expect(t.themeId).toBe('nord');
  });
});
