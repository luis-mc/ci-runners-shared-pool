// The routes of the CRSP, Pool and Setup areas (CRSP724 WP0): the overview, Pool (Repositories, Runs, Jobs, each with a
// History page, a run, a job and the checks of a commit) and Setup (every address starts with /pool: Repositories, Pool
// configuration with its service tabs, Machines, Runners, and every wizard that opens from them). `/` is the overview as its
// own index route and `/pool` is Setup's first page (no redirects). Every address of the old Now, History, Setup and
// Pool tabs answers Not found (owner decision). The shell's route table (`App.tsx`) places them as `{crspRoutes}`;
// `e2e/tests/web-console/routes.ts` reads this file. Each page loads on its own, so the first JavaScript stays within
// its budget (R6.12). The page files are owned by the packages in `docs/work/CRSP724/wp0-report.md`.
import { ClockProvider } from '@snap/ui';
import { Navigate, Outlet, Route } from 'react-router-dom';
import { later, onDemand } from '../lazy';
import { ImagesRedirect } from '../images/ImagesRedirect';
import { AddRunnersRedirect } from '../runners/AddRunnersRedirect';
import { WIZARD_NAME } from '../repositories/wizardName';
import { OldAddress, OldViewRedirect } from './pool/views/oldAddresses';
import { PoolServiceFrame } from './setup/configuration/PoolServiceFrame';

// The setup wizards load on demand as one chunk (web-console R6.14, CRSP501); a wizard opened by a deep link fetches it on arrival.
const loadWizards = () => import('../wizards/WizardScreens');

const OverviewPage = later(
  () => import('./overview/OverviewPage').then((m) => m.OverviewPage),
  {
    heading: 'CRSP',
  },
);
const RepositoriesLivePage = later(
  () =>
    import('./pool/repositories/RepositoriesLivePage').then(
      (m) => m.RepositoriesLivePage,
    ),
  { heading: 'Repositories' },
);
// LOOK304 (D532 to D534): Timeline, Board and History are Pool pages that show Runs, or Jobs with `?show=jobs`.
const TimelinePage = later(
  () => import('./pool/views/ShowPages').then((m) => m.TimelinePage),
  { heading: 'Timeline' },
);
const BoardPage = later(() => import('./pool/views/ShowPages').then((m) => m.BoardPage), {
  heading: 'Board',
});
const HistoryPage = later(
  () => import('./pool/views/ShowPages').then((m) => m.HistoryPage),
  { heading: 'History' },
);
const RadarPage = later(
  () => import('./pool/pictures/PoolPicturePage').then((m) => m.RadarPage),
  { heading: 'Radar' },
);
const PoolMapPage = later(
  () => import('./pool/pictures/PoolPicturePage').then((m) => m.PoolMapPage),
  { heading: 'Pool map' },
);
const RunPage = later(() => import('./pool/run/RunPage').then((m) => m.RunPage), {
  heading: 'Run',
});
const JobPage = later(() => import('./pool/job/JobPage').then((m) => m.JobPage), {
  heading: 'Job',
});
const ChecksPage = later(() => import('../runs/ChecksPage').then((m) => m.ChecksPage), {
  heading: 'Checks',
});

const RepositoriesPage = later(
  () => import('./setup/repositories/RepositoriesPage').then((m) => m.RepositoriesPage),
  { heading: 'Repositories' },
);
const RepositoryPage = later(
  () => import('./setup/repositories/RepositoryPage').then((m) => m.RepositoryPage),
  { heading: 'Repository' },
);
const PoolConfigurationPage = later(
  () =>
    import('./setup/configuration/PoolConfigurationPage').then(
      (m) => m.PoolConfigurationPage,
    ),
  { heading: 'Pool' },
);
const SizesPage = later(
  () => import('./setup/configuration/SizesPage').then((m) => m.SizesPage),
  {
    heading: 'Sizes',
  },
);
const MachinesPage = later(
  () => import('./setup/machines/MachinesPage').then((m) => m.MachinesPage),
  {
    heading: 'Machines',
  },
);
const MachinePage = later(
  () => import('./setup/machines/MachinePage').then((m) => m.MachinePage),
  {
    heading: 'Machine',
  },
);
const RunnersPage = later(
  () => import('./setup/runners/RunnersPage').then((m) => m.RunnersPage),
  {
    heading: 'Runners',
  },
);
const RunnerPage = later(
  () => import('./setup/runners/RunnerPage').then((m) => m.RunnerPage),
  {
    heading: 'Runner',
  },
);

