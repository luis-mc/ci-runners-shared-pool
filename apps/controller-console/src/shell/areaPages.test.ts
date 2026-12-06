// CRSP508: the sub-pages the Radar frame draws are the tabs the area's own pages show. The screens load on demand, so
// the shell keeps its own list; this test fails when one drifts from its screen.
import { VISUALS } from '@crsp/ui/visuals';
import { describe, expect, it } from 'vitest';
import { poolTabs } from '../screens/pool/PoolSection';
import { SETUP_TABS } from '../screens/setup/SetupLayout';
import { AREAS } from './Shell';
import { AREA_PAGES, areasWithPages } from './areaPages';

const words = (pages: readonly { to: string; label: string }[]) =>
  pages.map((p) => [p.to, p.label]);

describe('the sub-pages of the areas', () => {
  it('are the tabs of Setup and Now, in order, for every layout', () => {
    expect(words(AREA_PAGES['/setup'] ?? [])).toEqual(words(SETUP_TABS));
    for (const slug of Object.keys(VISUALS) as (keyof typeof VISUALS)[]) {
      const pool = areasWithPages(AREAS, slug).find((a) => a.to === '/pool');
      expect(words(pool?.pages ?? [])).toEqual(words(poolTabs(slug)));
    }
    // LOOK173: Analytics has no tab row; its pages are rows on the landing.
    expect(AREA_PAGES['/analytics']).toBeUndefined();
    // LOOK130: Settings is one list, so it has no sub-pages; each setting opens from the list.
    expect(AREA_PAGES['/settings']).toBeUndefined();
  });
  it('name the visual page after the layout (Q-N4)', () => {
    const pages = areasWithPages(AREAS, 'radar').find((a) => a.to === '/pool')?.pages;
    expect(pages?.map((p) => p.label)).toEqual([
      'Now',
      'History',
      VISUALS.radar.name,
      'Machines',
    ]);
    expect(pages?.[2]?.to).toBe(`/pool/${VISUALS.radar.path}`);
  });
  it('are added to the areas that have them and to no other', () => {
    const areas = areasWithPages(AREAS, 'bulletin');
    expect(areas.map((a) => a.to)).toEqual(AREAS.map((a) => a.to));
    expect(areas.filter((a) => a.pages).map((a) => a.label)).toEqual(['Now', 'Setup']);
  });
  it('lists Now first and no Overview area', () => {
    expect(AREAS.map((a) => a.label)).toEqual([
      'Now',
      'Setup',
      'Doctor',
      'Analytics',
      'Settings',
      'Help',
    ]);
  });
});
