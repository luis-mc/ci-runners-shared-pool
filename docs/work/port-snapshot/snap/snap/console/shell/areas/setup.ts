// The nav item of Setup and its four pages (CRSP724, prototype LOOK210 and LOOK213): the management area, its addresses
// start with /pool. LOOK329: the shared services are tabs inside Pool configuration. One module per area (LOOK129).
import type { NavItem } from '@snap/ui';
import {
  MACHINES_PATH,
  POOL_PATH,
  REPOSITORIES_PATH,
  RUNNERS_PATH,
  SETUP_ROOT,
} from '../../screens/crsp/common/paths';

export { POOL_PATH, REPOSITORIES_PATH };

export const setupArea: NavItem = {
  to: SETUP_ROOT,
  // LOOK290: /pool/radar and /pool/map are Pool pages, so the Setup area is its own address /pool alone; each Setup page is marked by its own address.
  end: true,
  label: 'Setup',
  pages: [
    // Owner 14 Dec (LOOK374): the pool's own settings come first, named Pool; then the repositories that use it.
    { to: POOL_PATH, label: 'Pool' },
    { to: REPOSITORIES_PATH, label: 'Repositories' },
    { to: MACHINES_PATH, label: 'Machines' },
    { to: RUNNERS_PATH, label: 'Runners' },
  ],
};
