// The routes of the Now area (LOOK176, port plan P16): Now, History, the layout's visual page, Machines, a machine, a
// run, a job and the checks of a commit. `/` and `/pool` open Now as their own index route (no redirect). Every address
// of the old Pool tabs, and the old run and job addresses, is Not found (Q-X2).
import { ClockProvider, Page, PageHeader } from '@crsp/ui';
import { Outlet, Route } from 'react-router-dom';
import { later } from '../lazy';
import { JobPage } from '../jobs/JobPage';
import { RunPage } from '../jobs/RunPage';
import { checksRoute } from '../runs/checksRoutes';
import { historyRoute } from '../history/historyRoutes';
import { nowRoute } from '../now/nowRoutes';
import { visualRoute } from '../now/visualRoutes';
import { PoolSection } from './PoolSection';

const NowPage = later(() => import('../now/NowPage').then((m) => m.NowPage));
const PoolMachines = later(() => import('./PoolMachines').then((m) => m.PoolMachines));
const PoolMachineDetail = later(
  () => import('./PoolMachineDetail').then((m) => m.PoolMachineDetail),
  { heading: 'Machine' },
);

/** The run, job and machine pages count their timers every second (R5.150). */
function EverySecond() {
  return (
    <ClockProvider tickMs={1000}>
      <Outlet />
    </ClockProvider>
  );
}

/** Now as the index of an address (`/` and `/pool`): the same page as `/pool/now`, drawn there with its tab row. */
function NowAtRoot() {
  return (
    <ClockProvider tickMs={1000}>
      <NowPage />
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
  <>
    <Route element={<PoolSection />}>
      <Route index element={<NowAtRoot />} />
      <Route path="pool" element={<NowAtRoot />} />
      {nowRoute}
      {historyRoute}
      <Route path="pool/machines" element={<MachinesPage />} />
      {visualRoute}
    </Route>
    <Route element={<EverySecond />}>
      <Route path="pool/now/runs/:runId" element={<RunPage />} />
      <Route path="pool/now/jobs/:id" element={<JobPage />} />
      <Route path="pool/machines/:machineId" element={<PoolMachineDetail />} />
      {checksRoute}
    </Route>
  </>
);
