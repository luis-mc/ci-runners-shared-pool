// LOOK90: the Classic arrangement of Pool > Jobs (the approved prototype). The list opens as one row per job (the
// `listsJobs` seam of the console's jobs screen), the list is the console's own part drawn as a slot, then the export.
import type { JobsTemplateProps } from '../registry';

export function ClassicJobs({ slots }: JobsTemplateProps) {
  return (
    <>
      {slots.list}
      {slots.actions}
    </>
  );
}
ClassicJobs.listsJobs = true;
