// LOOK329 (owner): Setup > Pool configuration has a tab row. Pool is the first tab (its own page); GitHub App, Images, Where jobs
// run, GitHub-hosted runners (LOOK407, D743) and AWS (LOOK473) are the shared services, each at its own address under Pool
// configuration. LOOK428: the tab of a place that is off is not shut; its page says so. LOOK447 (owner 21 Dec): the tab of a place that is
// Off is struck through and says Off, the same rule for every place tab (GitHub-hosted runners, AWS).
// A service tab is this
// frame (the page title, the lead and the tab row) around the service's existing page, which draws its body only.
// The page passes data only; the tabs are the shared `PageTabs` part.
import { Page, PageHeader } from '@crsp/ui';
import type { ReactNode } from 'react';
import { GITHUB_PATH, IMAGES_PATH, POOL_PATH, SIZES_PATH } from '../../common/paths';
import { AWS_PATH, HOSTED_PATH, WHERE_PATH } from './configPaths';
import { PageTabs, type PageTab } from '../../common/pageTabs';
import { placeOf, usePlaces, type PlaceId } from './placesApi';
import { POOL_WORDS as W } from './words';

export const POOL_TABS: readonly PageTab[] = [
  { id: 'pool', label: W.tabPool, to: POOL_PATH },
  { id: 'github', label: W.tabGithub, to: GITHUB_PATH },
  { id: 'images', label: W.tabImages, to: IMAGES_PATH },
  { id: 'sizes', label: W.tabSizes, to: SIZES_PATH },
  { id: 'where', label: W.tabWhere, to: WHERE_PATH },
  { id: 'hosted', label: W.tabHosted, to: HOSTED_PATH },
  { id: 'aws', label: W.tabAws, to: AWS_PATH },
];

/** The tab of each place, by the place it shows (the one rule: an Off place has its tab struck through). */
const PLACE_TAB: Partial<Record<string, PlaceId>> = { hosted: 'hosted', aws: 'aws' };

export function PoolHead() {
  const places = usePlaces();
  const tabs = POOL_TABS.map((t) => {
    const place = PLACE_TAB[t.id];
    return places && place && !placeOf(places, place).enabled
      ? { ...t, off: W.tabOff }
      : t;
  });

  return (
    <>
      <PageHeader title={W.title} lead={W.lead} />
      <PageTabs label={W.tabsLabel} tabs={tabs} />
    </>
  );
}

export function PoolServiceFrame({ children }: { children: ReactNode }) {
  return (
    <Page>
      <PoolHead />
      {children}
    </Page>
  );
}
