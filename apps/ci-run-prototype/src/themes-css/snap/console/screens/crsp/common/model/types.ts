// CRSP724 WP0: the ONE model of runs, jobs and steps for the CRSP, Pool and Setup pages. It is the prototype's `model.ts`
// (LOOK212) with the same exported names and shapes; the demo records are replaced by the controller's data (`map.ts`,
// `hooks.ts`). A page reads `RunView`, `JobView`, `StepView` and `JobItem` and never a contract type.
//
// Every time is in SECONDS since 1970 (a plain number, not a Date): the timelines, the facts and the words work on
// seconds as the prototype did on its demo clock. `now` is `useNow() / 1000`. `clock(t)` and `dur(s)` come from `format.ts`.
//
// SEAMS: a field the controller does not report yet (CRSP728 builds the APIs) is optional here and left `undefined`
// by the adapter; the page shows nothing for it (no "not yet" text). They are listed in `seams.ts`.

import type { RunsOn } from '../runsOn';

export type JobState =
  | 'upcoming'
  | 'waiting'
  | 'running'
  | 'passed'
  | 'failed'
  /** GitHub's `timed_out` conclusion: the job ran out its `timeout-minutes`. */
  | 'timed out'
  | 'skipped'
  | 'cancelled'
  /** A done job whose result GitHub has not said yet (CRSP804): never shown as failed. */
  | 'unknown';
export type RunState =
  'upcoming' | 'waiting' | 'running' | 'failing' | 'passed' | 'failed' | 'cancelled';
export type StepState =
  'pending' | 'running' | 'passed' | 'failed' | 'skipped' | 'cancelled';

/** The machine name of a job that ran on a GitHub-hosted runner (it has no machine or runner page). */
export const GITHUB_HOSTED = 'github';

export interface RunDef {
  /** CRSP957: the places its jobs run on, or are planned to. */
  runsOn: readonly RunsOn[];
  /** The id of the run page: /runs/<id>. */
  id: number;
  /** The run number GitHub shows (`#2731`); undefined while the controller does not know it (never the run id). */
  number?: number | undefined;
  title: string;
  /** owner/name */
  repo: string;
  pr?: { number: number; title: string } | undefined;
  branch: string;
  event: string;
  actor: string;
  attempt: number;
  attempts: number;
  workflow: string;
  workflowFile: string;
  sha: string;
  /** The page ids of its jobs, in the order of the run. */
  jobs: readonly number[];
  artifacts: readonly { name: string; size: string }[];
  /** One line on how the run ended, when GitHub says (cancelled by a newer push). */
  note?: string | undefined;
  /** The run id of an earlier attempt, when it has its own page id; a re-run of the controller keeps the id. */
  previousRunId?: number | undefined;
  /** The attempt before this one (`?attempt=` on the same run page), when there is one. */
  previousAttempt?: number | undefined;
  /** How the run was started, as the lists say it: `ready PR` and its number, `push to main`. */
  ref?: string | undefined;
  /** The run on GitHub. */
  htmlUrl?: string | undefined;
}

export interface JobDef {
  runsOn: readonly RunsOn[];
  /** CRSP958: the attempt this job's result comes from, when the re-run did not run it. */
  carriedFrom?: number | undefined;
  id: number;
  name: string;
  runId: number;
  /** Seconds since 1970. `startAt` is the second a runner took it; equal to `queuedAt` while it waits. */
  queuedAt: number;
  startAt: number;
  /** The machine id, or `GITHUB_HOSTED`. */
  machine: string;
  machineName: string;
  /** The runner id (the runner page is /pool/runners/<id>) and its full name; '' when no runner took the job. */
  runnerId: string;
  runner: string;
  labels: readonly string[];
  /** The slot of the runner on its machine (1 based), 0 when unknown. */
  slot: number;
  /** The wait in words, from the controller (`wait_text`). */
  waitWhy?: string | undefined;
  waitReason?: string | undefined;
  matrix?: string | undefined;
  needsText?: string | undefined;
  /** LOOK276: the names of the jobs it needs, from the workflow file (`Job.needs`). */
  needs?: readonly string[] | undefined;
  failHint?: string | undefined;
  skipped?: boolean | undefined;
  timedOut?: boolean | undefined;
  htmlUrl?: string | undefined;
}

export interface StepView {
  n: number;
  name: string;
  state: StepState;
  /** Seconds the step took (so far while it runs). */
  secs: number;
  /** Seconds since 1970; undefined while GitHub has not reported the step (`steps_source` is `rest` late). */
  startedAt?: number | undefined;
  endedAt?: number | undefined;
}

export interface JobView {
  def: JobDef;
  run: RunDef;
  state: JobState;
  /** Seconds waited before the runner took the job (so far while it waits). */
  waited: number;
  /** The wait in words, with the place in the line when others wait for the same machine. */
  waitText?: string | undefined;
  /** Seconds since the job started, or its full run time when done. */
  elapsed: number;
  steps: readonly StepView[];
  current?: StepView | undefined;
  failedStep?: StepView | undefined;
  /** How the newest change reached crsp: the runner at once, then GitHub a few seconds later. */
  seen: 'runner' | 'github';
  endedAt?: number | undefined;
  /** SEAM (CRSP728): what the runner measured at the start. Left out until the API reports it. */
  loadAtStart?: { memory: number; cpu: number } | undefined;
  /** SEAM (CRSP728): "clean" or what the runner still held when it took the job. */
  runnerPrepared?: string | undefined;
  /** SEAM (CRSP728): megabytes the job wrote to disk. */
  diskWrittenMb?: number | undefined;
}

export interface RunView {
  def: RunDef;
  jobs: readonly JobView[];
  state: RunState;
  elapsed: number;
  startAt: number;
  endedAt?: number | undefined;
  /** How many jobs the run has when the list did not load them (a list row carries the counts, not the jobs). */
  jobTotal?: number | undefined;
  /** The counts a list row has when `jobs` is empty: passed, failed, running, waiting. */
  counts?:
    | {
        passed: number;
        failed: number;
        running: number;
        waiting: number;
        skipped: number;
        cancelled: number;
      }
    | undefined;
}

/** A job as a list row: the record, its view, and the short where (`docker-3` on `linuxsrv`). */
export interface JobItem {
  /** The page id of the job: the row opens /jobs/<id>. */
  id: number;
  job: {
    id: string;
    link: number;
    name: string;
    machine: string;
    /** The runner's short name (`pool-2`, `ubuntu-latest`); empty when no runner took it. */
    runner: string;
  };
  run: RunDef;
  view: JobView;
  state: JobState;
  waited: number;
  ran: number;
  /** The second it ended, else the second it was last seen (now). */
  at: number;
}

/** What a list filters by; empty text means no filter (a value is the id the address carries). */
export interface ListFilter {
  repo?: string | undefined;
  machine?: string | undefined;
  runner?: string | undefined;
  result?: string | undefined;
  branch?: string | undefined;
  /** Seconds since 1970; the window of the finished lists. */
  from?: number | undefined;
  to?: number | undefined;
  /** SEAM (CRSP728): free text, workflow and actor. Sent to the controller only once it filters on them. */
  q?: string | undefined;
  workflow?: string | undefined;
  actor?: string | undefined;
}

/** What a list hook gives: the rows, the total, and whether more pages exist. */
export interface ListPage<T> {
  rows: readonly T[];
  total: number;
  /** True when the controller has more than the rows loaded. */
  more: boolean;
}
