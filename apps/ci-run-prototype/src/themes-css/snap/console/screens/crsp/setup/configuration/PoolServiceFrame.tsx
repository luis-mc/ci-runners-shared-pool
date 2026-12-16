// LOOK329 (owner): Setup > Pool configuration has a tab row. Pool is the first tab (its own page); GitHub App, Images and
// Where jobs run are the shared services, each at its own address under Pool configuration. LOOK407 (D743): GitHub-hosted
// runners and AWS have their own tab, open only while that place is on in Where jobs run (LOOK408, D746: the AWS tab is also open
// while an account is connected); shut, the tab is shown disabled with the reason. A service tab is this
// frame (the page title, the lead and the tab row) around the service's existing page, which draws its body only.
// The page passes data only; the tabs are the shared `PageTabs` part.
import { Page, PageHeader } from '@snap/ui';
import type { ReactNode } from 'react';
import { AWS_PATH, GITHUB_PATH, HOSTED_PATH, IMAGES_PATH, POOL_PATH, WHERE_PATH } from '../../common/paths';
import { PageTabs, type PageTab } from '../../common/pageTabs';
import { POOL_WORDS as W } from './words';
import { PLACE_NAME, placeOf, usePlaces } from './placesApi';
import { useAwsConnected } from '../../../setup/awsApi';

export const POOL_TABS: readonly PageTab[] = [
  { id: 'pool', label: W.tabPool, to: POOL_PATH },
  { id: 'github', label: W.tabGithub, to: GITHUB_PATH },
  { id: 'images', label: W.tabImages, to: IMAGES_PATH },
  { id: 'where', label: W.tabWhere, to: WHERE_PATH },
  { id: 'hosted', label: W.tabHosted, to: HOSTED_PATH },
  { id: 'aws', label: W.tabAws, to: AWS_PATH },
];

export function PoolHead() {
  const places = usePlaces();
  const awsConnected = useAwsConnected();
  // LOOK408 (D746): the AWS tab is shut only when no account is connected and the place is off.
  const off = (id: 'hosted' | 'aws'): string | undefined =>
    places && !placeOf(places, id).enabled && !(id === 'aws' && awsConnected !== false)
      ? id === 'aws'
        ? W.tabAwsOffWhy
        : W.tabOffWhy(PLACE_NAME[id])
      : undefined;
  const tabs = POOL_TABS.map((t) =>
    t.id === 'hosted' || t.id === 'aws' ? { ...t, disabled: off(t.id) } : t,
  );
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
