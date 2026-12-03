// The Prompt arrangement of Pool > Jobs (LOOK102, D162: ported from the approved review prototype, not redesigned).
// The list is the console's own part: the page is the output of `crsp job list`, so the list shows its command lines
// and its counts as the prototype's chips do (`FrameExtras`), scoped to this page. The prototype lists one row per
// job; the console lists one row per workflow run (owner decision 2 Dec 2026), a deliberate difference.
import { useMemo } from 'react';
import { FrameExtrasContext, type FrameExtras } from '../../../components/FrameExtras';
import type { JobsTemplateProps } from '../../registry';

const EXTRAS: FrameExtras = { commandLines: true, listBoard: true };

export function PromptJobs({ slots }: JobsTemplateProps) {
  const extras = useMemo(() => EXTRAS, []);
  return (
    <FrameExtrasContext.Provider value={extras}>
      <div className="prompt-jobs">
        {slots.list}
        {slots.actions}
      </div>
    </FrameExtrasContext.Provider>
  );
}
