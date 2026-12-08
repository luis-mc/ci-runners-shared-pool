// CRSP735 WP-C2 (prototype `pool11.RunnersScreen`): Setup > Runners. The list, its tiles, filters and row presses are
// `RunnersList`; the machine counts and the other console parts are in its More section.
import { RunnersList } from '../../../runners/Runners';
import { ElementProblems, ofKinds } from '../../../doctor/ElementProblems';

/** The list, then the runners' problems from the Doctor (prototype `ProblemsPane`, LOOK214; CRSP745). */
export function RunnersPage() {
  return (
    <RunnersList
      issues={<ElementProblems match={ofKinds('runner')} title="Runner setup issues" />}
    />
  );
}
