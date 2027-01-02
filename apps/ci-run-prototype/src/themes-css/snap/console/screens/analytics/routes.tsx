// The routes of Analytics (CRSP746, prototype LOOK215): the seven pages of the area's tab row, one suggestion, and the
// pages kept by address and listed on the Legacy tab (Tests, Guardrails, Insights, the finding pages). The shell's route table (`App.tsx`) places
// them as `{analyticsRoutes}`. Each page draws its own page top; there is no shared frame.
import { Route } from 'react-router-dom';
import { onDemand } from '../lazy';

// Analytics loads on demand, as one chunk (web-console R6.14). The routes of a chunk share one `load`, so the browser
// fetches it once.
const load = () => import('./AnalyticsScreens');
const page = <K extends keyof Awaited<ReturnType<typeof load>>>(
  name: K,
  heading: string,
) => onDemand(() => load().then((m) => m[name]), { heading });

const Overview = page('Overview', 'Analytics');
const Suggestions = page('Suggestions', 'Suggestions');
const SuggestionPage = page('SuggestionPage', 'Suggestion');
const Savings = page('Savings', 'Savings');
const Compare = page('Compare', 'Compare');
const Charts = page('Charts', 'Charts');
const Elsewhere = page('Elsewhere', 'Run elsewhere');
const Failures = page('Failures', 'Run failures');
const Legacy = page('LegacyPage', 'Legacy');
const Tests = page('TestsPage', 'Tests');
const Guardrails = page('GuardrailsPage', 'Guardrails');
const Insights = page('InsightsPage', 'Insights');

const loadInsights = () => import('../insights/InsightsScreens');
const FindingPage = onDemand(() => loadInsights().then((m) => m.FindingPage), {
  heading: 'Finding',
});
const ActionWizard = onDemand(() => loadInsights().then((m) => m.ActionWizard), {
  heading: 'Review the change',
});

export const analyticsRoutes = (
  <>
    <Route path="analytics" element={<Overview />} />
    <Route path="analytics/suggestions" element={<Suggestions />} />
    <Route path="analytics/suggestions/:id" element={<SuggestionPage />} />
    <Route path="analytics/savings" element={<Savings />} />
    <Route path="analytics/compare" element={<Compare />} />
    <Route path="analytics/charts" element={<Charts />} />
    <Route path="analytics/elsewhere" element={<Elsewhere />} />
    <Route path="analytics/failures" element={<Failures />} />
    <Route path="analytics/legacy" element={<Legacy />} />
    <Route path="analytics/tests" element={<Tests />} />
    <Route path="analytics/guardrails" element={<Guardrails />} />
    <Route path="analytics/insights" element={<Insights />} />
    <Route path="analytics/finding/:id" element={<FindingPage />} />
    <Route path="analytics/finding/:id/change" element={<ActionWizard />} />
  </>
);
