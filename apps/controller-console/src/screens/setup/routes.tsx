// The routes of Setup (LOOK192, owner choice D300): three tabs, Repositories, Pool and Shared services, and every page
// that opens from them. There are no redirects: an address that is gone (`/setup/summary`, `/setup/machines`,
// `/setup/runners`, `/setup/images`, `/setup/sizes`, `/setup/cloud`, `/setup/github`, `/setup/repos/...`) answers Not
// found. The shell's route table (`App.tsx`) places them as `{setupRoutes}`; `e2e/tests/web-console/routes.ts` reads
// this file. `/setup` itself (the first-run page, else the first tab) stays in `App.tsx`.
import { Route } from 'react-router-dom';
import { later, onDemand } from '../lazy';
import { MachineDetail } from '../machines/Machines';
import { RunnersList } from '../runners/Runners';
import { SetupLayout } from './SetupLayout';
import { SetupPool } from './SetupPool';
import { SetupShared } from './SetupShared';
import { SizePage } from './SizePage';

// The setup wizards load on demand as one chunk (web-console R6.14, CRSP501); a wizard opened by a deep link fetches it on arrival.
const loadWizards = () => import('../wizards/WizardScreens');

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

const ImagesPage = onDemand(() => loadWizards().then((m) => m.ImagesPage), {
  heading: 'Images and caches',
});

const RegistryPage = onDemand(() => loadWizards().then((m) => m.RegistryPage), {
  heading: 'Image registry',
});

const GithubPage = onDemand(() => loadWizards().then((m) => m.GithubPage), {
  heading: 'GitHub App',
});

const AddRepositoryPage = onDemand(() => loadWizards().then((m) => m.AddRepositoryPage), {
  heading: 'Add a repository',
});

const ImageDetail = later(
  () => import('../images/ImageDetail').then((m) => m.ImageDetail),
  { heading: 'Image' },
);

const RepositoriesList = later(() =>
  import('../repositories/Repositories').then((m) => m.RepositoriesList),
);

const RepositoryDetail = later(
  () => import('../repositories/Repositories').then((m) => m.RepositoryDetail),
  { heading: 'Repository' },
);

const AddMachinePage = onDemand(() => loadWizards().then((m) => m.AddMachinePage), {
  heading: 'Add a machine',
});

const GetReadyPage = onDemand(() => loadWizards().then((m) => m.GetReadyPage), {
  heading: 'Get this machine ready',
});

const MachineRestartPage = onDemand(
  () => loadWizards().then((m) => m.MachineRestartPage),
  { heading: 'Restart the service' },
);

const ChangePoolPage = onDemand(() => loadWizards().then((m) => m.ChangePoolWizard), {
  loading: 'Loading',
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

const RunnerPage = later(
  () => import('../runners/RunnerPage').then((m) => m.RunnerPage),
  { heading: 'Runner' },
);

export const setupRoutes = (
  <>
    <Route path="setup" element={<SetupLayout />}>
      <Route path="repositories" element={<RepositoriesList />} />
      <Route path="repositories/change" element={<ChangePoolPage />} />
      <Route path="pool" element={<SetupPool />} />
      <Route path="pool/runners" element={<RunnersList />} />
      <Route path="shared" element={<SetupShared />} />
    </Route>
    <Route path="setup/repositories/add" element={<AddRepositoryPage />} />
    <Route path="setup/repositories/turn-on" element={<TurnOnPoolPage />} />
    <Route path="setup/repositories/:owner/:name" element={<RepositoryDetail />} />
    <Route path="setup/pool/sizes" element={<SizePage />} />
    <Route path="setup/pool/machines/add" element={<AddMachinePage />} />
    <Route path="setup/pool/machines/:id" element={<MachineDetail />} />
    <Route path="setup/pool/machines/:id/restart" element={<MachineRestartPage />} />
    <Route path="setup/pool/machines/:id/ready" element={<GetReadyPage />} />
    <Route path="setup/pool/runners/add" element={<AddRunnersPage />} />
    <Route path="setup/pool/runners/:id" element={<RunnerPage />} />
    <Route path="setup/shared/github" element={<GithubPage />} />
    <Route path="setup/shared/github/rename" element={<PoolRenamePage />} />
    <Route path="setup/shared/images" element={<ImagesPage />} />
    <Route path="setup/shared/images/:imageId" element={<ImageDetail />} />
    <Route path="setup/shared/registry" element={<RegistryPage />} />
    <Route path="setup/shared/registry/budgets" element={<RegistryBudgetsPage />} />
    <Route path="setup/shared/registry/mirror" element={<RegistryMirrorPage />} />
    <Route path="setup/shared/registry/:id" element={<RegistryImagePage />} />
    <Route path="setup/shared/registry/:id/replace" element={<RegistryReplacePage />} />
    {/* Cloud overflow: `setup/shared/cloud` is wired in `screens/settings/routes.tsx` with `settings/cloud` (LOOK190). */}
  </>
);
