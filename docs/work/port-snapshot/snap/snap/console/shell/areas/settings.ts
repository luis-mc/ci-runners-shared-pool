// The nav item of Settings (LOOK130): one list, so the area has no sub-pages; each setting opens from the list. One
// module per area (LOOK129).
import type { NavItem } from '@snap/ui';

export const settingsArea: NavItem = {
  to: '/settings',
  label: 'Settings',
};
