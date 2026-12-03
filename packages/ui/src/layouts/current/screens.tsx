// CRSP575: the page bodies Terminal arranges the way its prototype draws them. Opt-in for this layout only (the
// registry names them under `screens`); every other layout and the console's own pages stay as they were.
import type { MachinesTemplateProps } from '../registry';

/** Machines: search and filter above the list, the list in its own pane, the pool size cards and the one action. */
export function CurrentMachines({ slots }: MachinesTemplateProps) {
  return (
    <div className="current-page current-page--machines">
      {slots.listOutside ?? slots.listWithActions ?? slots.list}
      {slots.sizes}
      {slots.actions}
    </div>
  );
}
