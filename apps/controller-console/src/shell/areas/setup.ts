// The nav item of Setup and its three tabs (LOOK192, owner choice D300). One module per area (LOOK129).
import type { NavItem } from '@crsp/ui';

export const REPOSITORIES_PATH = '/setup/repositories';
export const POOL_PATH = '/setup/pool';
export const SHARED_PATH = '/setup/shared';

export const setupArea: NavItem = {
  to: '/setup',
  label: 'Setup',
  pages: [
    { to: REPOSITORIES_PATH, label: 'Repositories' },
    { to: POOL_PATH, label: 'Pool' },
    { to: SHARED_PATH, label: 'Shared services' },
  ],
};
