// LOOK212 (WP-M): the ONE model of runs, jobs and steps. Every list (Runs, Jobs, Repositories, the overview counts, the
// machine and runner pages) and every page (run page, job page, log, timelines) reads its runs and jobs from here.
//
//   Records   RUN_RECS / JOB_RECS: the scenario runs (data.ts + scenario.ts) and the background feed (runlists10.ts:
//             the runs that span the recording and the finished history before it), all on ONE simulated clock t.
//             A record's id IS its page id: /runs/<run id>, /jobs/<job id>. No join, no modulo, no `?run=` bridge.
//   State     runAt(run, t) -> RunView, jobAt(job, t) -> JobView, stepAt(job, n, t) -> StepView: pure functions of t
//             (the state machine itself lives in data.ts; this file gives it the records).
//   Lists     liveRuns / finishedRuns / jobItems / liveJobs / finishedJobs and the repository counts are filters over
//             the same records at t, so a row's state, times and steps are the page's.
//
// Old addresses: `runRec` / `jobRec` also take the LOOK196 list ids (`run-2731`, `r1-19`) so a page can redirect them.
import {
  GITHUB_HOSTED,
  JOBS as SCENARIO_JOBS,
  MACHINES,
  machineLabel,
  RUNS as SCENARIO_RUNS,
  jobAt as jobStateOf,
  runAt as runStateOf,
  runnerShort,
  type JobDef,
  type JobState,
  type JobView,
  type RunDef,
  type RunState,
  type RunView,
  type StepView,
} from './data';
import { FEED_JOBS, FEED_RUNS } from './runlists10';
import { demoRand as rand, demoSeed as seedOf } from './fleet';

export type { JobDef, JobState, JobView, RunDef, RunState, RunView, StepView };
export { GITHUB_HOSTED, machineLabel };

// ------------------------------------------------------------------------------------------ records

export const RUN_RECS: readonly RunDef[] = [...SCENARIO_RUNS, ...FEED_RUNS];
export const JOB_RECS: readonly JobDef[] = [...SCENARIO_JOBS, ...FEED_JOBS];

const RUN_BY_ID = new Map(RUN_RECS.map((r) => [r.id, r]));
const JOB_BY_ID = new Map(JOB_RECS.map((j) => [j.id, j]));
const RUN_BY_LEGACY = new Map(RUN_RECS.filter((r) => r.legacyId).map((r) => [r.legacyId as string, r]));
const JOB_BY_LEGACY = new Map(JOB_RECS.filter((j) => j.legacyId).map((j) => [j.legacyId as string, j]));

/**
 * LOOK448, LOOK449: a run and its one job made while the prototype runs (the first job and the merged pull request's run of Turn on). They are
 * found by their page ids like any record, so /runs/<id> and /runs/<id>/jobs/<id> open. The lists above are not changed: the demo layer lists
 * these runs itself.
 */
export function addRuntimeRecords(run: RunDef, job: JobDef): void {
  RUN_BY_ID.set(run.id, run);
  JOB_BY_ID.set(job.id, job);
}
let missing: ((id: number) => void) | undefined;
/** The demo layer says how to make a record the static data does not hold (called once for an id that is not found). */
export const onMissingRecord = (fn: (id: number) => void): void => {
  missing = fn;
};

/** A run record by its page id (number or text) or an old list id. */
export function runRec(key: number | string | null | undefined): RunDef | undefined {
  if (key === null || key === undefined || key === '') return undefined;
  if (!RUN_BY_ID.has(Number(key))) missing?.(Number(key));
  return RUN_BY_ID.get(Number(key)) ?? RUN_BY_LEGACY.get(String(key));
}

/** A job record by its page id (number or text) or an old list id. */
export function jobRec(key: number | string | null | undefined): JobDef | undefined {
  if (key === null || key === undefined || key === '') return undefined;
  if (!JOB_BY_ID.has(Number(key))) missing?.(Number(key));
  return JOB_BY_ID.get(Number(key)) ?? JOB_BY_LEGACY.get(String(key));
}

const jobsOfRun = (run: RunDef): JobDef[] => run.jobs.map((id) => JOB_BY_ID.get(id) as JobDef);

// ------------------------------------------------------------------------------------------ state at t

/** The job at second t. */
export function jobAt(job: JobDef | number, t: number): JobView {
  const def = typeof job === 'number' ? (JOB_BY_ID.get(job) as JobDef) : job;
  return jobStateOf(def, t, RUN_BY_ID.get(def.runId));
}

/** The run at second t, its jobs included. */
export function runAt(run: RunDef | number, t: number): RunView {
  const def = typeof run === 'number' ? (RUN_BY_ID.get(run) as RunDef) : run;
  return runStateOf(def, t, jobsOfRun(def));
}

/** Step n (from 1) of a job at second t. */
export const stepAt = (job: JobDef | number, n: number, t: number): StepView | undefined =>
  jobAt(job, t).steps[n - 1];

