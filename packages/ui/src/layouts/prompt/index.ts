// The Prompt layout (CRSP479): the registry entry the orchestrator adds at the join, and what its folder exports.
import type { LayoutInfo } from '../registry';
import { PromptFrame } from './Frame';
import { PromptMachine } from './PromptMachine';
import { PromptRunner } from './PromptRunner';
import { PromptMachines } from './PromptMachines';
import { PromptPreview } from './Preview';
import { PROMPT_THEME_ID } from './themeData';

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
  // The page bodies Prompt arranges its own way (LOOK103); `registry.ts` PROMPT_SCREENS names the same keys.
  screens: { machines: PromptMachines, machine: PromptMachine, runner: PromptRunner },
};
