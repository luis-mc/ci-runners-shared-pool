// Setup (LOOK192, owner choice D300): where the pool is configured, in three tabs drawn with the shared tab row:
// Repositories, Pool and Shared services. One title and lead above them; the three tab pages carry no h1 of their own.
// Every other Setup page (add, detail, wizard) sits outside this layout and shows one place line with a way back.
import { Page, PageHeader, Tabs } from '@crsp/ui';
import { useFrameDrawsPages } from '../../shell/areaPages';
import { POOL_PATH, REPOSITORIES_PATH, SHARED_PATH } from '../../shell/areas/setup';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

export const SETUP_TABS = [
  { id: 'repositories', label: 'Repositories', to: REPOSITORIES_PATH },
  { id: 'pool', label: 'Pool', to: POOL_PATH },
  { id: 'shared', label: 'Shared services', to: SHARED_PATH },
] as const;

type TabId = (typeof SETUP_TABS)[number]['id'];

/** The `crsp` command of a tab, under the title where the layout shows command lines (CRSP511). */
const SETUP_CLI: Partial<Record<TabId, string>> = {
  repositories: 'crsp repo list',
  pool: 'crsp machine list',
};

export function SetupLayout() {
  const navigate = useNavigate();
  const framed = useFrameDrawsPages();
  const { pathname } = useLocation();
  const segment = pathname.split('/')[2] ?? '';
  const current: TabId = SETUP_TABS.find((t) => t.id === segment)?.id ?? 'repositories';
  return (
    <>
      <Page>
        <PageHeader
          title="Setup"
          lead="Repositories, the pool and the services every machine shares. Change things here."
          cli={SETUP_CLI[current]}
        />
        {framed ? null : (
          <Tabs
            label="Setup sections"
            section
            tabs={SETUP_TABS}
            current={current}
            onChange={(id) =>
              void navigate(SETUP_TABS.find((t) => t.id === id)?.to ?? REPOSITORIES_PATH)
            }
          />
        )}
      </Page>
      <Outlet />
    </>
  );
}
