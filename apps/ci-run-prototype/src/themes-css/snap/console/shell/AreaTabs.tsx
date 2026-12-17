// CRSP724 WP0 (prototype `AreaTabs`): the area's second row for a layout whose frame does not draw it: the shared `Tabs`,
// current by the address. A layout that draws the pages in its frame (Radar, Prompt) or in a rail menu gets none. A run,
// a job, a machine or a runner page belongs to the area's page it opens from (a run is under Runs), so the row stays.
import { Tabs, useMenuPlacement, type NavItem } from '@snap/ui';
import { useLocation, useNavigate } from 'react-router-dom';
import { useFrameDrawsPages } from './areaPages';

const isAt = (pathname: string, to: string, end?: boolean): boolean =>
  end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);

interface PageLike {
  to: string;
  end?: boolean | undefined;
  also?: readonly string[] | undefined;
}
/** A page is open at its own address or at one of its `also` addresses (a run page is under Timeline). */
export const pageIsAt = (pathname: string, p: PageLike): boolean =>
  isAt(pathname, p.to, p.end) || (p.also ?? []).some((a) => isAt(pathname, a));

/** The area an address belongs to by one of its pages (Runs is Pool although Pool opens on Repositories). */
export function areaHere(
  pathname: string,
  areas: readonly NavItem[],
): NavItem | undefined {
  return (
    areas.find((a) => (a.pages ?? []).some((p) => pageIsAt(pathname, p))) ??
    // CRSP738: an area's own address (`/pool`, Setup's first page) is in the area although no page has that address.
    areas.find((a) => a.pages !== undefined && pathname === a.to)
  );
}

/**
 * The page of the area the address is in: the longest address wins. LOOK449: a run or job page is open only through `also` (it is under
 * Timeline); it keeps lit the page of the area the person came from (Board, History, Repositories), and Timeline when there is none.
 */
let cameFrom: string | undefined;
export function pageHere(
  pathname: string,
  area: NavItem,
): { to: string; label: string; also?: readonly string[] | undefined } | undefined {
  const pages = area.pages ?? [];
  const direct = [...pages]
    .filter((p) => isAt(pathname, p.to, (p as PageLike).end))
    .sort((a, b) => b.to.length - a.to.length)[0];
  if (direct) {
    cameFrom = direct.to;
    return direct;
  }
  const also = [...pages]
    .filter((p) => pageIsAt(pathname, p))
    .sort((a, b) => b.to.length - a.to.length)[0];
  return (cameFrom ? pages.find((p) => p.to === cameFrom) : undefined) ?? also;
}

export function AreaTabs({ areas }: { areas: readonly NavItem[] }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const framed = useFrameDrawsPages();
  const rail = useMenuPlacement() === 'rail';
  if (framed || rail) return null;
  const area = areaHere(pathname, areas);
  if (!area?.pages) return null;
  const current = pageHere(pathname, area)?.to ?? area.pages[0]?.to ?? '';
  return (
    <Tabs
      label={`${area.label} sections`}
      section
      tabs={area.pages.map((p) => ({ id: p.to, label: p.label }))}
      current={current}
      onChange={(to) => void navigate(to)}
    />
  );
}