export const isOpenRun = (s: RunState): boolean => s === 'waiting' || s === 'running' || s === 'failing';
export const isDoneRun = (s: RunState): boolean => s === 'passed' || s === 'failed' || s === 'cancelled';
export const isLiveState = (s: JobState): boolean => s === 'waiting' || s === 'running';

/** When the job ran, over the whole clock (it never changes): for counts at many seconds without stepping it. */
interface Span {
  start: number;
  end: number;
  ran: boolean;
}
const SPANS = new Map<number, Span>();
export function jobSpan(def: JobDef): Span {
  const got = SPANS.get(def.id);
  if (got) return got;
  const last = jobAt(def, 1e9);
  const ran = last.state !== 'skipped' && !(last.state === 'cancelled' && (last.endedAt ?? 0) <= def.startAt);
  const span = { start: def.startAt, end: last.endedAt ?? Infinity, ran };
  SPANS.set(def.id, span);
  return span;
}

// ------------------------------------------------------------------------------------------ lists

/** A job as a list row: the record, its view at t, and the short where (`docker-3` on `linuxsrv`). */
export interface JobItem {
  /** The page id of the job: the row opens /jobs/<id>. */
  id: number;
  job: {
    /** The page id as text (row keys, metrics seed). */
    id: string;
    /** = the page id. Kept for the pages that still build `/jobs/${link}` by hand (pool11, runner12, WP-C2). */
    link: number;
    name: string;
    machine: string;
    /** The runner's short name (`pool-2`, `ubuntu-latest`); empty when no runner took it. */
    runner: string;
  };
  run: RunDef;
  view: JobView;
  state: JobState;
  /** Seconds it waited (so far). */
  waited: number;
  /** Seconds it ran (so far). */
  ran: number;
  /** The second it ended, else the second it was last seen (t). */
  at: number;
}

function itemOf(view: JobView, t: number): JobItem {
  const d = view.def;
  const short = d.runner ? (d.machine === GITHUB_HOSTED ? d.runner : runnerShort(d.runner, d.machine)) : '';
  return {
    id: d.id,
    job: { id: String(d.id), link: d.id, name: d.name, machine: d.machine, runner: short },
    run: view.run,
    view,
    state: view.state,
    waited: view.waited,
    ran: view.elapsed,
    at: view.endedAt ?? t,
  };
}

/** Every job that was queued by second t (upcoming jobs have no place yet), in the order of the records. */
export function jobItems(t: number): JobItem[] {
  const out: JobItem[] = [];
  for (const d of JOB_RECS) {
    if (d.queuedAt > t) continue;
    const v = jobAt(d, t);
    if (v.state === 'upcoming') continue;
    out.push(itemOf(v, t));
  }
  return out;
}

export const isLiveJob = (j: { state: JobState }): boolean => isLiveState(j.state);

/** Jobs that wait or run at t. */
export const liveJobs = (t: number): JobItem[] => jobItems(t).filter(isLiveJob);

/** Jobs that ended by t, newest end first. */
export const finishedJobs = (t: number): JobItem[] =>
  jobItems(t)
    .filter((j) => !isLiveJob(j))
    .sort((a, b) => b.at - a.at);

/** Every run started by t (a run with no job queued yet has no place). */
export function runsAt(t: number): RunView[] {
  return RUN_RECS.map((r) => runAt(r, t)).filter((r) => r.state !== 'upcoming');
}

/** Runs that wait or run at t, the newest start first. */
export const liveRuns = (t: number): RunView[] =>
  runsAt(t)
    .filter((r) => isOpenRun(r.state))
    .sort((a, b) => b.startAt - a.startAt);

/** Runs that ended by t, newest end first. */
export const finishedRuns = (t: number): RunView[] =>
  runsAt(t)
    .filter((r) => isDoneRun(r.state))
    .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0));

/** The repositories that have runs, in the order of their first record. */
export const RUN_REPOS: readonly string[] = [...new Set(RUN_RECS.map((r) => r.repo))];

export const liveRunsOf = (repo: string, t: number): RunView[] => liveRuns(t).filter((r) => r.def.repo === repo);

const liveJobStates = (repo: string, t: number): JobState[] =>
  liveRunsOf(repo, t).flatMap((r) => r.jobs.map((j) => j.state));

/** Jobs of a repository that wait for a runner now. */
export const queuedJobsOf = (repo: string, t: number): number =>
  liveJobStates(repo, t).filter((s) => s === 'waiting').length;

export const runningJobsOf = (repo: string, t: number): number =>
  liveJobStates(repo, t).filter((s) => s === 'running').length;

/** The last `n` finished runs of a repository at t, newest first (records only, never invented). */
export const lastRuns = (repo: string, t: number, n = 10): RunView[] =>
  finishedRuns(t)
    .filter((r) => r.def.repo === repo)
    .slice(0, n);

