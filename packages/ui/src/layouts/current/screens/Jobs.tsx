// The Terminal arrangement of Pool > Jobs (LOOK94): the console's own list and export, placed in the prototype's
// order (the list with its toolbar, then the action bar). The page opts in to the prototype's one-row-per-job view
// (Jobs | Runs toggle) because this layout has a template; every other layout keeps the runs list.
import type { JobsTemplateProps } from '../../registry';

export function CurrentJobs({ slots }: JobsTemplateProps) {
  return (
    <div className="cur-jobs" data-screen="jobs">
      {slots.list}
      {slots.actions}
    </div>
  );
}
