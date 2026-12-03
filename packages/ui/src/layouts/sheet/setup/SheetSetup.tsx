// CRSP571, LOOK107: the Sheet bodies of Machines, Machine and Runner, in the prototype's arrangement: sections are
// bands of the sheet (the box, its legend and its card shadow are drawn flat by `setup.css`), the list carries its
// Action column and the command that reads it, and the one action sits at the right under the list. The list, the
// sections, the edit bar and the questions are the console's own parts; this file only places them.
import { PageHeader } from '../../../components/layout';
import type {
  MachineTemplateProps,
  MachinesTemplateProps,
  RunnerTemplateProps,
} from '../../registry';

/** Machines: the list with its Action column, the one action, then the pool size cards the console keeps (DELIBERATE: the prototype folds them into the Pool column). */
export function SheetMachines({ slots }: MachinesTemplateProps) {
  return (
    <div className="sh-page sh-page--machines">
      {slots.listWithActions ?? slots.list}
      {slots.actions}
      {slots.sizes}
    </div>
  );
}

/** Machine: the name, the one action with its line, the notices, the sections as bands, the edit bar and the questions. */
export function SheetMachine({ title, lead, data, slots }: MachineTemplateProps) {
  return (
    <div className="sh-page sh-page--machine">
      <PageHeader title={title} lead={lead} />
      {slots.notices}
      <div className="sh-page__action">
        {slots.action}
        {data?.hint ? <p className="sh-page__hint">{data.hint}</p> : null}
      </div>
      {slots.sections}
      {slots.edit}
      {slots.dialogs}
    </div>
  );
}

/** Runner: the way back, then the title, health, stats and timeline as bands. */
export function SheetRunner({ slots }: RunnerTemplateProps) {
  return (
    <div className="sh-page sh-page--runner">
      {slots.crumbs}
      {slots.content}
    </div>
  );
}
