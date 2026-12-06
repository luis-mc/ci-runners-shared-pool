// The nav item of Analytics (LOOK173). It has no sub-pages: the landing lists the others as rows, so the nav shows
// the area alone and no layout draws a second menu row. One module per area (LOOK129).
import type { NavItem } from '@crsp/ui';

export const analyticsArea: NavItem = {
  to: '/analytics',
  label: 'Analytics',
};
