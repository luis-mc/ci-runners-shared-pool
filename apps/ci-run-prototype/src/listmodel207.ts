// LOOK207: the lists (Runs, Jobs, History, runner and machine pages) draw the runs of runlists10.ts (`TRun`, `TJob`);
// the run and job pages draw data.ts (`RunDef`, `JobDef`). They used to be joined by a modulo, so a row opened a
// different job. Until LOOK208 merges the two models, this file turns a list run or job into the page model, so the
// page a row opens shows THAT job: same name, run, repository, machine, runner, state, wait and time, and steps, log,
// timeline and load made from it. Ids: a list run is page run 8 000 000 + its index in ALL_RUNS, a list job is page
// job 9 000 000 + its index in the flat job list; `?run=` and `?job=` with a list id work as well.
import {
  MACHINES,
  jobAt,
  runAt,
  runnerShort,
  type JobDef,
  type JobView,
  type RunDef,
  type RunView,
  type StepDef,
} from './data';
import { ALL_RUNS } from './ia11';
import { GITHUB_HOSTED, type TJob, type TRun } from './runlists10';

const RUN_BASE = 8_000_000;
const JOB_BASE = 9_000_000;

const FLAT: readonly { run: TRun; job: TJob }[] = ALL_RUNS.flatMap((run) =>
  run.jobs.map((job) => ({ run, job })),
);

/** The step names and shares the lists' job timeline uses (ia11 `stepsOf`), so both read the same steps. */
const SHARES: readonly (readonly [string | null, number])[] = [
  ['Set up job', 0.05],
  ['Check out', 0.08],
  ['Install', 0.22],
  [null, 0.55],
  ['Clean up', 0.1],
];
/** A live list job has no end yet: its main step runs on until the clock says otherwise. */
const OPEN_END = 100_000;

/** The full runner name of a list runner (`docker-3` on Linux server), else the short name as it is. */
function runnerFull(machine: string, short: string): string {
  if (machine === GITHUB_HOSTED) return short;
  const m = MACHINES.find((x) => x.id === machine);
  return m?.runners.find((r) => runnerShort(r.name, machine) === short)?.name ?? short;
}

function stepsFor(job: TJob): StepDef[] {
  const live = job.result === undefined;
  const cancelled = job.result === 'cancelled';
  const total = Math.max(1, job.durSec);
  let used = 0;
  return SHARES.map(([name, share], i): StepDef => {
    const main = name === null;
    const last = i === SHARES.length - 1;
    let secs = last ? Math.max(1, total - used) : Math.max(1, Math.round(total * share));
    used += secs;
    // A live job runs on in its main step; a cancelled one stops inside it (the cut is `cancelAt`).
    if (main && (live || cancelled)) secs += OPEN_END;
    const fail = main && (job.result === 'failed' || job.result === 'timed out');
    return {
      name: name ?? job.name,
      secs,
      ...(fail
        ? {
            fail: true,
            log:
              job.result === 'timed out'
                ? ['##[error]The job has timed out: it ran out its timeout-minutes.']
                : ['Error: the command exited with code 1'],
          }
        : {}),
    };
  });
}

function jobDefOf(run: TRun, job: TJob, idx: number, runId: number): JobDef {
  const queuedAt = run.startT + job.queueSec;
  const startAt = run.startT + job.startSec;
  const runner = runnerFull(job.machine, job.runner);
  const m = MACHINES.find((x) => x.id === job.machine);
  return {
    id: JOB_BASE + idx,
    name: job.name,
    runId,
    queuedAt,
    startAt,
    machine: job.machine,
    labels: m ? m.labels : ['ubuntu-latest'],
    runner,
    slot: Math.max(1, (m?.runners.findIndex((r) => r.name === runner) ?? 0) + 1),
    ...(job.result === 'cancelled' ? { cancelAt: startAt + job.durSec } : {}),
    ...(job.result === 'timed out' ? { timedOut: true } : {}),
    steps: stepsFor(job),
  };
}

/** A short commit id that stays the same for the same run (FNV-1a of its list id, 7 hex digits). */
function shaOf(id: string): string {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7);
}

function runDefOf(run: TRun): RunDef {
  const idx = ALL_RUNS.indexOf(run);
  const pr = /PR #(\d+)/.exec(run.ref);
  const title = run.title ?? `${run.workflow} #${run.number}`;
  const first = FLAT.findIndex((f) => f.run === run);
  return {
    id: RUN_BASE + idx,
    number: run.number,
    title,
    repo: run.repo,
    ...(pr ? { pr: { number: Number(pr[1]), title } } : {}),
    branch: pr ? `pr-${pr[1]}` : 'main',
    event: pr ? 'pull_request' : 'push',
    actor: 'luis-mc',
    attempt: 1,
    attempts: 1,
    workflow: run.workflow,
    workflowFile: `.github/workflows/${run.workflow.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.yml`,
    sha: shaOf(run.id),
    jobs: run.jobs.map((_, i) => JOB_BASE + first + i),
    artifacts: [],
  };
}

export interface ListRun {
  trun: TRun;
  def: RunDef;
  jobDefs: readonly JobDef[];
}

/** The page model of a list run, by its list id (`run-2731`) or its page id (8 000 000 + n). */
export function listRun(key: string | null | undefined): ListRun | undefined {
  if (!key) return undefined;
  const n = Number(key);
  const trun =
    ALL_RUNS.find((r) => r.id === key) ??
    (Number.isInteger(n) && n >= RUN_BASE && n < JOB_BASE ? ALL_RUNS[n - RUN_BASE] : undefined);
  if (!trun) return undefined;
  const def = runDefOf(trun);
  const first = FLAT.findIndex((f) => f.run === trun);
  return { trun, def, jobDefs: trun.jobs.map((j, i) => jobDefOf(trun, j, first + i, def.id)) };
}

export const listRunAt = (lr: ListRun, t: number): RunView => runAt(lr.def, t, lr.jobDefs);

/** The page model of a list job, by its list id (`r1-19`) or its page id (9 000 000 + n). */
export function listJob(key: string | null | undefined): { lr: ListRun; def: JobDef } | undefined {
  if (!key) return undefined;
  const n = Number(key);
  const idx =
    Number.isInteger(n) && n >= JOB_BASE
      ? n - JOB_BASE
      : FLAT.findIndex((f) => f.job.id === key);
  const f = FLAT[idx];
  if (!f) return undefined;
  const lr = listRun(f.run.id) as ListRun;
  const def = lr.jobDefs[f.run.jobs.indexOf(f.job)] as JobDef;
  return { lr, def };
}

export const listJobAt = (x: { lr: ListRun; def: JobDef }, t: number): JobView => jobAt(x.def, t, x.lr.def);

/** The page of a list run and of a list job: truthful links (the row opens the page of that very run or job). */
export const listRunPath = (r: TRun) => `/runs/${RUN_BASE + ALL_RUNS.indexOf(r)}?run=${r.id}`;
export const listJobPath = (j: TJob) => {
  const idx = FLAT.findIndex((f) => f.job === j || f.job.id === j.id);
  return `/jobs/${JOB_BASE + Math.max(0, idx)}?job=${j.id}`;
};
