// The Prompt layout (CRSP479): the registry entry the orchestrator adds at the join, and what its folder exports.
import type { LayoutInfo } from '../registry';
import { PromptFrame } from './Frame';
import { PromptMachine } from './PromptMachine';
import { PromptRunner } from './PromptRunner';
import { PromptMachines } from './PromptMachines';
import { PromptPreview } from './Preview';
import { PromptOverview } from './overview/PromptOverview';
import { PromptPool } from './pool/PromptPool';
import { PromptRepositories } from './setup';
import { PROMPT_THEME_ID } from './themeData';
import { PromptJobs } from './pool/PromptJobs';
import { PromptRun } from './pool/PromptRun';

export { PromptFrame } from './Frame';
export { PromptPreview } from './Preview';
export { PROMPT_THEME_ID, promptTheme, themeDeclarations } from './themeData';

/** Prompt (`prompt`): the console as a shell session. Its CSS is `layouts/prompt/prompt.css` under `layout-prompt`. */
export const PROMPT_LAYOUT: LayoutInfo = {
  slug: 'prompt',
  rootClass: 'layout-prompt',
  theme: PROMPT_THEME_ID,
  Frame: PromptFrame,
  Preview: PromptPreview,
  // The page bodies Prompt arranges its own way (LOOK101 to LOOK104); `registry.ts` PROMPT_SCREENS names the same keys.
  screens: {
    overview: PromptOverview,
    pool: PromptPool,
    jobs: PromptJobs,
    run: PromptRun,
    machines: PromptMachines,
    machine: PromptMachine,
    runner: PromptRunner,
    repositories: PromptRepositories,
  },
};
