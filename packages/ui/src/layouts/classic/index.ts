// The Classic layout (CRSP476): its entry in the registry reads these.
import type { ScreenTemplates } from '../registry';
import { ClassicJobs } from './ClassicJobs';
import { ClassicRun } from './ClassicRun';
import { ClassicOverview } from './overview/ClassicOverview';
import { ClassicMachine, ClassicMachines, ClassicRunner } from './screens/index';

export { ClassicFrame } from './Frame';
export { ClassicPreview } from './Preview';
export { CLASSIC_THEME_ID, classicTheme, themeDeclarations } from './themeData';
export { ClassicJobs } from './ClassicJobs';
export { ClassicRun } from './ClassicRun';
export { ClassicMachines } from './screens/index';
export { CLASSIC_SCREEN_TEMPLATES } from './screens';

/** The page bodies Classic arranges its own way (LOOK89, LOOK90); `registry.ts` CLASSIC_SCREEN_KEYS names the same keys. */
export const CLASSIC_SCREENS: ScreenTemplates = {
  overview: ClassicOverview,
  jobs: ClassicJobs,
  run: ClassicRun,
};

/** The Setup page bodies (LOOK91): Machines, one machine and one runner. */
export const classicScreens: ScreenTemplates = {
  machines: ClassicMachines,
  machine: ClassicMachine,
  runner: ClassicRunner,
};
