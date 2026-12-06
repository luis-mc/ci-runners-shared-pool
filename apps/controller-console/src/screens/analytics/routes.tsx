// The routes of Analytics: its tabs, the Insights views, and the finding pages (web-console R5.117, LOOK56, LOOK129).
// The shell's route table (`App.tsx`) places them as `{analyticsRoutes}`.
import { Route } from 'react-router-dom';
import { onDemand } from '../lazy';

// Analytics loads on demand, as one chunk (web-console R6.14). The routes of a
// chunk share one `load`, so the browser fetches it once.
const loadAnalytics = () => import('./AnalyticsScreens');
const AnalyticsLayout = onDemand(() => loadAnalytics().then((m) => m.AnalyticsLayout), {
  heading: 'Analytics',
});
const Compare = onDemand(() => loadAnalytics().then((m) => m.Compare), {
  loading: 'Loading',
});
const Savings = onDemand(() => loadAnalytics().then((m) => m.Savings), {
  loading: 'Loading',
});
const ChartsTab = onDemand(() => loadAnalytics().then((m) => m.ChartsTab), {
  loading: 'Loading',
});
const FailuresTab = onDemand(() => loadAnalytics().then((m) => m.Failures), {
  loading: 'Loading',
});
const ElsewhereTab = onDemand(() => loadAnalytics().then((m) => m.ElsewhereTab), {
  loading: 'Loading',
});
const loadInsights = () => import('../insights/InsightsScreens');
const FindingPage = onDemand(() => loadInsights().then((m) => m.FindingPage), {
  heading: 'Finding',
});
const ActionWizard = onDemand(() => loadInsights().then((m) => m.ActionWizard), {
  heading: 'Review the change',
});
const AnalyticsHome = onDemand(() => loadAnalytics().then((m) => m.AnalyticsHome), {
  loading: 'Loading',
});
const Suggestions = onDemand(() => loadAnalytics().then((m) => m.Suggestions), {
  loading: 'Loading',
});
const SuggestionPage = onDemand(() => loadAnalytics().then((m) => m.SuggestionPage), {
  heading: 'Suggestion',
});
const Tests = onDemand(() => loadAnalytics().then((m) => m.TestsPage), {
  loading: 'Loading',
});
const Guardrails = onDemand(() => loadAnalytics().then((m) => m.GuardrailsPage), {
  loading: 'Loading',
});
const Insights = onDemand(() => loadAnalytics().then((m) => m.Insights), {
  loading: 'Loading',
});

export const analyticsRoutes = (
  <>
    <Route path="analytics" element={<AnalyticsLayout />}>
      <Route index element={<AnalyticsHome />} />
      <Route path="suggestions" element={<Suggestions />} />
      <Route path="suggestions/:id" element={<SuggestionPage />} />
      <Route path="tests" element={<Tests />} />
      <Route path="guardrails" element={<Guardrails />} />
      <Route path="insights" element={<Insights />} />
      <Route path="savings" element={<Savings />} />
      <Route path="compare" element={<Compare />} />
      <Route path="charts" element={<ChartsTab />} />
      <Route path="failures" element={<FailuresTab />} />
      <Route path="elsewhere" element={<ElsewhereTab />} />
    </Route>
    <Route path="analytics/finding/:id" element={<FindingPage />} />
    <Route path="analytics/finding/:id/change" element={<ActionWizard />} />
  </>
);
