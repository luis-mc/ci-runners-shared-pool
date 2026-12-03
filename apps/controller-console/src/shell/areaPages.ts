// The sub-pages of each area, for a layout that draws the second menu row itself (Radar, CRSP508). They are the tabs
// the area's own pages show (`SETUP_TABS`, `POOL_TABS`, `ANALYTICS_TABS` and the Settings tabs); the screens load on
// demand, so the lists are written here and `areaPages.test.ts` fails when one drifts from its screen.
import { useLayout, type NavItem } from '@crsp/ui';

interface Page {
  to: string;
  label: string;
  end?: boolean;
}

/** A page whose address is the start of another page's (`/pool` before `/pool/jobs`) is open only on its own address. */
function withEnds(pages: readonly Page[]): Page[] {
  return pages.map((p) =>
    pages.some((o) => o !== p && o.to.startsWith(`${p.to}/`))
      ? { ...p, end: true }
      : { ...p },
  );
}

export const AREA_PAGES: Readonly<Record<string, readonly Page[]>> = {
  '/setup': withEnds([
    { to: '/setup/summary', label: 'Summary' },
    { to: '/setup/machines', label: 'Machines' },
    { to: '/setup/runners', label: 'Runners' },
    { to: '/setup/images', label: 'Images and caches' },
    { to: '/setup/size', label: 'Size and backends' },
    { to: '/setup/pool', label: 'Pool setup' },
  ]),
  '/pool': withEnds([
    { to: '/pool', label: 'Overview' },
    { to: '/pool/live', label: 'Live' },
    { to: '/pool/queue', label: 'Queue Analysis' },
    { to: '/pool/jobs', label: 'Jobs' },
    { to: '/pool/machines', label: 'Machines' },
  ]),
  '/analytics': withEnds([
    { to: '/analytics', label: 'Suggestions' },
    { to: '/analytics/insights', label: 'Insights' },
    { to: '/analytics/savings', label: 'Savings' },
    { to: '/analytics/compare', label: 'Compare' },
    { to: '/analytics/charts', label: 'Charts' },
    { to: '/analytics/elsewhere', label: 'Run elsewhere' },
  ]),
  '/settings': withEnds([
    { to: '/settings/access', label: 'Access' },
    { to: '/settings/repositories', label: 'Repositories' },
    { to: '/settings/themes', label: 'Look' },
    { to: '/settings/networking', label: 'Networking' },
    { to: '/settings/updates', label: 'Updates' },
    { to: '/settings/data', label: 'Data' },
    { to: '/settings/audit', label: 'Audit log' },
  ]),
};

/** The areas of the window with their sub-pages. */
export function areasWithPages(areas: readonly NavItem[]): NavItem[] {
  return areas.map((a) => {
    const pages = AREA_PAGES[a.to];
    return pages ? { ...a, pages } : a;
  });
}

/** True when the layout in use draws the sub-pages of the area in its own frame (Radar, Prompt), so the page leaves its tab row out. */
export function useFrameDrawsPages(): boolean {
  const slug = useLayout().slug;
  return slug === 'radar' || slug === 'prompt';
}
