// LOOK90: the Classic arrangement of Pool > Jobs (the approved prototype). The list opens as one row per job (the
// `listsJobs` seam of the console's jobs screen) and is drawn as one board: the choices with their counts, the search,
// the filters line, then one numbered pane with the `crsp` command, the count and the table. The list is the console's
// own part drawn as a slot; the extras below are on for this route only, so every other Classic route draws as before.
import {
  FrameExtrasContext,
  useFrameExtras,
  type FrameExtras,
} from '../../components/FrameExtras';
import { useMemo } from 'react';
import type { JobsTemplateProps } from '../registry';

export function ClassicJobs({ slots }: JobsTemplateProps) {
  const outer = useFrameExtras();
  const extras = useMemo<FrameExtras>(
    () => ({ ...outer, commandLines: true, listBoard: true }),
    [outer],
  );
  return (
    <>
      <FrameExtrasContext.Provider value={extras}>
        {slots.list}
      </FrameExtrasContext.Provider>
      {slots.actions}
    </>
  );
}
ClassicJobs.listsJobs = true;