const RemoveRunnerPage = later(
  () => import('./setup/runners/RemoveRunnerPage').then((m) => m.RemoveRunnerPage),
  { heading: 'Remove a runner' },
);

const RegistryImagePage = later(
  () => import('../registry/RegistryImagePage').then((m) => m.RegistryImagePage),
  { heading: 'Image' },
);
const RegistryReplacePage = later(
  () => import('../registry/RegistryReplacePage').then((m) => m.RegistryReplacePage),
  { heading: 'Replace an image' },
);
const ImageDetail = later(
  () => import('../images/ImageDetail').then((m) => m.ImageDetail),
  {
    heading: 'Image',
  },
);
// LOOK329: the Images and GitHub App pages are tabs of Pool configuration; they load inside its frame.
const ImagesPage = onDemand(() => loadWizards().then((m) => m.ImagesPage), {
  loading: 'Loading',
});
const GithubPage = onDemand(() => loadWizards().then((m) => m.GithubPage), {
  loading: 'Loading',
});
const AddRepositoryPage = later(
  () => import('./setup/repositories/AddRepositoryPage').then((m) => m.AddRepositoryPage),
  { heading: 'Add a repository' },
);
const RemoveRepositoryPage = later(
  () =>
    import('./setup/repositories/RemoveRepositoryPage').then(
      (m) => m.RemoveRepositoryPage,
    ),
  { heading: 'Remove a repository' },
);
const AddMachinePage = onDemand(() => loadWizards().then((m) => m.AddMachinePage), {
  heading: 'Add a machine',
});
const GetReadyPage = onDemand(() => loadWizards().then((m) => m.GetReadyPage), {
  heading: 'Get this machine ready',
});
const MachineRestartPage = onDemand(
  () => loadWizards().then((m) => m.MachineRestartPage),
  {
    heading: 'Restart the service',
  },
);
// CRSP738: while its code loads, the page already has its h1, the name of the wizard the address asks for.
const ChangePoolPage = onDemand(() => loadWizards().then((m) => m.ChangePoolWizard), {
  heading: (params) => {
    const to = params.get('to');
    return WIZARD_NAME[to === 'off' || to === 'repair' ? to : 'on'];
  },
});
const PoolRenamePage = onDemand(() => loadWizards().then((m) => m.PoolRenamePage), {
  heading: 'Rename the pool',
});
const TurnOnPoolPage = onDemand(() => loadWizards().then((m) => m.TurnOnPoolPage), {
  heading: 'Turn on the pool',
});

/** The run, job, machine and checks pages count their timers every second (R5.150). */
function EverySecond() {
  return (
    <ClockProvider tickMs={1000}>
      <Outlet />
    </ClockProvider>
  );
}

