// The nav item of Setup and its five pages (CRSP724, prototype LOOK210 and LOOK213): the management area, its addresses
// start with /pool. Shared services is the fifth tab, after Runners. One module per area (LOOK129).
import type { NavItem } from '@snap/ui';
import {
  MACHINES_PATH,
  POOL_PATH,
  REPOSITORIES_PATH,
  RUNNERS_PATH,
  SETUP_ROOT,
  SHARED_SERVICES_PATH,
} from '../../screens/crsp/common/paths';

export { POOL_PATH, REPOSITORIES_PATH, SHARED_SERVICES_PATH as SHARED_PATH };

export const setupArea: NavItem = {
  to: SETUP_ROOT,
  // LOOK290: /pool/radar and /pool/map are Pool pages, so the Setup area is its own address /pool alone; each Setup page is marked by its own address.
  end: true,
  label: 'Setup',
  pages: [
    { to: REPOSITORIES_PATH, label: 'Repositories' },
    { to: POOL_PATH, label: 'Pool configuration' },
    { to: MACHINES_PATH, label: 'Machines' },
    { to: RUNNERS_PATH, label: 'Runners' },
    { to: SHARED_SERVICES_PATH, label: 'Shared services' },
  ],
};
