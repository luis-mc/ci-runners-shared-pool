// The routes of the Now area (LOOK176, port plan P16): Now, History, the layout's visual page, Machines, a machine, a
// run, a job and the checks of a commit. `/` and `/pool` open Now as their own index route (no redirect). Every address
// of the old Pool tabs, and the old run and job addresses, is Not found (Q-X2). Each page loads on its own, so the
// first JavaScript stays within its budget (R6.12).
import { ClockProvider, Page, PageHeader } from '@crsp/ui';
import { Outlet, Route } from 'react-router-dom';
import { later } from '../lazy';
import { PoolSection } from './PoolSection';

const NowPage = later(() => import('../now/NowPage').then((m) => m.NowPage));
const HistoryPage = later(
  () => import('../history/HistoryPage').then((m) => m.HistoryPage),
  {
    heading: 'History',
  },
);
const VisualPage = later(() => import('../now/VisualPage').then((m) => m.VisualPage));
const PoolMachines = later(() => import('./PoolMachines').then((m) => m.PoolMachines));
const PoolMachineDetail = later(
  () => import('./PoolMachineDetail').then((m) => m.PoolMachineDetail),
  { heading: 'Machine' },
);
const RunPage = later(() => import('../jobs/RunPage').then((m) => m.RunPage), {
  heading: 'Run',
});
const JobPage = later(() => import('../jobs/JobPage').then((m) => m.JobPage), {
  heading: 'Job',
});
const ChecksPage = later(() => import('../runs/ChecksPage').then((m) => m.ChecksPage), {
  heading: 'Checks',
});

/** The tabbed pages, the run, job, machine and checks pages count their timers every second (R5.150). */
function EverySecond() {
  return (
    <ClockProvider tickMs={1000}>
      <Outlet />
    </ClockProvider>
  );
}

function MachinesPage() {
  return (
    <Page>
      <PageHeader
        title="Machines"
        lead="Every machine in the pool, how loaded it is and whether it takes jobs."
        cli="crsp machine list"
      />
      <PoolMachines />
    </Page>
  );
}

/**
 * One pathless layout route draws the Pool tab row above Now (`/` and `/pool`), `/pool/now`, History, the layout's
 * visual and Machines. The run, job, machine and checks pages carry no tab row: they have their own place line.
 */
export const poolRoutes = (
  <Route element={<EverySecond />}>
    <Route element={<PoolSection />}>
      <Route index element={<NowPage />} />
      <Route path="pool" element={<NowPage />} />
      <Route path="pool/now" element={<NowPage />} />
      <Route path="pool/history" element={<HistoryPage />} />
      <Route path="pool/machines" element={<MachinesPage />} />
      <Route path="pool/:visual" element={<VisualPage />} />
    </Route>
    <Route path="pool/now/runs/:runId" element={<RunPage />} />
    <Route path="pool/now/jobs/:id" element={<JobPage />} />
    <Route path="pool/now/checks/:sha" element={<ChecksPage />} />
    <Route path="pool/machines/:machineId" element={<PoolMachineDetail />} />
  </Route>
);
