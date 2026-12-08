// Setup > Shared services > GitHub App (LOOK192, prototype `GithubScreen`), tabs by CRSP772 (prototype
// `pages217.GithubAppScreen`, `GH_TABS`): Repositories, Webhooks, Permissions, People, Settings, at `?tab=` (none for
// Repositories). The console's real content is placed in them:
//   Repositories  what the App knows of each repository (the list read from GitHub) and the way to add one
//   Webhooks      whether webhooks deliver, and the last delivery of each repository
//   Permissions   what each installation lacks (the App's permissions come from GitHub per installation)
//   People        the people who may sign in, and the CLI tokens
//   Settings      the App and its health, the pool name, the pool per organization and the App key
import { Page, PageHeader } from '@crsp/ui';
import { QueryTabs, useQueryTab, type QueryTab } from '../crsp/common/queryTab';
import { later } from '../lazy';

const TabBody = later(
  () => import('../settings/SettingsScreens').then((m) => m.GithubTabBody),
  {
    loading: 'Loading',
  },
);

export const GITHUB_TABS: readonly QueryTab[] = [
  { id: 'repositories', label: 'Repositories' },
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'permissions', label: 'Permissions' },
  { id: 'people', label: 'People' },
  { id: 'settings', label: 'Settings' },
];

export function GithubPage() {
  const [tab, setTab] = useQueryTab(GITHUB_TABS);
  return (
    <Page>
      <PageHeader
        title="GitHub App"
        lead="The crsp App, whether its webhooks deliver, and the name of the pool."
      />
      <QueryTabs
        label="GitHub App sections"
        tabs={GITHUB_TABS}
        current={tab}
        onChange={setTab}
      />
      <TabBody tab={tab} />
    </Page>
  );
}
