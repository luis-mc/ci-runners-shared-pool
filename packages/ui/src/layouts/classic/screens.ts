// LOOK92: the routes Frames (classic) arranges its own way; `registry.ts` CLASSIC_SCREENS names the same keys.
import type { ScreenTemplates } from '../registry';
import { ClassicAddMachine, ClassicRepositories } from './setup/index';

export const CLASSIC_SCREEN_TEMPLATES: ScreenTemplates = {
  addMachine: ClassicAddMachine,
  repositories: ClassicRepositories,
};
