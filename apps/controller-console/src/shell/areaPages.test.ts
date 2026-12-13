// CRSP724: the sub-pages of the areas are the pages of the prototype's menu: Pool (Repositories, Runs, Jobs) and Setup (five
// tabs). The list lives in `areas/*.ts`; this test fails when the menu drifts from what the design says.
import { describe, expect, it } from 'vitest';
import { AREAS } from './Shell';
import { AREA_PAGES, areasWithPages } from './areaPages';

const words = (pages: readonly { to: string; label: string }[] = []) =>
  pages.map((p) => [p.to, p.label]);

describe('the sub-pages of the areas', () => {
  it('are the six pages of Pool and the five of Setup, in order', () => {
    const pool = areasWithPages(AREAS).find((a) => a.label === 'Pool');
    expect(words(pool?.pages)).toEqual([
      ['/repositories', 'Repositories'],
      ['/pool/timeline', 'Timeline'],
      ['/pool/board', 'Board'],
      ['/pool/radar', 'Radar'],
      ['/pool/map', 'Pool map'],
      ['/pool/history', 'History'],
    ]);
    expect(words(AREA_PAGES['/pool'])).toEqual([
      ['/pool/repositories', 'Repositories'],
      ['/pool/configuration', 'Pool configuration'],
      ['/pool/machines', 'Machines'],
      ['/pool/runners', 'Runners'],
      ['/pool/shared', 'Shared services'],
    ]);
  });
  it('lists CRSP first, then Pool and Setup', () => {
    expect(AREAS.map((a) => a.label)).toEqual([
      'CRSP',
      'Pool',
      'Setup',
      'Doctor',
      'Analytics',
      'Settings',
      'Help',
    ]);
  });
});
