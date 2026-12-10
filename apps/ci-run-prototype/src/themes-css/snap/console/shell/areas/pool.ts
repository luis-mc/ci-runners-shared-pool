// The nav item of Pool and its pages (CRSP724, prototype LOOK210): the reporting area. It opens on Repositories; Runs
// and Jobs are Pool too (`areaHere`). Live and History are a switch inside each page, not menu pages; the layout's visual
// is a view of Runs and Jobs. One module per area (LOOK129).
import type { NavItem } from '@snap/ui';
import {
  JOBS_LIVE,
  POOL_MAP,
  POOL_RADAR,
  REPOSITORIES_LIVE,
  RUNS_LIVE,
} from '../../screens/crsp/common/paths';

export const poolArea: NavItem = {
  to: REPOSITORIES_LIVE,
  label: 'Pool',
  pages: [
    { to: REPOSITORIES_LIVE, label: 'Repositories' },
    { to: RUNS_LIVE, label: 'Runs' },
    { to: POOL_RADAR, label: 'Radar' },
    { to: POOL_MAP, label: 'Pool map' },
    { to: JOBS_LIVE, label: 'Jobs' },
  ],
};
