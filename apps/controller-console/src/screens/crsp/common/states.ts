// CRSP724 WP0 (prototype LOOK212 `states.ts`): the ONE map from a state to what a person sees, the status kind (glyph and
// colour of the shared `Status`, UX-58) and the word. No other file of the CRSP, Pool or Setup pages keeps a state map.
// Meanings, fixed: a job is `waiting` once it is queued and waits for a runner; `upcoming` is a job not queued yet (it
// needs another job): its word is "not queued yet", never "upcoming" and never "queued". A run is `waiting` while every
// job it queued still waits; `failing` is a run still going with a failed job; `timed out` is GitHub's `timed_out`.
// `fromApi*` turn the controller's `state` and `result` into these keys (the one place that does).
import type { StatusKind } from '@crsp/ui';
import type { Schemas } from '../../../api/api';
import type { JobState, RunState, StepState } from './model/types';

export interface StatusOf {
  kind: StatusKind;
  word: string;
}

const JOB: Record<JobState, StatusOf> = {
  upcoming: { kind: 'off', word: 'not queued yet' },
  waiting: { kind: 'waiting', word: 'waiting' },
  running: { kind: 'running', word: 'running' },
  passed: { kind: 'ok', word: 'passed' },
  failed: { kind: 'failed', word: 'failed' },
  'timed out': { kind: 'failed', word: 'timed out' },
  skipped: { kind: 'off', word: 'skipped' },
  cancelled: { kind: 'off', word: 'cancelled' },
  unknown: { kind: 'info', word: 'result not known yet' },
};

const RUN: Record<RunState, StatusOf> = {
  upcoming: { kind: 'off', word: 'not queued yet' },
  waiting: { kind: 'waiting', word: 'waiting' },
  running: { kind: 'running', word: 'running' },
  failing: { kind: 'failed', word: 'failing' },
  passed: { kind: 'ok', word: 'passed' },
  failed: { kind: 'failed', word: 'failed' },
  cancelled: { kind: 'off', word: 'cancelled' },
};

const STEP: Record<StepState, StatusOf> = {
  pending: { kind: 'off', word: 'not started' },
  running: { kind: 'running', word: 'running' },
  passed: { kind: 'ok', word: 'passed' },
  failed: { kind: 'failed', word: 'failed' },
  skipped: { kind: 'off', word: 'skipped' },
  cancelled: { kind: 'off', word: 'cancelled' },
};

export type RepoState = 'active' | 'waiting' | 'idle';
const REPO: Record<RepoState, StatusOf> = {
  active: { kind: 'running', word: 'running' },
  waiting: { kind: 'waiting', word: 'waiting' },
  idle: { kind: 'off', word: 'idle' },
};

export const jobStatus = (s: JobState): StatusOf => JOB[s];
export const runStatus = (s: RunState): StatusOf => RUN[s];
export const stepStatus = (s: StepState): StatusOf => STEP[s];
export const repoStatus = (s: RepoState): StatusOf => REPO[s];

/** The job states a list filters by, as chips, in this order. */
export const RESULT_STATES = ['passed', 'failed', 'timed out', 'cancelled'] as const;

type Job = Pick<Schemas['Job'], 'state' | 'result' | 'wait_reason'>;

/** The controller's job `state` and `result` as a job state. A queued job with no wait reason is "not queued yet". */
export function jobStateFromApi(j: Job): JobState {
  if (j.state === 'running') return 'running';
  if (j.state === 'queued') return j.wait_reason ? 'waiting' : 'upcoming';
  switch (j.result) {
    case 'success':
      return 'passed';
    case 'skipped':
      return 'skipped';
    case 'cancelled':
      return 'cancelled';
    case 'timed_out':
      return 'timed out';
    case undefined:
      // A done job with no result: GitHub has not said how it ended (CRSP804). Never read as failed.
      return 'unknown';
    default:
      // failure and lost are read as failed.
      return 'failed';
  }
}

/** The state of a step: `result` says how a done step ended. */
export function stepStateFromApi(
  s: Pick<Schemas['StepItem'], 'state' | 'result'>,
): StepState {
  if (s.state === 'running') return 'running';
  if (s.state === 'queued') return 'pending';
  if (s.state === 'skipped' || s.result === 'skipped') return 'skipped';
  if (s.result === 'failure') return 'failed';
  if (s.result === 'cancelled') return 'cancelled';
  return 'passed';
}

/** The state of a run from its own state, its result and the states of its jobs (when they are known). */
export function runStateFromApi(
  run: Pick<Schemas['RunSummary'], 'state' | 'result'>,
  jobs: readonly JobState[],
): RunState {
  if (run.state === 'queued') return 'waiting';
  if (run.state === 'running') {
    if (jobs.some((s) => s === 'failed' || s === 'timed out')) return 'failing';
    return jobs.length > 0 && !jobs.includes('running') && jobs.includes('waiting')
      ? 'waiting'
      : 'running';
  }
  if (run.result === 'success') return 'passed';
  if (run.result === 'cancelled') return 'cancelled';
  if (run.result) return 'failed';
  if (jobs.some((s) => s === 'failed' || s === 'timed out')) return 'failed';
  if (jobs.includes('cancelled')) return 'cancelled';
  return 'passed';
}
