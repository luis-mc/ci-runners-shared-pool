// Analytics (LOOK56): what could be better. Tabs: Suggestions, Insights, Charts, Run elsewhere. Something that is wrong
// now is in Doctor, not here.
import { Page, PageHeader, Tabs } from '@crsp/ui';
import { useFrameDrawsPages } from '../../shell/areaPages';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

export const ANALYTICS_TABS = [
  {
    id: 'suggestions',
    label: 'Suggestions',
    to: '/analytics',
    lead: 'Changes that would make the pool faster. Ranked by the time they save.',
  },
  {
    id: 'insights',
    label: 'Insights',
    to: '/analytics/insights',
    lead: 'Where the time goes, from past runs.',
  },
  {
    id: 'savings',
    label: 'Savings',
    to: '/analytics/savings',
    lead: 'Minutes and money the pool saved against GitHub-hosted runners.',
  },
  {
    id: 'compare',
    label: 'Compare',
    to: '/analytics/compare',
    lead: 'The same jobs on crsp and on GitHub-hosted runners.',
  },
  { id: 'charts', label: 'Charts', to: '/analytics/charts', lead: 'Numbers over time.' },
  {
    id: 'elsewhere',
    label: 'Run elsewhere',
    to: '/analytics/elsewhere',
    lead: 'Jobs that another runner ran, not your pool.',
  },
] as const;

export function AnalyticsLayout() {
  const navigate = useNavigate();
  const framed = useFrameDrawsPages();
  const { pathname } = useLocation();
  const segment = pathname.split('/')[2] ?? '';
  const tab = ANALYTICS_TABS.find((t) => t.id === segment) ?? ANALYTICS_TABS[0];
  return (
    <Page>
      <PageHeader title="Analytics" lead={tab.lead} />
      {framed ? null : (
        <Tabs
          label="Analytics sections"
          section
          tabs={ANALYTICS_TABS}
          current={tab.id}
          onChange={(id) =>
            void navigate(ANALYTICS_TABS.find((t) => t.id === id)?.to ?? '/analytics')
          }
        />
      )}
      <Outlet />
    </Page>
  );
}
