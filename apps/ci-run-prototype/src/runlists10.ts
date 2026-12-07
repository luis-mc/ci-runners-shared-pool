// LOOK196: demo data of Pool > Runs: the runs on the pool that are running now and the latest 20 that finished.
// Every run is a list of jobs on a time axis counted from the run's start: a job is queued at `queueSec`, a runner
// takes it at `startSec` and it ends `durSec` later. A running run is a function of the simulated clock `t` (the
// prototype's mock clock), so its bars grow. Demo data only, the same on every reload. crsp manages self-hosted
// runners only, so every job names the pool machine and runner it ran on.
import { JOBS, MACHINES, RUNS, runnerShort } from './data';
import { rand, seedOf } from './pages5';

export type JobResult = 'passed' | 'failed' | 'cancelled';
export type RunResult = JobResult;

export interface TJob {
  id: string;
  name: string;
  /** The pool machine (`MACHINES` id) and the runner short name on it (`docker-3`). */
  machine: string;
  runner: string;
  queueSec: number;
  startSec: number;
  durSec: number;
  /** How a finished job ended; a live job has none and runs until the clock says otherwise. */
  result?: JobResult | undefined;
  /** The demo job page this bar opens. */
  link: number;
}

export interface TRun {
  id: string;
  number: number;
  workflow: string;
  repo: string;
  /** `ready PR #864`, `draft PR #865`, `push to main`. */
  ref: string;
  /** Second of the mock clock the run started (negative: before the recording). */
  startT: number;
  jobs: readonly TJob[];
  /** The demo run page the row opens. */
  link: number;
  /** Past runs: how the run ended; running runs have none. */
  result?: RunResult | undefined;
}

const REPO_OF = {
  moobable: 'luis-mc/moobable',
  pool: 'luis-mc/ci-runners-shared-pool',
  standards: 'luis-mc/dev-standards',
} as const;
export const RUN_REPOS: readonly string[] = Object.values(REPO_OF);

const realJobs = JOBS.filter((j) => !j.skipped);
const jobLink = (n: number) =>
  (realJobs[n % realJobs.length] as (typeof JOBS)[number]).id;
const runLink = (n: number) => (RUNS[n % RUNS.length] as (typeof RUNS)[number]).id;

/** The machine id of a job GitHub ran on its own hosted runner: it never used the pool. */
export const GITHUB_HOSTED = 'github';

/** A runner on a machine, by an index: `docker-3` on GameRoomPC. */
function runnerOn(machineId: string, i: number): string {
  if (machineId === GITHUB_HOSTED) return 'ubuntu-latest';
  const m = MACHINES.find((x) => x.id === machineId);
  const r = m?.runners[i % (m.runners.length || 1)];
  return r ? runnerShort(r.name, machineId) : 'pool-1';
}

interface Stage {
  /** Job names of the stage, with the machine each takes. */
  jobs: readonly { name: string; machine: string; base: number }[];
}

const MOOBABLE: readonly Stage[] = [
  { jobs: [{ name: 'prepare', machine: 'linuxsrv', base: 40 }] },
  {
    jobs: [
      { name: 'lint-typecheck-test', machine: 'gameroompc', base: 210 },
      { name: 'go test (linux)', machine: 'linuxsrv', base: 150 },
      { name: 'build (windows)', machine: 'winbuild', base: 260 },
      { name: 'build (macos, arm64)', machine: 'macmini', base: 340 },
      { name: 'build (linux, amd64)', machine: 'linuxsrv', base: 190 },
      { name: 'build (linux, arm64)', machine: 'rpi5', base: 420 },
    ],
  },
  {
    jobs: [
      { name: 'web e2e (shard 1 of 4)', machine: 'gameroompc', base: 300 },
      { name: 'web e2e (shard 2 of 4)', machine: 'gameroompc', base: 310 },
      { name: 'web e2e (shard 3 of 4)', machine: 'gameroompc', base: 295 },
      { name: 'web e2e (shard 4 of 4)', machine: 'gameroompc', base: 320 },
      { name: 'app smoke (macos)', machine: 'macmini', base: 180 },
    ],
  },
  { jobs: [{ name: 'release notes', machine: GITHUB_HOSTED, base: 35 }] },
];

