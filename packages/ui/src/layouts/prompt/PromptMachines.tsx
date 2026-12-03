// LOOK103: the Prompt Machines body: the list in one pane with the Action column of the prototype, then the one
// action. DELIBERATE: the pool size cards of the console's own page stay out of this layout (the prototype folds them
// into the Action link, "Change the pool size", which opens the same numbers); same call as Bulletin (CRSP511).
import type { MachinesTemplateProps } from '../registry';

export function PromptMachines({ slots }: MachinesTemplateProps) {
  return (
    <div className="prompt-page prompt-page--machines">
      {slots.listWithActions ?? slots.list}
      {slots.actions}
    </div>
  );
}
