// CRSP746 (prototype LOOK215 `analytics215.tsx`): the addresses of Analytics and its pages. The area's second row
// (`shell/areas/analytics.ts`) and every link inside Analytics read them here.
export const ANALYTICS_PATH = '/analytics';
export const SUGGESTIONS_PATH = '/analytics/suggestions';
export const SAVINGS_PATH = '/analytics/savings';
export const COMPARE_PATH = '/analytics/compare';
export const CHARTS_PATH = '/analytics/charts';
export const ELSEWHERE_PATH = '/analytics/elsewhere';
export const FAILURES_PATH = '/analytics/failures';
/** CRSP754 (D394): the last tab. It lists the console-only pages below; each keeps its address.
 * Kept by address only (not in the prototype, listed under Legacy): Tests, Guardrails, Insights, Queue analysis. */
export const LEGACY_PATH = '/analytics/legacy';
export const TESTS_PATH = '/analytics/tests';
export const GUARDRAILS_PATH = '/analytics/guardrails';
export const INSIGHTS_PATH = '/analytics/insights';
export const suggestionPath = (id: number | string): string =>
  `${SUGGESTIONS_PATH}/${id}`;
/** LOOK176: Queue analysis answers here; it is a tab of the Analytics row (compare 112) as well as a Legacy row. */
export const QUEUE_ANALYSIS_PATH = '/analytics/queue';