export const crspRoutes = (
  <Route element={<EverySecond />}>
    <Route index element={<OverviewPage />} />
    <Route path="overview" element={<OverviewPage />} />
    <Route path="repositories" element={<RepositoriesLivePage />} />
    <Route
      path="repositories/history"
      element={<Navigate to="/repositories" replace />}
    />
    <Route path="pool/timeline" element={<TimelinePage />} />
    <Route path="pool/board" element={<BoardPage />} />
    <Route path="pool/history" element={<HistoryPage />} />
    {/* D534: the old Runs and Jobs addresses move to the Pool tabs and keep their other query params. */}
    <Route path="runs" element={<OldViewRedirect show="runs" view="timeline" />} />
    <Route path="runs/history" element={<OldViewRedirect show="runs" view="history" />} />
    <Route path="runs/checks/:sha" element={<ChecksPage />} />
    <Route path="runs/:runId" element={<OldAddress kind="runs" page={<RunPage />} />} />
    <Route path="runs/:runId/jobs/:jobId" element={<RunPage />} />
    <Route path="jobs" element={<OldViewRedirect show="jobs" view="timeline" />} />
    <Route path="jobs/history" element={<OldViewRedirect show="jobs" view="history" />} />
    <Route
      path="jobs/issues"
      element={<OldViewRedirect show="jobs" view="timeline" failed />}
    />
    <Route path="jobs/:id" element={<OldAddress kind="jobs" page={<JobPage />} />} />
    <Route path="pool/radar" element={<RadarPage />} />
    <Route path="pool/map" element={<PoolMapPage />} />
    <Route path="pool" element={<RepositoriesPage />} />
    <Route path="pool/repositories" element={<RepositoriesPage />} />
    <Route path="pool/repositories/issues" element={<RepositoriesPage />} />
    <Route path="pool/repositories/add" element={<AddRepositoryPage />} />
    <Route path="pool/repositories/change" element={<ChangePoolPage />} />
    <Route path="pool/repositories/turn-on" element={<TurnOnPoolPage />} />
    <Route path="pool/repositories/:owner/:name" element={<RepositoryPage />} />
    <Route
      path="pool/repositories/:owner/:name/remove"
      element={<RemoveRepositoryPage />}
    />
    <Route path="pool/configuration" element={<PoolConfigurationPage />} />
    <Route path="pool/configuration/sizes" element={<SizesPage />} />
    <Route path="pool/machines" element={<MachinesPage />} />
    <Route path="pool/machines/defaults" element={<MachinesPage />} />
    <Route path="pool/machines/issues" element={<MachinesPage />} />
    <Route path="pool/machines/add" element={<AddMachinePage />} />
    <Route path="pool/machines/:id" element={<MachinePage />} />
    <Route path="pool/machines/:id/restart" element={<MachineRestartPage />} />
    <Route path="pool/machines/:id/ready" element={<GetReadyPage />} />
    <Route path="pool/runners" element={<RunnersPage />} />
    {/* LOOK393 (D712): the stand-alone Add runners wizard is gone; its address finds the machine's Runners tab. */}
    <Route path="pool/runners/add" element={<AddRunnersRedirect />} />
    <Route path="pool/runners/issues" element={<RunnersPage />} />
    <Route path="pool/runners/:id" element={<RunnerPage />} />
    <Route path="pool/runners/:id/remove" element={<RemoveRunnerPage />} />
    <Route
      path="pool/configuration/github"
      element={
        <PoolServiceFrame>
          <GithubPage />
        </PoolServiceFrame>
      }
    />
    <Route path="pool/configuration/github/rename" element={<PoolRenamePage />} />
    <Route
      path="pool/configuration/images"
      element={
        <PoolServiceFrame>
          <ImagesPage />
        </PoolServiceFrame>
      }
    />
    <Route path="pool/configuration/images/:imageId" element={<ImageDetail />} />
    {/* CRSP768 (D346): the registry is the Images page; its old addresses open the matching tab. */}
    <Route path="pool/configuration/registry" element={<ImagesRedirect tab="images" />} />
    <Route
      path="pool/configuration/registry/budgets"
      element={<ImagesRedirect tab="retention" />}
    />
    <Route path="pool/configuration/registry/mirror" element={<ImagesRedirect tab="mirror" />} />
    <Route path="pool/configuration/registry/:id" element={<RegistryImagePage />} />
    <Route path="pool/configuration/registry/:id/replace" element={<RegistryReplacePage />} />
    {/* LOOK407: the Where jobs run, GitHub-hosted runners and AWS tabs, and the old `pool/configuration/cloud` address, are wired in `screens/settings/routes.tsx` with `settings/cloud`. */}
  </Route>
);
