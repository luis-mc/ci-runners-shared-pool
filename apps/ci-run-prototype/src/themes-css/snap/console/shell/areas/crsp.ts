// The nav item of CRSP, the overview (CRSP724, prototype LOOK205). One module per area (LOOK129). The console opens on it.
import type { NavItem } from '@snap/ui';
import { OVERVIEW_PATH } from '../../screens/crsp/common/paths';

export const crspArea: NavItem = { to: OVERVIEW_PATH, label: 'CRSP' };