const MOOBABLE_BIG: readonly Stage[] = [
  MOOBABLE[0] as Stage,
  {
    jobs: [
      ...Array.from({ length: 8 }, (_, i) => ({
        name: `unit tests (shard ${i + 1} of 8)`,
        machine: i % 3 === 2 ? 'linuxsrv' : 'gameroompc',
        base: 120 + i * 9,
      })),
      { name: 'go test (linux)', machine: 'linuxsrv', base: 150 },
      { name: 'go test (windows)', machine: 'winbuild', base: 220 },
      { name: 'build (windows)', machine: 'winbuild', base: 260 },
      { name: 'build (macos, arm64)', machine: 'macmini', base: 340 },
      { name: 'build (linux, arm64)', machine: 'rpi5', base: 420 },
    ],
  },
  {
    jobs: [
      ...Array.from({ length: 12 }, (_, i) => ({
        name: `web e2e (shard ${i + 1} of 12)`,
        machine: i % 4 === 3 ? 'linuxsrv' : 'gameroompc',
        base: 260 + i * 8,
      })),
      { name: 'app smoke (macos)', machine: 'macmini', base: 180 },
    ],
  },
  { jobs: [{ name: 'release notes', machine: GITHUB_HOSTED, base: 35 }] },
];

const POOL: readonly Stage[] = [
  {
    jobs: [
      { name: 'lint', machine: 'gameroompc', base: 70 },
      { name: 'secret scan', machine: 'linuxsrv', base: 45 },
    ],
  },
  {
    jobs: [
      { name: 'go test (controller)', machine: 'linuxsrv', base: 240 },
      { name: 'go test (agent, windows)', machine: 'winbuild', base: 200 },
      { name: 'web typecheck', machine: 'gameroompc', base: 95 },
      { name: 'web unit tests', machine: 'gameroompc', base: 130 },
    ],
  },
  {
    jobs: [
      { name: 'e2e (console)', machine: 'gameroompc', base: 380 },
      { name: 'e2e (installer)', machine: 'winbuild', base: 420 },
    ],
  },
];

const STANDARDS: readonly Stage[] = [
  { jobs: [{ name: 'docs-check', machine: 'linuxsrv', base: 40 }] },
  {
    jobs: [
      { name: 'link check', machine: 'rpi5', base: 75 },
      { name: 'plugin tests', machine: 'gameroompc', base: 110 },
      { name: 'schema check', machine: 'linuxsrv', base: 50 },
      { name: 'markdown lint', machine: GITHUB_HOSTED, base: 35 },
    ],
  },
];

const waitOf = (r: () => number, machine: string): number =>
  Math.round(
    r() *
      r() *
      (machine === 'macmini'
        ? 200
        : machine === 'rpi5'
          ? 90
          : machine === GITHUB_HOSTED
            ? 12
            : 45),
  );

/** Lays the stages out on the axis: a stage is queued when the one before it ended, then each job waits for a runner. */
function layout(
  id: string,
  stages: readonly Stage[],
  r: () => number,
  fail?: { name: string; at: number },
): TJob[] {
  const out: TJob[] = [];
  let queue = 0;
  let n = 0;
  for (const stage of stages) {
    let stageEnd = queue;
    for (const j of stage.jobs) {
      const queueSec = queue + Math.round(r() * 6);
      const startSec = queueSec + waitOf(r, j.machine);
      const durSec = Math.round(j.base * (0.85 + r() * 0.3));
      const failed = fail?.name === j.name;
      out.push({
        id: `${id}-${n}`,
        name: j.name,
        machine: j.machine,
        runner: runnerOn(j.machine, n + Math.floor(r() * 5)),
        queueSec,
        startSec,
        durSec: failed ? Math.round(durSec * fail.at) : durSec,
        result: failed ? 'failed' : 'passed',
        link: jobLink(Number(id.replace(/\D/g, '')) + n),
      });
      n += 1;
      stageEnd = Math.max(stageEnd, startSec + (out[out.length - 1] as TJob).durSec);
    }
    queue = stageEnd;
  }
  return out;
}

