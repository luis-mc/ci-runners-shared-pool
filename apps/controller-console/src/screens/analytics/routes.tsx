// The routes of Analytics: its tabs, the Insights views, and the finding pages (web-console R5.117, LOOK56, LOOK129).
// The shell's route table (`App.tsx`) places them as `{analyticsRoutes}`.
import { Route } from 'react-router-dom';
import { onDemand } from '../lazy';

// Analytics and its Insights views each load on demand, as one chunk apiece (web-console R6.14). The routes of a
// chunk share one `load`, so the browser fetches it once.
const loadAnalytics = () => import('./AnalyticsScreens');
const loadInsights = () => import('../insights/InsightsScreens');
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
const InsightsLayout = onDemand(() => loadInsights().then((m) => m.InsightsLayout), {
  loading: 'Loading',
});
const DoNext = onDemand(() => loadInsights().then((m) => m.DoNext), {
  loading: 'Loading',
});
const Tests = onDemand(() => loadInsights().then((m) => m.Tests), { loading: 'Loading' });
const Guardrails = onDemand(() => loadInsights().then((m) => m.Guardrails), {
  loading: 'Loading',
});
const Insights = onDemand(() => loadInsights().then((m) => m.Insights), {
  loading: 'Loading',
});
const FindingPage = onDemand(() => loadInsights().then((m) => m.FindingPage), {
  heading: 'Finding',
});
const ActionWizard = onDemand(() => loadInsights().then((m) => m.ActionWizard), {
  heading: 'Review the change',
});

export const analyticsRoutes = (
  <>
    <Route path="analytics" element={<AnalyticsLayout />}>
      <Route element={<InsightsLayout />}>
        <Route index element={<DoNext />} />
        <Route path="tests" element={<Tests />} />
        <Route path="guardrails" element={<Guardrails />} />
      </Route>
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
