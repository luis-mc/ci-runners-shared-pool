// LOOK92: the Frames (classic) Add a machine, Repositories and Suggestions bodies, in the approved prototype's
// arrangement. The console's own parts are placed; a template never redraws a step of the wizard.
import { ActionBarSlotContext } from '../../../components/ActionBar';
import type { AddMachineTemplateProps } from '../../registry';

/** Add a machine: the way back, the Setup sections with Machines open, then the wizard in its pane. */
export function ClassicAddMachine({ slots }: AddMachineTemplateProps) {
  return (
    <div className="classic-setup-page">
      {slots.crumbs}
      {slots.tabs}
      {/* the prototype's Back and Next sit in the pane, not at the window foot: draw the bar in place */}
      <div className="classic-setup-page__wizard">
        <ActionBarSlotContext.Provider value={null}>
          {slots.wizard}
        </ActionBarSlotContext.Provider>
      </div>
    </div>
  );
}
