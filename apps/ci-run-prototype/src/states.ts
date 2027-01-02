// LOOK212 (WP-B): the ONE map from a state to what a person sees: the status kind (glyph and colour of the shared
// `Status`, UX-58) and the word. No other file of the run/job path keeps a state map.
// Meanings, fixed: a job is `waiting` once it is queued and waits for a runner; `upcoming` is a job not queued yet
// (it needs another job): its word is "not queued yet", never "upcoming" and never "queued". A run is `waiting` while
// every job it queued still waits; `failing` is a run still going with a failed job; `timed out` is GitHub's
// `timed_out` (a failure of its own).
import type { StatusKind } from '@crsp/ui';
import type { JobState, RunState, StepState } from './data';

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