/** A run that was cancelled at `cutSec`: jobs that had not started are dropped, those running end cancelled. */
function cancelAt(jobs: readonly TJob[], cutSec: number): TJob[] {
  return jobs
    .filter((j) => j.queueSec < cutSec)
    .map((j) =>
      j.startSec >= cutSec
        ? { ...j, startSec: cutSec, durSec: 0, result: 'cancelled' as const }
        : j.startSec + j.durSec > cutSec
          ? { ...j, durSec: cutSec - j.startSec, result: 'cancelled' as const }
          : j,
    );
}

export const runEndSec = (run: { jobs: readonly TJob[] }): number =>
  Math.max(...run.jobs.map((j) => j.startSec + j.durSec));

// ---- Running now: three runs; their last jobs are live (no end), so each stays running for the whole recording.

function live(id: string, r: () => number, stages: readonly Stage[], failName?: string) {
  const jobs = layout(id, stages, r, failName ? { name: failName, at: 0.55 } : undefined);
  return jobs;
}

function runningRuns(): TRun[] {
  const r = rand(seedOf('runs10-live'));
  // Run 1: the moobable pull request. The build stage runs, two macOS jobs queue for the one Mac mini.
  const a = live('r1', r, MOOBABLE_BIG.slice(0, 3));
  const a2 = a.map((j, i) =>
    i >= a.length - 6 ? { ...j, result: undefined, durSec: 2400 } : j,
  );
  // Run 2: the pool pull request, one job already failed (red), the others still run.
  const b = live('r2', r, POOL.slice(0, 3), 'go test (agent, windows)');
  const b2 = b.map((j) =>
    j.name.startsWith('e2e') ? { ...j, result: undefined, durSec: 2400 } : j,
  );
  // Run 3: dev-standards on main: a short run whose last job waits for the Raspberry Pi.
  const c = live('r3', r, STANDARDS);
  const c2 = c.map((j) =>
    j.name === 'link check'
      ? { ...j, startSec: j.queueSec + 600, result: undefined, durSec: 900 }
      : j.name === 'plugin tests'
        ? { ...j, result: undefined, durSec: 2400 }
        : j,
  );
  return [
    {
      id: 'run-2731',
      number: 2731,
      workflow: 'CI',
      repo: REPO_OF.moobable,
      ref: 'ready PR #866',
      startT: -610,
      jobs: shift(a2, 0),
      link: runLink(0),
    },
    {
      id: 'run-1894',
      number: 1894,
      workflow: 'CI',
      repo: REPO_OF.pool,
      ref: 'ready PR #864',
      startT: -430,
      jobs: shift(b2, 0),
      link: runLink(1),
    },
    {
      id: 'run-512',
      number: 512,
      workflow: 'Docs check',
      repo: REPO_OF.standards,
      ref: 'push to main',
      startT: -150,
      jobs: shift(c2, 0),
      link: runLink(2),
    },
  ];
}
const shift = (jobs: readonly TJob[], by: number): TJob[] =>
  jobs.map((j) => ({ ...j, queueSec: j.queueSec + by, startSec: j.startSec + by }));

export const RUNNING: readonly TRun[] = runningRuns();

// ---- How a job stands at the mock second t.

export type JobStateAt = 'hidden' | 'waiting' | 'running' | JobResult;

export interface JobAt {
  job: TJob;
  state: JobStateAt;
  /** Seconds the job has waited so far, or waited in all. */
  waited: number;
  /** Seconds it has run so far, or ran in all. */
  ran: number;
  /** Where its bar ends on the axis (seconds from the run's start). */
  endSec: number;
}

export function jobStateAt(job: TJob, ageSec: number): JobAt {
  if (ageSec < job.queueSec)
    return { job, state: 'hidden', waited: 0, ran: 0, endSec: 0 };
  if (ageSec < job.startSec)
    return {
      job,
      state: 'waiting',
      waited: ageSec - job.queueSec,
      ran: 0,
      endSec: ageSec,
    };
  const end = job.startSec + job.durSec;
  if (ageSec < end || job.result === undefined)
    return {
      job,
      state: 'running',
      waited: job.startSec - job.queueSec,
      ran: ageSec - job.startSec,
      endSec: ageSec,
    };
  return {
    job,
    state: job.result,
    waited: job.startSec - job.queueSec,
    ran: job.durSec,
    endSec: end,
  };
}

