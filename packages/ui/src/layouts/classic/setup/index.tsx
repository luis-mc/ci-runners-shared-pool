// LOOK92: the Frames (classic) Add a machine, Repositories and Suggestions bodies, in the approved prototype's
// arrangement. The console's own parts are placed; a template never redraws a step of the wizard.
import { ActionBarSlotContext } from '../../../components/ActionBar';
import type { AddMachineTemplateProps, RepositoriesTemplateProps } from '../../registry';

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

/** Pool setup: the tiles, the notes, Needs you across, Using and Not using side by side, the bar, the App beside the switch. */
export function ClassicRepositories({
  slots,
  data,
  children,
}: RepositoriesTemplateProps) {
  // While the list has not arrived (or has failed) the console's own page carries the loading and failed state.
  if (!data) return <>{children}</>;
  return (
    <div className="classic-setup-page">
      {slots.notices}
      {slots.health}
      {slots.listNotes}
      {slots.needsYou}
      <div className="classic-setup-page__grid">
        {slots.using}
        {slots.notUsing}
      </div>
      {/* the prototype's one bar sits in the page under the boxes, not at the window foot: draw it in place */}
      <ActionBarSlotContext.Provider value={null}>
        {slots.actionBar}
      </ActionBarSlotContext.Provider>
      <div className="classic-setup-page__grid">
        {slots.githubApp}
        {slots.runsOnPr}
      </div>
      {slots.more}
    </div>
  );
}
