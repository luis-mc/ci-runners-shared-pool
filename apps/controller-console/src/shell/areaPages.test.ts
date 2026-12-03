// CRSP508: the sub-pages the Radar frame draws are the tabs the area's own pages show. The screens load on demand, so
// the shell keeps its own list; this test fails when one drifts from its screen.
import { describe, expect, it } from 'vitest';
import { ANALYTICS_TABS } from '../screens/analytics/AnalyticsLayout';
import { POOL_TABS } from '../screens/pool/PoolSection';
import { TABS as SETTINGS_TABS } from '../screens/settings/Settings';
import { SETUP_TABS } from '../screens/setup/SetupLayout';
import { AREAS } from './Shell';
import { AREA_PAGES, areasWithPages } from './areaPages';

const words = (pages: readonly { to: string; label: string }[]) =>
  pages.map((p) => [p.to, p.label]);

describe('the sub-pages of the areas', () => {
  it('are the tabs of Setup, Pool, Analytics and Settings, in order', () => {
    expect(words(AREA_PAGES['/setup'] ?? [])).toEqual(words(SETUP_TABS));
    expect(words(AREA_PAGES['/pool'] ?? [])).toEqual(words(POOL_TABS));
    expect(words(AREA_PAGES['/analytics'] ?? [])).toEqual(words(ANALYTICS_TABS));
    expect(words(AREA_PAGES['/settings'] ?? [])).toEqual(
      SETTINGS_TABS.map((t) => [`/settings/${t.id}`, t.label]),
    );
  });
  it('mark a page that is the start of another one as open on its own address only', () => {
    expect(AREA_PAGES['/pool']?.[0]).toMatchObject({ to: '/pool', end: true });
    expect(AREA_PAGES['/pool']?.[3]?.end).toBeUndefined();
    expect(AREA_PAGES['/analytics']?.[0]).toMatchObject({ to: '/analytics', end: true });
  });
  it('are added to the areas that have them and to no other', () => {
    const areas = areasWithPages(AREAS);
    expect(areas.map((a) => a.to)).toEqual(AREAS.map((a) => a.to));
    expect(areas.filter((a) => a.pages).map((a) => a.label)).toEqual([
      'Setup',
      'Pool',
      'Analytics',
      'Settings',
    ]);
    // The rail's own sub-pages (D161, CRSP509) are the same pages, in the same order.
    for (const a of areas.filter((x) => x.pages))
      expect(
        AREAS.find((x) => x.to === a.to)?.pages?.map((p) => [p.to, p.label]),
      ).toEqual(a.pages?.map((p) => [p.to, p.label]));
  });
});
