// The nav item of Analytics and its pages (CRSP746, prototype LOOK215): the pages are a second row, as Pool and Setup.
// Queue analysis and Insights are tabs of their own (compare 112); Tests and Guardrails are listed on the last tab, Legacy (CRSP754, D394). One module per area
// (LOOK129).
import type { NavItem } from '@crsp/ui';
import {
  ANALYTICS_PATH,
  CHARTS_PATH,
  COMPARE_PATH,
  ELSEWHERE_PATH,
  FAILURES_PATH,
  INSIGHTS_PATH,
  QUEUE_ANALYSIS_PATH,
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
    { to: QUEUE_ANALYSIS_PATH, label: 'Queue' },
    { to: INSIGHTS_PATH, label: 'Insights' },
    { to: LEGACY_PATH, label: 'Legacy' },
  ],
};
