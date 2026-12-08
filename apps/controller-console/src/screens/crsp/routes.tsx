// The routes of the CRSP, Pool and Setup areas (CRSP724 WP0): the overview, Pool (Repositories, Runs, Jobs, each with a
// History page, a run, a job and the checks of a commit) and Setup (every address starts with /pool: Repositories, Pool
// configuration, Machines, Runners, Shared services, and every wizard that opens from them). `/` is the overview as its
// own index route and `/pool` is Setup's first page (no redirects). Every address of the old Now, History, Setup and
// Pool tabs answers Not found (owner decision). The shell's route table (`App.tsx`) places them as `{crspRoutes}`;
// `e2e/tests/web-console/routes.ts` reads this file. Each page loads on its own, so the first JavaScript stays within
// its budget (R6.12). The page files are owned by the packages in `docs/work/CRSP724/wp0-report.md`.
import { ClockProvider } from '@crsp/ui';
import { Navigate, Outlet, Route } from 'react-router-dom';
import { later, onDemand } from '../lazy';
import { WIZARD_NAME } from '../repositories/wizardName';
import { IMAGES_PATH } from './common/paths';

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
const RepositoriesHistoryPage = later(
  () =>
    import('./pool/repositories/RepositoriesHistoryPage').then(
      (m) => m.RepositoriesHistoryPage,
    ),
  { heading: 'Repositories' },
);
const RunsLivePage = later(
  () => import('./pool/runs/RunsLivePage').then((m) => m.RunsLivePage),
  {
    heading: 'Runs',
  },
);
const RunsHistoryPage = later(
  () => import('./pool/runs/RunsHistoryPage').then((m) => m.RunsHistoryPage),
  {
    heading: 'Runs',
  },
);
const JobsLivePage = later(
  () => import('./pool/jobs/JobsLivePage').then((m) => m.JobsLivePage),
  {
    heading: 'Jobs',
  },
);
const JobsHistoryPage = later(
  () => import('./pool/jobs/JobsHistoryPage').then((m) => m.JobsHistoryPage),
  {
    heading: 'Jobs',
  },
);
const JobsIssuesPage = later(
  () => import('./pool/jobs/JobsIssuesPage').then((m) => m.JobsIssuesPage),
  {
    heading: 'Jobs',
  },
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
  { heading: 'Pool configuration' },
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
const SharedServicesPage = later(
  () => import('./setup/shared/SharedServicesPage').then((m) => m.SharedServicesPage),
  { heading: 'Shared services' },
);

const RegistryBudgetsPage = later(
  () => import('../registry/RegistryBudgetsPage').then((m) => m.RegistryBudgetsPage),
  { heading: 'Registry budgets' },
);
const RegistryImagePage = later(
  () => import('../registry/RegistryImagePage').then((m) => m.RegistryImagePage),
  { heading: 'Image' },
);
const RegistryMirrorPage = later(
  () => import('../registry/RegistryMirrorPage').then((m) => m.RegistryMirrorPage),
  { heading: 'Mirror of upstream images' },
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
const ImagesPage = onDemand(() => loadWizards().then((m) => m.ImagesPage), {
  heading: 'Images and caches',
});
const GithubPage = onDemand(() => loadWizards().then((m) => m.GithubPage), {
  heading: 'GitHub App',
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
const AddRunnersPage = onDemand(() => loadWizards().then((m) => m.AddRunnersPage), {
  heading: 'Add runners',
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
    <Route path="repositories/history" element={<RepositoriesHistoryPage />} />
    <Route path="runs" element={<RunsLivePage />} />
    <Route path="runs/history" element={<RunsHistoryPage />} />
    <Route path="runs/checks/:sha" element={<ChecksPage />} />
    <Route path="runs/:runId" element={<RunPage />} />
    <Route path="jobs" element={<JobsLivePage />} />
    <Route path="jobs/history" element={<JobsHistoryPage />} />
    <Route path="jobs/issues" element={<JobsIssuesPage />} />
    <Route path="jobs/:id" element={<JobPage />} />
    <Route path="pool" element={<RepositoriesPage />} />
    <Route path="pool/repositories" element={<RepositoriesPage />} />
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
    <Route path="pool/runners/add" element={<AddRunnersPage />} />
    <Route path="pool/runners/issues" element={<RunnersPage />} />
    <Route path="pool/runners/:id" element={<RunnerPage />} />
    <Route path="pool/shared" element={<SharedServicesPage />} />
    <Route path="pool/shared/github" element={<GithubPage />} />
    <Route path="pool/shared/github/rename" element={<PoolRenamePage />} />
    <Route path="pool/shared/images" element={<ImagesPage />} />
    <Route path="pool/shared/images/:imageId" element={<ImageDetail />} />
    {/* CRSP767: the registry is folded into Images (prototype), so its address answers with the Images page. The
        registry's sub-pages (budgets, mirror, an image, replace) keep their addresses until CRSP768 ports Images. */}
    <Route path="pool/shared/registry" element={<Navigate to={IMAGES_PATH} replace />} />
    <Route path="pool/shared/registry/budgets" element={<RegistryBudgetsPage />} />
    <Route path="pool/shared/registry/mirror" element={<RegistryMirrorPage />} />
    <Route path="pool/shared/registry/:id" element={<RegistryImagePage />} />
    <Route path="pool/shared/registry/:id/replace" element={<RegistryReplacePage />} />
    {/* Cloud overflow: `pool/shared/cloud` is wired in `screens/settings/routes.tsx` with `settings/cloud` (LOOK190). */}
  </Route>
);
