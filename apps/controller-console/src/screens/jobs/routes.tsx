// The routes of Pool > Jobs and the run and job pages (web-console R5.117, LOOK56; the Analytics routes moved to
// screens/analytics/routes.tsx, LOOK129). Old addresses
// (/jobs/..., /repositories, /shared-pool/...) are gone: there are no redirects.
import { ClockProvider } from '@crsp/ui';
import { Outlet, Route } from 'react-router-dom';
import { later } from '../lazy';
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
  </>
);
