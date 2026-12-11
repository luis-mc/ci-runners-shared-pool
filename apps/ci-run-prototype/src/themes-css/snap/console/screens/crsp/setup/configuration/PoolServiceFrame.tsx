// LOOK329 (owner): Setup > Pool configuration has a tab row. Pool is the first tab (its own page); GitHub App, Images and
// Cloud connectors are the shared services, each at its own address under Pool configuration. A service tab is this
// frame (the page title, the lead and the tab row) around the service's existing page, which draws its body only.
// The page passes data only; the tabs are the shared `PageTabs` part.
import { Page, PageHeader } from '@snap/ui';
import type { ReactNode } from 'react';
import { CLOUD_PATH, GITHUB_PATH, IMAGES_PATH, POOL_PATH } from '../../common/paths';
import { PageTabs, type PageTab } from '../../common/pageTabs';
import { POOL_WORDS as W } from './words';

export const POOL_TABS: readonly PageTab[] = [
  { id: 'pool', label: W.tabPool, to: POOL_PATH },
  { id: 'github', label: W.tabGithub, to: GITHUB_PATH },
  { id: 'images', label: W.tabImages, to: IMAGES_PATH },
  { id: 'cloud', label: W.tabCloud, to: CLOUD_PATH },
];

export function PoolHead() {
  return (
    <>
      <PageHeader title={W.title} lead={W.lead} />
      <PageTabs label={W.tabsLabel} tabs={POOL_TABS} />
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
