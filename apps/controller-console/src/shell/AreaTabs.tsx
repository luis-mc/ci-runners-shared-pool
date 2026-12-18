// CRSP724 WP0 (prototype `AreaTabs`): the area's second row: the shared `Tabs`, current by the address. A layout with a
// rail menu or a phone gets none (the menu draws the pages). LOOK352: Radar and Prompt get the row too (they drew none, as no
// layout draws the pages in its own frame since D442; the prototype shows the row in every layout). A run,
// a job, a machine or a runner page belongs to the area's page it opens from (a run is under Runs), so the row stays.
import { Tabs, useMenuPlacement, type NavItem } from '@crsp/ui';
import { useLocation, useNavigate } from 'react-router-dom';
import { cameFromPage, rememberCameFrom } from './cameFrom';
import { useNarrow } from './useNarrow';

const isAt = (pathname: string, to: string, end?: boolean): boolean =>
  end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);

interface PageLike {
  to: string;
  end?: boolean | undefined;
  also?: readonly string[] | undefined;
}
/** A page is open at its own address or at one of its `also` addresses (a run page is under Timeline; LOOK350). */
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

/** The page of the area the address is in: the longest address wins. */
export function pageHere(
  pathname: string,
  area: NavItem,
): { to: string; label: string; also?: readonly string[] | undefined } | undefined {
  return [...(area.pages ?? [])]
    .filter((p) => pageIsAt(pathname, p))
    .sort((a, b) => b.to.length - a.to.length)[0];
}

/**
 * LOOK449: the tab to light. A run or job page is open only through `also` (it is under Timeline); it keeps lit the page the
 * person came from (Board, History, Repositories), and Timeline when there is none. `pageHere` stays as it was: the frame's
 * trail (Shell) reads the steps below the address of the page it answers.
 */
export function litPage(pathname: string, area: NavItem): string | undefined {
  const pages = area.pages ?? [];
  const direct = [...pages]
    .filter((p) => isAt(pathname, p.to, p.end))
    .sort((a, b) => b.to.length - a.to.length)[0];
  if (direct) {
    rememberCameFrom(direct.to);
    return direct.to;
  }
  const alsoPage = pageHere(pathname, area);
  // Only a page that is open through `also` (a run or job page) keeps another tab lit; the area's own address does not.
  return (alsoPage?.also?.length ? (cameFromPage(pages) ?? alsoPage) : alsoPage)?.to;
}

export function AreaTabs({ areas }: { areas: readonly NavItem[] }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const rail = useMenuPlacement() === 'rail';
  // CRSP772: on a phone the shared phone menu draws the area's pages as its own row of tabs (LOOK224).
  const narrow = useNarrow();
  if (rail || narrow) return null;
  const area = areaHere(pathname, areas);
  if (!area?.pages) return null;
  const current = litPage(pathname, area) ?? area.pages[0]?.to ?? '';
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
