// Setup (LOOK56, LOOK69): where the pool is configured. One title and lead, then one row of tabs above each list
// page, like Pool; the list pages carry no h1 of their own. Add and detail pages sit
// under /setup too but show no tabs: they have a breadcrumb back. Nothing that runs is shown here (see Pool).
import { Page, PageHeader, Tabs } from '@crsp/ui';
import { useFrameDrawsPages } from '../../shell/areaPages';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

export const SETUP_TABS = [
  { id: 'summary', label: 'Summary', to: '/setup/summary' },
  { id: 'machines', label: 'Machines', to: '/setup/machines' },
  { id: 'runners', label: 'Runners', to: '/setup/runners' },
  { id: 'images', label: 'Images and caches', to: '/setup/images' },
  { id: 'sizes', label: 'Size and backends', to: '/setup/sizes' },
  { id: 'repos', label: 'Pool setup', to: '/setup/repos' },
] as const;

/** The `crsp` command of a section, under the title where the layout shows command lines (CRSP511). */
const SETUP_CLI: Partial<Record<(typeof SETUP_TABS)[number]['id'], string>> = {
  machines: 'crsp machine list',
  runners: 'crsp runner list',
  repos: 'crsp repo list',
};

export function SetupLayout() {
  const navigate = useNavigate();
  const framed = useFrameDrawsPages();
  const { pathname } = useLocation();
  const segment = pathname.split('/')[2] ?? '';
  const current = SETUP_TABS.find((t) => t.id === segment)?.id ?? 'summary';
  return (
    <>
      <Page>
        <PageHeader
          title="Setup"
          lead="Machines, runners and sizes. Change things here."
          cli={SETUP_CLI[current]}
        />
        {framed ? null : (
          <Tabs
            label="Setup sections"
            section
            tabs={SETUP_TABS}
            current={current}
            onChange={(id) =>
              void navigate(SETUP_TABS.find((t) => t.id === id)?.to ?? '/setup/summary')
            }
          />
        )}
      </Page>
      <Outlet />
    </>
  );
}