/** Runs active (started, not ended) at second `at`. */
export function runsActiveAt(at: number): number {
  let n = 0;
  for (const r of RUN_RECS) {
    const spans = jobsOfRun(r).map(jobSpan).filter((s) => s.ran || s.end !== Infinity);
    const first = Math.min(...jobsOfRun(r).map((j) => j.queuedAt));
    const end = Math.max(...spans.map((s) => s.end), first);
    if (first <= at && at < end) n += 1;
  }
  return n;
}

/** Jobs running at second `at`, over every run. */
export const jobsRunningAt = (at: number): number =>
  JOB_RECS.filter((d) => {
    const s = jobSpan(d);
    return s.ran && s.start <= at && at < s.end;
  }).length;

// ------------------------------------------------------------------------------------------ where a job ran

/** The machines a run used, in the order of their first job: each with its job count and the runners it used. */
export function machinesOfRun(run: RunView): { machine: string; name: string; jobs: number; runners: string[] }[] {
  const out = new Map<string, { machine: string; name: string; jobs: number; runners: string[] }>();
  for (const j of run.jobs) {
    if (!j.def.runner) continue;
    const m = j.def.machine;
    const e = out.get(m) ?? { machine: m, name: machineLabel(m), jobs: 0, runners: [] };
    e.jobs += 1;
    const short = m === GITHUB_HOSTED ? j.def.runner : runnerShort(j.def.runner, m);
    if (!e.runners.includes(short)) e.runners.push(short);
    out.set(m, e);
  }
  return [...out.values()];
}

export const runnerKey = (j: { machine: string; runner: string }) => `${j.machine}/${j.runner}`;

/** The runner choices of the filters: every runner of the pool, `docker-3 on Linux server`. */
export const RUNNER_CHOICES: readonly { value: string; label: string }[] = [
  ...MACHINES.flatMap((m) =>
    m.runners.map((r) => ({
      value: `${m.id}/${runnerShort(r.name, m.id)}`,
      label: `${runnerShort(r.name, m.id)} on ${m.name}`,
    })),
  ),
  { value: `${GITHUB_HOSTED}/ubuntu-latest`, label: 'ubuntu-latest on GitHub-hosted' },
];

export const MACHINE_CHOICES: readonly { value: string; label: string }[] = [
  ...MACHINES.map((m) => ({ value: m.id, label: m.name })),
  { value: GITHUB_HOSTED, label: 'GitHub-hosted' },
];

/** The machine and runner filters of Runs and Jobs. Empty text means no filter. */
export const matchesWhere = (
  jobs: readonly { machine: string; runner: string }[],
  machine: string,
  runner: string,
): boolean => jobs.some((j) => (!machine || j.machine === machine) && (!runner || runnerKey(j) === runner));

/** The where of a run's jobs, for `matchesWhere`. */
export const whereOfRun = (run: RunView) =>
  run.jobs
    .filter((j) => j.def.runner)
    .map((j) => ({
      machine: j.def.machine,
      runner: j.def.machine === GITHUB_HOSTED ? j.def.runner : runnerShort(j.def.runner, j.def.machine),
    }));

/** Every job that ran or runs on a machine (and runner), newest first. */
export const jobsOnMachine = (items: readonly JobItem[], machine: string, runner?: string) =>
  items
    .filter((j) => j.job.machine === machine && (!runner || j.job.runner === runner))
    .sort((a, b) => b.at - a.at);

export const endAt = (j: JobItem): number => j.at;

// ------------------------------------------------------------------------------------------ what a job used

export interface JobMetrics {
  cpuAvg: number;
  memPeak: number;
  diskIoMb: number;
  cpuSeries: number[];
  memSeries: number[];
}

/** What one job's runner used (demo numbers, keyed by the job's page id, the same on every reload). Per job only:
 * a run's jobs run on different machines, so a run has no CPU or memory of its own. */
export function metricsOf(job: { id: string | number; name: string }): JobMetrics {
  const r = rand(seedOf(`metrics-${job.id}`));
  const heavy = /build|e2e|go test|unit/.test(job.name) ? 1 : 0.5;
  const cpuAvg = Math.round(18 + r() * 40 * heavy + heavy * 20);
  const memPeak = Math.round(14 + r() * 36 * heavy + heavy * 14);
  const cpuSeries = Array.from({ length: 12 }, () => Math.max(2, Math.round(cpuAvg * (0.55 + r() * 0.9))));
  const memSeries: number[] = [];
  let m = Math.round(memPeak * 0.4);
  for (let i = 0; i < 12; i += 1) {
    m = Math.min(memPeak, m + Math.round(r() * memPeak * 0.12));
    memSeries.push(m);
  }
  return { cpuAvg, memPeak, diskIoMb: Math.round(40 + r() * 900 * heavy), cpuSeries, memSeries };
}
