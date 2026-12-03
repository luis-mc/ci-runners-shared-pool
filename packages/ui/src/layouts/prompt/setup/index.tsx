// LOOK104: the Prompt Pool setup body in the prototype's arrangement: the tiles and notes, the three groups as
// command outputs (each with its `crsp` line), the one action bar in the page under them, then the App and the switch.
// The console's own parts are placed; nothing is redrawn. What the prototype drops (the organisation pools and the
// permissions guide, `more`) stays below, as the shipped console shows it (DELIBERATE, U.md rule 1).
import { ActionBarSlotContext } from '../../../components/ActionBar';
import type { RepositoriesTemplateProps } from '../../registry';

export function PromptRepositories({ slots, data, children }: RepositoriesTemplateProps) {
  // While the list has not arrived (or has failed) the console's own page carries the loading and failed state.
  if (!data) return <>{children}</>;
  return (
    <div className="prompt-page" data-screen="repositories">
      {slots.notices}
      {slots.health}
      {slots.listNotes}
      <div className="prompt-stack" data-groups>
        {slots.needsYou}
        {slots.using}
        {slots.notUsing}
      </div>
      <ActionBarSlotContext.Provider value={null}>
        {slots.actionBar}
      </ActionBarSlotContext.Provider>
      <div className="prompt-stack">
        {slots.githubApp}
        {slots.runsOnPr}
      </div>
      {slots.more}
    </div>
  );
}
