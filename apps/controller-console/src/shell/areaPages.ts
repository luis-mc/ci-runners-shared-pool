// The sub-pages of each area (listed in `areas/<area>.ts`), for a layout that draws the second menu row itself (Radar,
// CRSP508) and for the shell's tab row (`AreaTabs`). The pages are the same in every layout (CRSP724: the layout's visual
// is a view of Runs and Jobs, not a page), so `areas/*.ts` is the one list and `areaPages.test.ts` checks it.
import { useLayout, type NavItem } from '@crsp/ui';
import { analyticsArea } from './areas/analytics';
import { crspArea } from './areas/crsp';
import { poolArea } from './areas/pool';
import { settingsArea } from './areas/settings';
import { setupArea } from './areas/setup';

interface Page {
  to: string;
  label: string;
  end?: boolean | undefined;
  also?: readonly string[] | undefined;
}

/** A page whose address is the start of another page's (`/pool/machines` before `/pool/machines/issues`) is open only on its own address. */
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

/** The sub-pages of the areas that have some (Pool, Setup). */
export const AREA_PAGES: Readonly<Record<string, readonly Page[]>> = Object.fromEntries(
  [crspArea, poolArea, setupArea, analyticsArea, settingsArea]
    .map(pagesOf)
    .filter(([, pages]) => pages.length > 0),
);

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
