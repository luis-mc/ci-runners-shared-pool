// The nav item of Settings and its sub-pages (the tabs of `TABS` in Settings.tsx). One module per area (LOOK129).
import type { NavItem } from '@crsp/ui';

export const settingsArea: NavItem = {
  to: '/settings',
  label: 'Settings',
  pages: [
    { to: '/settings/access', label: 'Access' },
    { to: '/settings/repositories', label: 'Repositories' },
    { to: '/settings/themes', label: 'Look' },
    { to: '/settings/networking', label: 'Networking' },
    { to: '/settings/updates', label: 'Updates' },
    { to: '/settings/data', label: 'Data' },
    { to: '/settings/audit', label: 'Audit log' },
  ],
};
