// LOOK108: the Sheet bodies of Add a machine, Pool setup (repositories) and Suggestions, in the prototype's
// arrangement. The console's own parts are placed; a template never redraws a step of the wizard.
import type { AddMachineTemplateProps } from '../../registry';

/**
 * Add a machine: the Setup sections row sits above the sheet (the frame's section slot), then the page as the console
 * draws it. DELIBERATE (U.md 1): the prototype's Shown as, Steps, Command and Live progress boxes are not ported; the
 * shared wizard part keeps the steps, the locks, Stop and the busy state.
 */
export function SheetAddMachine({ slots, children }: AddMachineTemplateProps) {
  return (
    <>
      {slots.sections}
      {children}
    </>
  );
}
