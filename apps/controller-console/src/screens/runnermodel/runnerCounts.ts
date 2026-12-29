// LOOK508 (RES26, owner): one definition of the two runner numbers, so the machine's Runners tab heading, the machine's Overview tab and the
// Overview page never disagree. A rule is a system that has runners set on the machine (an available proposal line with a count above 0);
// "running now" is a runner with a job (state `busy`), of any kind: a kept runner, a Windows VM, a Tart VM.
import type { RunnerProposalData } from './api';

export const RUNNING_STATE = 'busy';

/** How many runners have a job now. */
export const runningNow = (runners: readonly { state: string }[]): number =>
  runners.filter((r) => r.state === RUNNING_STATE).length;

/** How many rules the machine has: the systems that have runners set. */
export const rulesOf = (p: Pick<RunnerProposalData, 'lines'>): number =>
  p.lines.filter((l) => l.available && l.made.count > 0).length;
