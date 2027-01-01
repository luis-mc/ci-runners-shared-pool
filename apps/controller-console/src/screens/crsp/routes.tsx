// The routes of the CRSP, Pool and Setup areas (CRSP724 WP0): the overview, Pool (Repositories, Timeline, Board, Radar,
// Pool map and History, a run, a job and the checks of a commit; LOOK350) and Setup (every address starts with /pool: Repositories, Pool
// configuration with its tabs, Machines, Runners, and every wizard that opens from them). `/` is the overview as its
// own index route and `/pool` is Setup's first page. Every address of the old Now, History, Setup and Pool tabs
// redirects to the page that replaced it (`OLD_ADDRESSES` below, table in `doctor/serverLinks.ts`; CRSP773, D432).
// The shell's route table (`App.tsx`) places them as `{crspRoutes}`;
// `e2e/tests/web-console/routes.ts` reads this file. Each page loads on its own, so the first JavaScript stays within
// its budget (R6.12). The page files are owned by the packages in `docs/work/CRSP724/wp0-report.md`.
import { ClockProvider } from '@crsp/ui';
import { Navigate, Outlet, Route } from 'react-router-dom';
import { later, onDemand } from '../lazy';
import { AddRunnersRedirect } from '../runners/AddRunnersRedirect';
import { OldAddress } from './common/OldAddress';
import { ImagesRedirect } from '../images/ImagesRedirect';
import { PoolServiceFrame } from './setup/configuration/PoolServiceFrame';
import { WIZARD_NAME } from '../repositories/wizardName';

// The setup wizards load on demand as one chunk (web-console R6.14, CRSP501); a wizard opened by a deep link fetches it on arrival.
const loadWizards = () => import('../wizards/WizardScreens');
// D811: Turn on the pool is its own on-demand chunk.
const loadTurnOn = () => import('../repositories/TurnOnScreens');

const OverviewPage = later(
  () => import('./overview/OverviewPage').then((m) => m.OverviewPage),
  {
    heading: 'CRSP',
  },
);
const RepositoriesLivePage = later(
  () => import('./pool/repositories').then((m) => m.RepositoriesLivePage),
  { heading: 'Repositories' },
);
// LOOK350: Timeline, Board and History show Runs or Jobs (`?show=jobs`), so the heading follows the address.
const showHeading = (params: URLSearchParams): string =>
  params.get('show') === 'jobs' ? 'Jobs' : 'Runs';
