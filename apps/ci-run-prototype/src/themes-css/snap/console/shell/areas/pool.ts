// The nav item of Pool and its pages (CRSP724, prototype LOOK210): the reporting area. It opens on Repositories; Timeline,
// Board and History each show Runs or Jobs (`?show=jobs`), and a run or job page is under Timeline (`also`). One module per area (LOOK129).
import type { NavItem } from '@snap/ui';
import {
  POOL_BOARD,
  POOL_HISTORY,
  POOL_MAP,
  POOL_RADAR,
  POOL_TIMELINE,
  REPOSITORIES_LIVE,
  RUNS_LIVE,
} from '../../screens/crsp/common/paths';

export const poolArea: NavItem = {
  to: REPOSITORIES_LIVE,
  label: 'Pool',
  pages: [
    { to: REPOSITORIES_LIVE, label: 'Repositories' },
    // D532/D533 (LOOK304): one flat row. A run or job page (`/runs/<run>`) is under Timeline.
    { to: POOL_TIMELINE, label: 'Timeline', also: [RUNS_LIVE] },
    { to: POOL_BOARD, label: 'Board' },
    { to: POOL_RADAR, label: 'Radar' },
    { to: POOL_MAP, label: 'Pool map' },
    { to: POOL_HISTORY, label: 'History' },
  ],
};
