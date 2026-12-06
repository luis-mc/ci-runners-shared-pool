// The Pool tab row (LOOK176, port plan P16): Now, History, the layout's visual and Machines, above each page of the
// area. The pages draw their own title; this layout draws only the row (the shared tab row), and a layout that draws the
// sub-pages in its own frame (Radar, Prompt) gets none. Nothing is configured here (Setup does that).
import { Page, Tabs, useLayout } from '@crsp/ui';
import { VISUALS } from '@crsp/ui/visuals';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useFrameDrawsPages } from '../../shell/areaPages';
import { HISTORY_PAGE, MACHINES_PAGE, NOW_PAGE } from './paths';

export interface PoolTab {
  id: string;
  label: string;
  to: string;
}

/** The tabs of the area: the visual's name and address come from the active layout (Q-N4). */
export function poolTabs(slug: keyof typeof VISUALS): readonly PoolTab[] {
  const visual = VISUALS[slug];
  return [
    { id: 'now', label: 'Now', to: NOW_PAGE },
    { id: 'history', label: 'History', to: HISTORY_PAGE },
    { id: 'visual', label: visual.name, to: `/pool/${visual.path}` },
    { id: 'machines', label: 'Machines', to: MACHINES_PAGE },
  ];
}

/** Which tab the address belongs to: `/`, `/pool` and `/pool/now` are Now. */
export function currentTab(pathname: string, tabs: readonly PoolTab[]): string {
  const segment = pathname.split('/')[2] ?? '';
  if (segment === '') return 'now';
  return tabs.find((t) => t.to.split('/')[2] === segment)?.id ?? 'now';
}

export function PoolSection() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const slug = useLayout().slug;
  const framed = useFrameDrawsPages();
  const tabs = poolTabs(slug);
  const current = currentTab(pathname, tabs);
  return (
    <>
      {framed ? null : (
        <Page>
          <Tabs
            label="Pool pages"
            section
            tabs={tabs}
            current={current}
            onChange={(id) =>
              void navigate(tabs.find((t) => t.id === id)?.to ?? NOW_PAGE)
            }
          />
        </Page>
      )}
      <Outlet />
    </>
  );
}
