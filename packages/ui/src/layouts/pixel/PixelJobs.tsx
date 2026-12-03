// The Pixel arrangement of Pool > Jobs (LOOK100, ported from the approved review prototype, not redesigned): the list
// of jobs, drawn by the console as a slot, sits in one tile panel with the export under it. The list and the export are
// the console's own parts; this file only places them.
import type { JobsTemplateProps } from '../registry';

export function PixelJobs({ slots }: JobsTemplateProps) {
  return (
    <section className="px-panel px-panel--jobs" id="px-jobs">
      {slots.list}
      {slots.actions}
    </section>
  );
}
