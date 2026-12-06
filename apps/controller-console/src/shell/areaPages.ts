// The sub-pages of each area (listed in `areas/<area>.ts`), for a layout that draws the second menu row itself (Radar, CRSP508). They are the tabs
// the area's own pages show (`SETUP_TABS`, `POOL_TABS`, `ANALYTICS_TABS` and the Settings tabs); the screens load on
// demand, so the lists are written here and `areaPages.test.ts` fails when one drifts from its screen.
import { useLayout, type NavItem } from '@crsp/ui';
import { analyticsArea } from './areas/analytics';
import { poolArea, poolPages } from './areas/pool';
import { settingsArea } from './areas/settings';
import { setupArea } from './areas/setup';

interface Page {
  to: string;
  label: string;
  end?: boolean | undefined;
}

/** A page whose address is the start of another page's (`/pool` before `/pool/history`) is open only on its own address. */
function withEnds(pages: readonly Page[]): Page[] {
  return pages.map((p) =>
    pages.some((o) => o !== p && o.to.startsWith(`${p.to}/`))
      ? { ...p, end: true }
      : { ...p },
  );
}

const pagesOf = (area: NavItem): [string, Page[]] => [
  area.to,
  withEnds(area.pages ?? []),
];

/** The sub-pages of the areas whose pages do not change with the layout (Setup, Analytics, Settings). */
export const AREA_PAGES: Readonly<Record<string, readonly Page[]>> = Object.fromEntries(
  [setupArea, analyticsArea, settingsArea]
    .map(pagesOf)
    .filter(([, pages]) => pages.length > 0),
);

/**
 * The areas of the window with their sub-pages. The pages of Now follow the layout: its visual page has the name and
 * address of the layout (Q-N4, `poolPages`).
 */
export function areasWithPages(
  areas: readonly NavItem[],
  slug: Parameters<typeof poolPages>[0],
): NavItem[] {
  return areas.map((a) => {
    const pages = a.to === poolArea.to ? withEnds(poolPages(slug)) : AREA_PAGES[a.to];
    return pages ? { ...a, pages } : a;
  });
}

/** True when the layout in use draws the sub-pages of the area in its own frame (Radar, Prompt), so the page leaves its tab row out. */
export function useFrameDrawsPages(): boolean {
  const slug = useLayout().slug;
  return slug === 'radar' || slug === 'prompt';
}
