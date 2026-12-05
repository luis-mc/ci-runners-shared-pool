// The routes of Setup: its tabs and every page that opens from them (machines, runners, images and caches, the pool and
// the registry), web-console section 7 (LOOK129). The shell's route table (`App.tsx`) places them as `{setupRoutes}`;
// `e2e/tests/web-console/routes.ts` reads this file. `/setup` itself (the first-run page) stays in `App.tsx`.
import { Route } from 'react-router-dom';
import { later, onDemand } from '../lazy';
import { ImagesAndCaches } from '../images/ImagesAndCaches';
import { MachineDetail, MachinesList } from '../machines/Machines';
import { RunnersList } from '../runners/Runners';
import { SetupLayout } from './SetupLayout';
import { SetupSummary } from './SetupSummary';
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
      <Route path="summary" element={<SetupSummary />} />
      <Route path="machines" element={<MachinesList />} />
      <Route path="runners" element={<RunnersList />} />
      <Route path="images" element={<ImagesAndCaches />} />
      <Route path="sizes" element={<SizePage />} />
      <Route path="repos" element={<RepositoriesList />} />
      <Route path="repos/change" element={<ChangePoolPage />} />
    </Route>
    <Route path="setup/repos/add" element={<TurnOnPoolPage />} />
    <Route path="setup/repos/rename" element={<PoolRenamePage />} />
    <Route path="setup/repos/:owner/:name" element={<RepositoryDetail />} />
    <Route path="setup/machines/add" element={<AddMachinePage />} />
    <Route path="setup/machines/:id" element={<MachineDetail />} />
    <Route path="setup/machines/:id/restart" element={<MachineRestartPage />} />
    <Route path="setup/machines/:id/ready" element={<GetReadyPage />} />
    <Route path="setup/runners/add" element={<AddRunnersPage />} />
    <Route path="setup/runners/:id" element={<RunnerPage />} />
    <Route path="setup/images/:imageId" element={<ImageDetail />} />
    <Route path="setup/images/registry/budgets" element={<RegistryBudgetsPage />} />
    <Route path="setup/images/registry/mirror" element={<RegistryMirrorPage />} />
    <Route path="setup/images/registry/:id" element={<RegistryImagePage />} />
    <Route path="setup/images/registry/:id/replace" element={<RegistryReplacePage />} />
  </>
);
