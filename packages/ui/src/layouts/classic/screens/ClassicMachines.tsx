// LOOK91: the Classic Machines body: the search and the filters above the box, then the list in one box with the
// prototype's Action column, then the one action. The pool size cards of the console's own page stay out (DELIBERATE:
// the prototype shows them nowhere on this page; the Action column links to the same place).
import type { MachinesTemplateProps } from '../../registry';

export function ClassicMachines({ slots }: MachinesTemplateProps) {
  return (
    <div className="classic-page classic-page--machines">
      {slots.listToolbarOutside ?? slots.listWithActions ?? slots.list}
      {slots.actions}
    </div>
  );
}
