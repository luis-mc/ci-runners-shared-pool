// CRSP575: the page bodies Terminal arranges the way its prototype draws them. Opt-in for this layout only (the
// registry names them under `screens`); every other layout and the console's own pages stay as they were.
import { PageHeader } from '../../components/layout';
import type { MachineTemplateProps, MachinesTemplateProps } from '../registry';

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

/** Machine: the name and system, the one action with its line beside it, the sections, the edit bar. */
export function CurrentMachine({ title, lead, data, slots }: MachineTemplateProps) {
  return (
    <>
      <PageHeader title={title} lead={lead} />
      <div className="current-page current-page--machine">
        <div className="current-action">
          {slots.action}
          <span className="current-action__hint">{data?.hint}</span>
        </div>
        {slots.notices}
        {slots.sections}
        {slots.edit}
        {slots.dialogs}
      </div>
    </>
  );
}
