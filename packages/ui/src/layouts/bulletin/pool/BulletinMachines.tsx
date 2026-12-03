// CRSP511: the Bulletin Machines body: the list in one box, with the Action column of the prototype, then the one
// action. The pool size cards of the console's own page stay out: the prototype shows them nowhere on this page.
import type { MachinesTemplateProps } from '../../registry';

export function BulletinMachines({ slots }: MachinesTemplateProps) {
  return (
    <div className="bulletin-page bulletin-page--machines">
      {slots.listWithActions ?? slots.list}
      {slots.actions}
    </div>
  );
}
