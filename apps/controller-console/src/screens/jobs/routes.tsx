// The routes of Pool > Jobs, the run and job pages, and the Analytics tabs (web-console R5.117, LOOK56). Old addresses
// (/jobs/..., /repositories, /shared-pool/...) are gone: there are no redirects.
import { ClockProvider } from '@crsp/ui';
import { Outlet, Route } from 'react-router-dom';
import { later, onDemand } from '../lazy';
import { JobsTab } from './JobsHome';
import { JobPage } from './JobPage';
import { RunPage } from './RunPage';
import { PoolSection } from '../pool/PoolSection';

const PoolOverview = later(() =>
  import('../pool/PoolOverview').then((m) => m.PoolOverview),
);
const PoolLive = later(() => import('../pool/PoolLive').then((m) => m.PoolLive));
const PoolMachines = later(() =>
  import('../pool/PoolMachines').then((m) => m.PoolMachines),
);
const PoolMachineDetail = later(
  () => import('../pool/PoolMachineDetail').then((m) => m.PoolMachineDetail),
  { heading: 'Machine' },
);
const QueuePlan = later(() => import('../pool/QueuePlan').then((m) => m.QueuePlan));
// Analytics and its Insights views each load on demand, as one chunk apiece (web-console R6.14). The routes of a
// chunk share one `load`, so the browser fetches it once.
const loadAnalytics = () => import('../analytics/AnalyticsScreens');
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

/** The run and job pages count their timers every second (R5.150). */
function EverySecond() {
  return (
    <ClockProvider tickMs={1000}>
      <Outlet />
    </ClockProvider>
  );
}

export const jobsRoutes = (
  <>
    <Route path="pool" element={<PoolSection />}>
      <Route index element={<PoolOverview />} />
      <Route path="live" element={<PoolLive />} />
      <Route path="queue" element={<QueuePlan />} />
      <Route path="jobs" element={<JobsTab />} />
      <Route path="machines" element={<PoolMachines />} />
    </Route>
    <Route element={<EverySecond />}>
      <Route path="pool/runs/:runId" element={<RunPage />} />
      <Route path="pool/jobs/:id" element={<JobPage />} />
      <Route path="pool/machines/:machineId" element={<PoolMachineDetail />} />
    </Route>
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
      <Route path="elsewhere" element={<ElsewhereTab />} />
    </Route>
    <Route path="analytics/finding/:id" element={<FindingPage />} />
    <Route path="analytics/finding/:id/change" element={<ActionWizard />} />
  </>
);
