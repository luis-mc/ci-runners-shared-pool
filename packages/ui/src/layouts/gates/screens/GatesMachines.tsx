// LOOK97: the Gate Board Machines body: one toolbar row over the list in one panel, with the Action column and the
// command of the prototype, then the one action. The pool size cards stay out: the prototype shows them nowhere here.
import type { MachinesTemplateProps } from '../../registry';

export function GatesMachines({ slots }: MachinesTemplateProps) {
  return (
    <div className="gates-page gates-page--machines">
      {slots.listWithActions ?? slots.list}
      {slots.actions}
    </div>
  );
}