const TimelinePage = later(() => import('./pool/views').then((m) => m.TimelinePage), {
  heading: showHeading,
});
const BoardPage = later(() => import('./pool/views').then((m) => m.BoardPage), {
  heading: showHeading,
});
const HistoryPage = later(() => import('./pool/views').then((m) => m.HistoryPage), {
  heading: showHeading,
});
const RadarPage = later(() => import('./pool/pictures').then((m) => m.RadarPage), {
  heading: 'Radar',
});
const PoolMapPage = later(() => import('./pool/pictures').then((m) => m.PoolMapPage), {
  heading: 'Pool map',
});
// The run page and the job page are one page: the job is the run's panel (`/runs/:runId/jobs/:jobId`).
const RunPage = later(() => import('./pool/run').then((m) => m.RunPage), {
  heading: 'Run',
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
    heading: 'Pool',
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
  {
    heading: 'Remove a runner',
  },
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
// LOOK329, LOOK357: the Images and GitHub App pages are tabs of Pool configuration; they load inside its frame.
const ImagesPage = onDemand(() => loadWizards().then((m) => m.ImagesPage), {
  loading: 'Loading',
});
const WherePage = onDemand(
  () => import('./setup/configuration/WherePage').then((m) => m.WherePage),
  { loading: 'Loading' },
);
const HostedPage = onDemand(
  () => import('./setup/configuration/HostedPage').then((m) => m.HostedPage),
  { loading: 'Loading' },
);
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
// LOOK439 (D811): Add a machine is an on-demand chunk of its own, AddMachineScreens.
const AddMachinePage = onDemand(
  () => import('../machines/AddMachineScreens').then((m) => m.AddMachinePage),
  { heading: 'Add a machine' },
);
// CRSP884: Add an AWS machine and the page of one AWS machine are chunks of their own, read only when opened.
const AddAwsMachinePage = onDemand(
  () => import('../machines/AddAwsMachine').then((m) => m.AddAwsMachinePage),
  { heading: 'Add an AWS machine' },
);
const CloudMachinePage = onDemand(
  () => import('../machines/CloudMachine').then((m) => m.CloudMachinePage),
  { heading: 'AWS machine' },
);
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
const TurnOnPoolPage = onDemand(() => loadTurnOn().then((m) => m.TurnOnPoolPage), {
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

// The addresses from before the port that still open the page that replaced them. They name no leading slash, so they are
// not links; the guard in `oldPaths.test.ts` reads links. The Pool reporting pages and the run and job lists of the old console are gone with no
// redirect (LOOK350, D551): they answer Not found. `setup` itself is the first-run page (App.tsx), so only its children are here.
const OLD_ADDRESSES = [
  'shared-pool/*',
  'machines/*',
  'runners/*',
  'images/*',
  'caches/*',
  'repositories/:id',
  'setup/*',
  'pool/now/*',
  'pool/insights',
  'pool/images/*',
  'pool/size',
  'pool/sizes',
];

export const crspRoutes = (
  <Route element={<EverySecond />}>
    <Route index element={<OverviewPage />} />
    <Route path="repositories" element={<RepositoriesLivePage />} />
    <Route path="pool/timeline" element={<TimelinePage />} />
    <Route path="pool/board" element={<BoardPage />} />
    <Route path="pool/history" element={<HistoryPage />} />
    <Route path="pool/radar" element={<RadarPage />} />
    <Route path="pool/map" element={<PoolMapPage />} />
    <Route path="runs/checks/:sha" element={<ChecksPage />} />
    <Route path="runs/:runId" element={<RunPage />} />
    <Route path="runs/:runId/jobs/:jobId" element={<RunPage />} />
    {/* LOOK473 (LOOK374): Setup opens on Pool, its first tab; the address /pool alone opens it. */}
    <Route path="pool" element={<Navigate to="/pool/configuration" replace />} />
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
    <Route path="pool/machines/add/aws" element={<AddAwsMachinePage />} />
    <Route path="pool/machines/cloud/:id" element={<CloudMachinePage />} />
    <Route path="pool/machines/:id" element={<MachinePage />} />
    <Route path="pool/machines/:id/restart" element={<MachineRestartPage />} />
    <Route path="pool/machines/:id/ready" element={<GetReadyPage />} />
    <Route path="pool/runners" element={<RunnersPage />} />
    {/* LOOK-RUNNERS: the stand-alone Add runners wizard is gone; its address opens the machine's Runners tab, or Machines filtered to the system (LOOK508). */}
    <Route path="pool/runners/add" element={<AddRunnersRedirect />} />
    <Route path="pool/runners/issues" element={<RunnersPage />} />
    <Route path="pool/runners/:id" element={<RunnerPage />} />
    <Route path="pool/runners/:id/remove" element={<RemoveRunnerPage />} />
    {/* LOOK357 (D596, D551): Pool configuration is one page with tabs, each at its own address; /pool/shared answers Not found. */}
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
    {/* LOOK428 (LOOK407, D743): Where jobs run and GitHub-hosted runners are tabs of Pool configuration. */}
    <Route
      path="pool/configuration/where"
      element={
        <PoolServiceFrame>
          <WherePage />
        </PoolServiceFrame>
      }
    />
    <Route
      path="pool/configuration/hosted"
      element={
        <PoolServiceFrame>
          <HostedPage />
        </PoolServiceFrame>
      }
    />
    <Route path="pool/configuration/images/:imageId" element={<ImageDetail />} />
    {/* LOOK428 (D784): the old Image registry addresses open the one Images page. */}
    <Route path="pool/configuration/registry" element={<ImagesRedirect tab="images" />} />
    <Route
      path="pool/configuration/registry/budgets"
      element={<ImagesRedirect tab="retention" />}
    />
    <Route
      path="pool/configuration/registry/mirror"
      element={<ImagesRedirect tab="mirror" />}
    />
    <Route path="pool/configuration/registry/:id" element={<RegistryImagePage />} />
    <Route
      path="pool/configuration/registry/:id/replace"
      element={<RegistryReplacePage />}
    />
    {OLD_ADDRESSES.map((path) => (
      <Route key={path} path={path} element={<OldAddress />} />
    ))}
    {/* Cloud overflow: `pool/configuration/cloud` is wired in `screens/settings/routes.tsx` with `settings/cloud` (LOOK190). */}
  </Route>
);