export type RunStateAt = 'waiting' | 'running' | 'failing' | RunResult;

export function runStateAt(run: TRun, t: number): RunStateAt {
  if (run.result) return run.result;
  const age = t - run.startT;
  const states = run.jobs.map((j) => jobStateAt(j, age).state);
  if (states.some((s) => s === 'running')) {
    return states.some((s) => s === 'failed') ? 'failing' : 'running';
  }
  return 'waiting';
}

// ---- Past runs: the latest 20 that finished, newest first.

const WORKFLOWS: readonly {
  repo: string;
  workflow: string;
  stages: readonly Stage[];
  refs: readonly string[];
  first: number;
}[] = [
  {
    repo: REPO_OF.moobable,
    workflow: 'CI',
    stages: MOOBABLE_BIG,
    refs: ['ready PR #866', 'ready PR #861', 'push to main', 'draft PR #859'],
    first: 2690,
  },
  {
    repo: REPO_OF.moobable,
    workflow: 'Release',
    stages: MOOBABLE,
    refs: ['tag v1.12.0', 'tag v1.11.3'],
    first: 188,
  },
  {
    repo: REPO_OF.pool,
    workflow: 'CI',
    stages: POOL,
    refs: ['ready PR #864', 'ready PR #862', 'push to main', 'draft PR #857'],
    first: 1871,
  },
  {
    repo: REPO_OF.standards,
    workflow: 'Docs check',
    stages: STANDARDS,
    refs: ['push to main', 'ready PR #131', 'ready PR #129'],
    first: 470,
  },
];

function pastRuns(): TRun[] {
  const r = rand(seedOf('runs10-past'));
  const counts = new Map<string, number>();
  const runs: TRun[] = [];
  // Newest first: each run ended a little before the one after it (a gap of 4 to 70 minutes).
  let endT = -140;
  for (let i = 0; i < 20; i += 1) {
    const w = WORKFLOWS[Math.floor(r() * WORKFLOWS.length)] as (typeof WORKFLOWS)[number];
    const key = `${w.repo}/${w.workflow}`;
    const seen = counts.get(key) ?? 0;
    counts.set(key, seen + 1);
    const number = w.first + 20 - seen;
    const x = r();
    const failName = x < 0.22 ? (w.stages[1]?.jobs[0]?.name ?? '') : '';
    let jobs = layout(
      `p${i}`,
      w.stages,
      r,
      failName ? { name: failName, at: 0.6 } : undefined,
    );
    let result: RunResult = failName ? 'failed' : 'passed';
    if (!failName && x > 0.88) {
      const cut = Math.round(runEndSec({ jobs }) * (0.45 + r() * 0.2));
      jobs = cancelAt(jobs, cut);
      result = 'cancelled';
    }
    if (failName) {
      // Jobs of later stages never start after a failure (needs): drop what was queued after the failed job ended.
      const failed = jobs.find((j) => j.name === failName) as TJob;
      const stop = failed.startSec + failed.durSec;
      jobs = jobs.filter((j) => j.queueSec < stop);
    }
    const run: TRun = {
      id: `run-${w.repo}-${number}`,
      number,
      workflow: w.workflow,
      repo: w.repo,
      ref: w.refs[Math.floor(r() * w.refs.length)] as string,
      startT: 0,
      jobs,
      link: runLink(i + 3),
      result,
    };
    run.startT = endT - runEndSec(run);
    runs.push(run);
    endT = run.startT - (240 + Math.round(r() * 4000));
  }
  return runs;
}

export const PAST: readonly TRun[] = pastRuns();

/** The runs that ended, newest first, as the Past runs list shows them. */
export const endTOf = (run: TRun): number => run.startT + runEndSec(run);

/** The pool machines a run used, once each, in the order of its first job. */
export function machinesOf(run: TRun): string[] {
  return [...new Set(run.jobs.map((j) => j.machine))].map(machineLabel);
}

/** Where a job ran: the pool machine's name, or `GitHub-hosted`. */
export const machineLabel = (id: string): string =>
  id === GITHUB_HOSTED
    ? 'GitHub-hosted'
    : (MACHINES.find((m) => m.id === id)?.name ?? id);
