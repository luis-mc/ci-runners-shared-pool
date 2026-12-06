// Now page (LOOK164, P12): the addresses and the words. One place, so the page, its tests and the shared paths file
// (P16 swaps these constants for `screens/pool/paths.ts`) say the same thing. Prototype: `screens.tsx` NowScreen.
import { formatDuration, formatTime } from '@crsp/ui';
import type { Schemas } from '../../api/api';

type Job = Schemas['Job'];

/** Q-N11: the window of "Failed, last 15 min" is fixed, as in the prototype. */
export const FINISHED_WINDOW_MINUTES = 15;
export const FINISHED_WINDOW_MS = FINISHED_WINDOW_MINUTES * 60 * 1000;
/** The finished list shows this many runs, then says how many more. */
export const SHOWN_FINISHED_RUNS = 6;
/** The idle state shows this many last runs. */
export const SHOWN_LAST_RUNS = 3;
/** A change younger than this was told by the runner; later GitHub confirms it (prototype `lastChange`). */
export const RUNNER_TOLD_MS = 4000;

// P16 replaces these with the names of `screens/pool/paths.ts`.
export const runPath = (runId: number): string => `/pool/now/runs/${runId}`;
export const jobPath = (jobId: number): string => `/pool/now/jobs/${jobId}`;
export const machinePath = (machineId: string): string => `/pool/machines/${machineId}`;
export const HISTORY_PATH = '/pool/history';
export const OPEN_ANCHOR = '#open';

export const NOW_WORDS = {
  title: 'Now',
  idleLead: 'Nothing is running or waiting.',
  loading: 'Loading the pool',
  couldNotLoad: 'Could not load the pool.',
  keepsTrying: 'The console keeps trying.',
  couldNotLoadFinished: 'Could not load the jobs that finished.',
  lastRuns: 'Last runs',
  openPane: 'Running and waiting',
  finishedPane: `Finished in the last ${FINISHED_WINDOW_MINUTES} minutes`,
  machinesPane: 'Machines',
  running: 'Running',
  waiting: 'Waiting',
  failed: `Failed, last ${FINISHED_WINDOW_MINUTES} min`,
  seeThem: 'See them',
  seeWhy: 'See why',
  seeFailures: 'See the failures',
  nothingWaits: 'nothing waits',
  noneFailed: 'none failed',
  historyLead: 'Older jobs, with search and CSV export:',
  history: 'History',
} as const;

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** The lead under the title (prototype `lead`). */
export function leadWords(c: {
  running: number;
  waiting: number;
  runs: number;
  failed: number;
}): string {
  if (c.running + c.waiting === 0) return NOW_WORDS.idleLead;
  const waits =
    c.waiting === 0 ? 'none waits' : `${c.waiting} ${plural(c.waiting, 'waits', 'wait')}`;
  const failed = c.failed
    ? `${c.failed} failed in the last ${FINISHED_WINDOW_MINUTES} minutes.`
    : `None failed in the last ${FINISHED_WINDOW_MINUTES} minutes.`;
  return `${c.running} ${plural(c.running, 'job runs', 'jobs run')}, ${waits}, in ${c.runs} ${plural(c.runs, 'run', 'runs')}. ${failed}`;
}

/** Q-X5: the console says slots, the prototype says runners. */
export function idleWords(
  free: number,
  machines: number,
  offline: readonly string[],
): string {
  const off = offline.length ? ` (${offline.join(', ')} offline)` : '';
  return `The pool is ready: ${free} free ${plural(free, 'slot', 'slots')} on ${machines} ${plural(machines, 'machine', 'machines')}${off}. A new job shows here within about a second.`;
}

export function busyNote(busy: number, all: number, machines: number): string {
  return `${busy} of ${all} slots busy on ${machines} ${plural(machines, 'machine', 'machines')}`;
}

export const moreFinishedWords = (n: number): string =>
  `and ${n} more finished ${plural(n, 'run', 'runs')}.`;

const ordinal = (n: number): string => {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10 > 3 ? 0 : n % 10] ?? 'th'}`;
};

/** The place of a waiting job in the line (prototype `queueLine`). `readAt` is the time the estimate was read (ms). */
export function queueWords(
  job: Pick<Job, 'queue_position' | 'queue_eta'>,
  inLine: number,
  machine: string | undefined,
  readAt: number,
): string {
  const place =
    job.queue_position !== undefined
      ? `${ordinal(job.queue_position)} of ${inLine} in line${machine ? ` for ${machine}` : ''}`
      : undefined;
  if (!job.queue_eta)
    return place
      ? `${place}; starts as soon as a runner is free`
      : 'starts as soon as a runner is free';
  const at = readAt + job.queue_eta.p50 * 1000;
  const mins = Math.max(1, Math.round(job.queue_eta.p50 / 60));
  const when = `expected to start about ${formatTime(at)}, in ${mins} min`;
  return place ? `${place}; ${when}` : when;
}

/** "Step 3 of 8: Build" / "Failed at step 5 of 8: name" / "All 8 steps passed". */
export function stepWords(job: Job): string {
  const total = job.steps_total;
  const of = total ? ` of ${total}` : '';
  if (job.state === 'running')
    return job.step_current
      ? `Step ${job.step_current.number}${of}: ${job.step_current.name}`
      : 'Running';
  if (job.state === 'done') {
    if (job.result === 'success') return total ? `All ${total} steps passed` : 'Passed';
    if (job.result === 'cancelled') return job.failure_summary ?? 'Cancelled';
    if (job.failed_step)
      return `Failed at step ${job.failed_step.number}${of}: ${job.failed_step.name}`;
    return job.failure_summary ?? 'Failed';
  }
  return '';
}

export const waitingFor = (name: string, n: number): string => `${n} for ${name}`;

export function timeWords(
  job: Pick<
    Job,
    'state' | 'queued_at' | 'started_at' | 'run_seconds' | 'slot_wait_seconds'
  >,
  now: number,
): string {
  if (job.state === 'queued')
    return job.queued_at
      ? `waiting ${formatDuration((now - Date.parse(job.queued_at)) / 1000)}`
      : '';
  if (job.state === 'running')
    return job.started_at
      ? `running ${formatDuration((now - Date.parse(job.started_at)) / 1000)}`
      : '';
  return job.run_seconds !== undefined ? `took ${formatDuration(job.run_seconds)}` : '';
}

/** The meta line of a run block: `repo · workflow · PR #7 | push to main · attempt 2`. */
export function runMeta(
  j: Pick<
    Job,
    'repository' | 'workflow' | 'pull_request' | 'trigger' | 'branch' | 'run_attempt'
  >,
): string {
  const how = j.pull_request
    ? `PR #${j.pull_request}`
    : [j.trigger, j.branch].filter(Boolean).join(' to ');
  return [
    j.repository,
    j.workflow,
    how,
    j.run_attempt > 1 ? `attempt ${j.run_attempt}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
