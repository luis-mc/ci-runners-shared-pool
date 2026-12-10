/**
 * LOOK128 (owner D191): the parity table holds the scope of a release and nothing else.
 *  - Radar: every page x every preset at 1300 and 393 px; Terminal and Bulletin: the default preset; smoke: all 16
 *    layouts at 1300 px;
 *  - every prototype address carries `pause=1` and a fixed clock (a preset, or `t=`);
 *  - the pages are the ones the owner named, at the prototype's addresses.
 */
import { describe, expect, it } from 'vitest';
import {
  DOCTOR_PRESETS,
  LAYOUT_SLUGS,
  PAGES,
  PRESET_T,
  WIDTHS,
  allEntries,
  entries,
} from './parity/presets';

describe('parity table', () => {
  it('names each pair once', () => {
    const ids = allEntries().map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('always pauses the prototype and fixes its clock', () => {
    for (const e of allEntries()) {
      const q = new URLSearchParams(e.protoUrl.split('?').slice(1).join('?'));
      expect(q.get('pause'), e.id).toBe('1');
      expect(q.has('preset') !== q.has('t'), e.id).toBe(true);
      if (q.has('preset'))
        expect(PRESET_T[q.get('preset') ?? ''], e.id).toBeGreaterThan(0);
    }
  });

  it('runs the Radar matrix: every page, every preset, both widths', () => {
    const radar = entries('radar');
    expect(new Set(radar.map((e) => e.layout))).toEqual(new Set(['radar']));
    expect(new Set(radar.map((e) => e.width))).toEqual(
      new Set(WIDTHS.map((w) => w.width)),
    );
    for (const preset of DOCTOR_PRESETS)
      for (const width of [1300, 393])
        expect(
          radar.some(
            (e) => e.page.id === 'doctor' && e.preset === preset && e.width === width,
          ),
          `${preset} ${width}`,
        ).toBe(true);
  });

  it('runs Terminal and Bulletin on the default preset only', () => {
    for (const [scope, layout] of [
      ['terminal', 'current'],
      ['bulletin', 'bulletin'],
    ] as const) {
      const list = entries(scope);
      expect(list.length).toBeGreaterThan(0);
      for (const e of list) {
        expect(e.layout).toBe(layout);
        expect(e.preset).toBe('default');
      }
    }
  });

  it('smokes all 10 layouts at 1300 px', () => {
    const smoke = entries('smoke');
    expect(smoke.map((e) => e.layout)).toEqual([...LAYOUT_SLUGS]);
    expect(LAYOUT_SLUGS).toHaveLength(10);
    expect(new Set(smoke.map((e) => e.width))).toEqual(new Set([1300]));
  });

  it('covers the pages of the owner brief at the prototype addresses', () => {
    const paths = PAGES.map((p) => p.path);
    for (const want of [
      '/setup/repositories',
      '/setup/pool/sizes',
      '/setup/repositories/add',
      '/setup/pool/runners',
      '/setup/shared/images',
      '/setup/pool/machines/add',
      '/doctor',
      '/analytics',
      '/analytics/suggestions',
      '/analytics/savings',
      '/analytics/compare',
      '/analytics/charts',
      '/analytics/elsewhere',
      '/settings',
      '/settings/audit',
      '/help/what',
      '/help/how-crsp-picks',
      '/help/fix-docker',
      '/help/words',
    ])
      expect(paths, want).toContain(want);
    // By design the prototype sends /setup to its first tab; the console's /setup is that landing (CRSP696).
    const setup = PAGES.find((p) => p.id === 'setup');
    expect(setup?.path).toBe('/setup/repositories');
    expect(setup?.consolePath).toBe('/setup');
    expect(paths).not.toContain('/setup');
    expect(
      PAGES.some(
        (p) =>
          /^\/setup\/pool\/machines\/[^/]+$/.test(p.path) && !p.path.endsWith('/add'),
      ),
    ).toBe(true);
    expect(PAGES.some((p) => /^\/setup\/repositories\/[^/]+\/[^/]+$/.test(p.path))).toBe(
      true,
    );
    expect(PAGES.filter((p) => p.area === 'settings')).toHaveLength(4);
    expect(PAGES.filter((p) => p.area === 'help')).toHaveLength(4);
  });

  it('compares each Analytics page in 24h, 14d and 90d', () => {
    for (const p of PAGES.filter((x) => x.area === 'analytics' && x.ranged)) {
      const ranges = entries('radar')
        .filter((e) => e.page.id === p.id && e.width === 1300)
        .map((e) => e.range);
      expect(ranges, p.id).toEqual(['24h', '14d', '90d']);
    }
  });

  it('has a Doctor leftovers confirmation', () => {
    // The prototype says 'Remove the leftovers', the console 'Remove N items' (by design, CRSP696); the runner reads the name as a pattern.
    const steps = PAGES.find((p) => p.id === 'doctor-leftovers')?.steps;
    expect(steps).toHaveLength(1);
    expect(steps?.[0]?.kind).toBe('press');
    const name = steps?.[0] && 'name' in steps[0] ? steps[0].name : '';
    const button = new RegExp(name);
    for (const label of ['Remove the leftovers', 'Remove 1 item', 'Remove 12 items'])
      expect(button.test(label), label).toBe(true);
    for (const label of ['Remove', 'Remove items', 'Remove 3 items now'])
      expect(button.test(label), label).toBe(false);
  });
});

describe('parity themes scope (LOOK260, D442)', () => {
  it('is 10 layouts x every page x 360, 393 and 1300 px, in the default colours', () => {
    const list = entries('themes');
    expect(new Set(list.map((e) => e.layout))).toEqual(new Set(LAYOUT_SLUGS));
    expect(new Set(list.map((e) => e.width))).toEqual(new Set([360, 393, 1300]));
    const pages = new Set(list.map((e) => e.page.id));
    expect(list).toHaveLength(LAYOUT_SLUGS.length * pages.size * 3);
    expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
    for (const e of list) {
      const q = new URLSearchParams(e.protoUrl.split('?')[1]);
      expect(e.protoUrl.startsWith('/themes-css/?'), e.id).toBe(true);
      expect(q.get('scheme'), e.id).toBe('terminal-dracula');
      expect(q.get('page'), e.id).toBe(e.consoleUrl);
    }
  });

  it('puts the 13 views of Runs in the fixed order', () => {
    const views = entries('themes')
      .filter((e) => e.layout === 'current' && e.width === 1300)
      .map((e) => e.page.id)
      .filter((id) => id.startsWith('runs-'));
    expect(views).toEqual([
      'runs-timeline',
      'runs-steps',
      'runs-board',
      'runs-radar',
      'runs-tree',
      'runs-table',
      'runs-map',
      'runs-gates',
      'runs-telemetry',
      'runs-yard',
      'runs-session',
      'runs-worksheet',
    ]);
  });

  it('stays out of allEntries, which holds the legacy scopes with a paused prototype', () => {
    expect(allEntries().some((e) => e.scope === 'themes')).toBe(false);
  });
});
