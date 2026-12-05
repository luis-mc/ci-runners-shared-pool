// The nav item of Analytics and its sub-pages (the tabs of `ANALYTICS_TABS`). One module per area (LOOK129).
import type { NavItem } from '@crsp/ui';

export const analyticsArea: NavItem = {
  to: '/analytics',
  label: 'Analytics',
  pages: [
    { to: '/analytics', label: 'Suggestions', end: true },
    { to: '/analytics/insights', label: 'Insights' },
    { to: '/analytics/savings', label: 'Savings' },
    { to: '/analytics/compare', label: 'Compare' },
    { to: '/analytics/charts', label: 'Charts' },
    { to: '/analytics/elsewhere', label: 'Run elsewhere' },
  ],
};
