// The nav item of Analytics and its pages (CRSP746, prototype LOOK215): the pages are a second row, as Pool and Setup.
// Tests, Guardrails, Insights and Queue analysis are listed on the last tab, Legacy (CRSP754, D394). One module per area
// (LOOK129).
import type { NavItem } from '@crsp/ui';
import {
  ANALYTICS_PATH,
  CHARTS_PATH,
  COMPARE_PATH,
  ELSEWHERE_PATH,
  FAILURES_PATH,
  LEGACY_PATH,
  SAVINGS_PATH,
  SUGGESTIONS_PATH,
} from '../../screens/analytics/paths';

export const analyticsArea: NavItem = {
  to: ANALYTICS_PATH,
  label: 'Analytics',
  icon: 'analytics',
  pages: [
    { to: ANALYTICS_PATH, label: 'Overview', end: true },
    { to: SUGGESTIONS_PATH, label: 'Suggestions' },
    { to: SAVINGS_PATH, label: 'Savings' },
    { to: COMPARE_PATH, label: 'Compare' },
    { to: CHARTS_PATH, label: 'Charts' },
    { to: ELSEWHERE_PATH, label: 'Run elsewhere' },
    { to: FAILURES_PATH, label: 'Run failures' },
    { to: LEGACY_PATH, label: 'Legacy' },
  ],
};
