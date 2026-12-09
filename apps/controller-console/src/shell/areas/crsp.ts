// The nav item of CRSP, the overview (CRSP724, prototype LOOK205). One module per area (LOOK129). The console opens on it.
import type { NavItem } from '@crsp/ui';
import { OVERVIEW_PATH } from '../../screens/crsp/common/paths';

// CRSP772 (D367, prototype LOOK224): `icon` is the area's slot in the phone tab bar.
export const crspArea: NavItem = { to: OVERVIEW_PATH, label: 'CRSP', icon: 'home' };
