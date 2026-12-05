// The nav item of Setup and its sub-pages (the tabs of `SETUP_TABS`). One module per area (LOOK129).
import type { NavItem } from '@crsp/ui';

export const setupArea: NavItem = {
  to: '/setup',
  label: 'Setup',
  pages: [
    { to: '/setup/summary', label: 'Summary' },
    { to: '/setup/machines', label: 'Machines' },
    { to: '/setup/runners', label: 'Runners' },
    { to: '/setup/images', label: 'Images and caches' },
    { to: '/setup/sizes', label: 'Size and backends' },
    { to: '/setup/repos', label: 'Pool setup' },
  ],
};
