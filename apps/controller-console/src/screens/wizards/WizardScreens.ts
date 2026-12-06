// The setup wizards load on demand as one chunk (web-console R6.14, CRSP501): fetched the first time one of their routes renders.
export { AddRunnersPage } from '../runners/AddRunners';
export { AddMachinePage } from '../machines/AddMachine';
export { MachineRestartPage } from '../machines/MachineRestart';
export { GetReadyPage } from '../dependencies/GetReady';
export { ChangePoolWizard } from '../repositories/ChangePool';
export { TurnOnPoolPage } from '../repositories/TurnOnPool';
export { PoolRenamePage } from '../setup/PoolName';
export { SetupEntry } from '../setup/Setup';
// LOOK192: the Setup pages that open from a tab (a page of Shared services, Add a repository) share the one on-demand chunk.
export { ImagesPage } from '../images/ImagesPage';
export { RegistryPage } from '../registry/RegistryPage';
export { GithubPage } from '../setup/GithubPage';
export { AddRepositoryPage } from '../repositories/AddRepository';
