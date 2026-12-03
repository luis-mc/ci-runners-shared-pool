// The Sheet arrangement of Pool > Jobs (LOOK106): the prototype's band row ("JOBS", ruled and tinted) opens the list,
// then the console's own list (search, state, filters, table and its detail pane) and the export, each a row of the
// sheet. The list and the export are the console's parts; the template adds the band and the framing only.
import type { JobsTemplateProps } from '../registry';

export function SheetJobs({ title, slots, children }: JobsTemplateProps) {
  // Loading and failed states have no list slot: the console's own page says so.
  if (!slots.list) return <>{children}</>;
  return (
    <>
      <div className="sh-band" role="presentation">
        <span className="sh-band__t">{title}</span>
      </div>
      {slots.list}
      {slots.actions}
    </>
  );
}
