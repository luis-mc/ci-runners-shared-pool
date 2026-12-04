// The nav item of Pool and its sub-pages (the tabs of `POOL_TABS`). One module per area (LOOK129).
import type { NavItem } from '@crsp/ui';

export const poolArea: NavItem = {
  to: '/pool',
  label: 'Pool',
  pages: [
    { to: '/pool', label: 'Overview', end: true },
    { to: '/pool/live', label: 'Live' },
    { to: '/pool/queue', label: 'Queue Analysis' },
    { to: '/pool/jobs', label: 'Jobs' },
    { to: '/pool/machines', label: 'Machines' },
  ],
};
