// LOOK198 (D303-D306): the data behind the rebuilt menus: repositories with their last 10 runs, the jobs of every run
// as one list with the machine and runner each took, metrics and a log tail per job, and the facts the machines and
// runners lists filter by. Everything is derived from the demo runs (runlists10.ts) and the demo pool (fleet.ts); it
// is deterministic and never calls a controller.
import {
  MACHINES,
  repoShort,
  runnerShort,
  type MachineDef,
  type RunnerDef,
} from './data';
import { rand, seedOf } from './pages5';
import {
  GITHUB_HOSTED,
  PAST,
  RUNNING,
  endTOf,
  jobStateAt,
  machineLabel,
  runEndSec,
  runStateAt,
  type JobResult,
  type JobStateAt,
  type RunResult,
  type TJob,
  type TRun,
} from './runlists10';

export const ALL_RUNS: readonly TRun[] = [...RUNNING, ...PAST];

export const runById = (id: string): TRun | undefined =>
  ALL_RUNS.find((r) => r.id === id);

// ---------------------------------------------------------------------------------------------------------------
// Repositories: last 10 runs

/** The result of the last 10 finished runs of a repository, newest first. The demo has fewer than 10 for some, so
 * the earlier ones are a fixed demo history. */
export function lastTen(repo: string): RunResult[] {
  const real = PAST.filter((r) => r.repo === repo).map((r) => r.result ?? 'passed');
  const r = rand(seedOf(`last10-${repo}`));
  const quiet = repoShort(repo) === 'lan-link';
  const out: RunResult[] = [...real];
  while (out.length < 10) {
    if (quiet && out.length >= 4) break;
    const x = r();
    out.push(x < 0.14 ? 'failed' : x < 0.19 ? 'cancelled' : 'passed');
  }
  return out.slice(0, 10);
}

/** A run is live while it has no result. */
export const liveRunsOf = (repo: string, t: number): TRun[] =>
  RUNNING.filter((r) => r.repo === repo && runStateAt(r, t) !== 'passed');

/** Queued jobs of a repository now: jobs that wait for a runner. */
export function queuedJobsOf(repo: string, t: number): number {
  return liveRunsOf(repo, t)
    .flatMap((r) => r.jobs.map((j) => jobStateAt(j, t - r.startT).state))
    .filter((s) => s === 'waiting').length;
}

export function runningJobsOf(repo: string, t: number): number {
  return liveRunsOf(repo, t)
    .flatMap((r) => r.jobs.map((j) => jobStateAt(j, t - r.startT).state))
    .filter((s) => s === 'running').length;
}

// ---------------------------------------------------------------------------------------------------------------
// Jobs as one list

export interface JobItem {
  job: TJob;
  run: TRun;
  /** How the job stands at the clock second; a finished run's jobs never change. */
  state: JobStateAt;
  waited: number;
  ran: number;
}

export function jobItems(t: number): JobItem[] {
  const out: JobItem[] = [];
  for (const run of ALL_RUNS) {
    const age = run.result === undefined ? t - run.startT : runEndSec(run);
    for (const job of run.jobs) {
      const a = jobStateAt(job, age);
      if (a.state === 'hidden') continue;
      out.push({ job, run, state: a.state, waited: a.waited, ran: a.ran });
    }
  }
  return out;
}

export const isLiveJob = (j: JobItem): boolean =>
  j.state === 'waiting' || j.state === 'running';

/** Finished jobs, newest run first. */
export const historyJobs = (items: readonly JobItem[]): JobItem[] =>
  PAST.flatMap((run) => items.filter((j) => j.run.id === run.id && !isLiveJob(j)));

export const runnerKey = (j: { machine: string; runner: string }) =>
  `${j.machine}/${j.runner}`;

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

/** The two filters of Runs and Jobs: a machine and a runner. Empty text means no filter. */
export const matchesWhere = (
  jobs: readonly { machine: string; runner: string }[],
  machine: string,
  runner: string,
): boolean =>
  jobs.some(
    (j) => (!machine || j.machine === machine) && (!runner || runnerKey(j) === runner),
  );

// ---------------------------------------------------------------------------------------------------------------
// Metrics of a job and of a run

export interface JobMetrics {
  cpuAvg: number;
  memPeak: number;
  diskIoMb: number;
  cpuSeries: number[];
  memSeries: number[];
}

/** Demo metrics: the same for a job on every reload. */
export function metricsOf(job: TJob): JobMetrics {
  const r = rand(seedOf(`metrics-${job.id}`));
  const heavy = /build|e2e|go test|unit/.test(job.name) ? 1 : 0.5;
  const cpuAvg = Math.round(18 + r() * 40 * heavy + heavy * 20);
  const memPeak = Math.round(14 + r() * 36 * heavy + heavy * 14);
  const cpuSeries = Array.from({ length: 12 }, () =>
    Math.max(2, Math.round(cpuAvg * (0.55 + r() * 0.9))),
  );
  const memSeries: number[] = [];
  let m = Math.round(memPeak * 0.4);
  for (let i = 0; i < 12; i += 1) {
    m = Math.min(memPeak, m + Math.round(r() * memPeak * 0.12));
    memSeries.push(m);
  }
  return {
    cpuAvg,
    memPeak,
    diskIoMb: Math.round(40 + r() * 900 * heavy),
    cpuSeries,
    memSeries,
  };
}

export interface RunMetrics {
  took: number;
  waited: number;
  cpuAvg: number;
  memPeak: number;
  jobs: number;
  failed: number;
}

export function runMetrics(run: TRun): RunMetrics {
  const ms = run.jobs.map(metricsOf);
  return {
    took: runEndSec(run),
    waited: run.jobs.reduce((n, j) => n + (j.startSec - j.queueSec), 0),
    cpuAvg: Math.round(ms.reduce((n, m) => n + m.cpuAvg, 0) / Math.max(1, ms.length)),
    memPeak: Math.max(...ms.map((m) => m.memPeak)),
    jobs: run.jobs.length,
    failed: run.jobs.filter((j) => j.result === 'failed').length,
  };
}

/** The steps of a job on its own time axis (seconds from the job's queue time), split by fixed demo shares. */
export function stepsOf(
  job: TJob,
  ranSec: number,
  state: JobStateAt,
): { name: string; from: number; to: number; failed: boolean }[] {
  const shares: readonly [string, number][] = [
    ['Set up job', 0.05],
    ['Check out', 0.08],
    ['Install', 0.22],
    [job.name, 0.55],
    ['Clean up', 0.1],
  ];
  const wait = job.startSec - job.queueSec;
  const total = job.result === undefined ? Math.max(ranSec, 1) : job.durSec;
  let at = wait;
  const out: { name: string; from: number; to: number; failed: boolean }[] = [];
  for (const [name, share] of shares) {
    const len = total * share;
    const from = at;
    const to = Math.min(at + len, wait + ranSec);
    at += len;
    if (to <= from && state !== 'passed' && state !== 'failed' && state !== 'cancelled')
      continue;
    out.push({
      name,
      from,
      to: Math.max(to, from),
      failed: state === 'failed' && name === job.name,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Log tail

const LOG: readonly string[] = [
  'Runner image: crsp pool, cleaned before this job',
  'Run actions/checkout',
  'Fetching the repository with a shallow clone',
  'Restored the cache in 4.1 s',
  'Run pnpm install --frozen-lockfile',
  'Packages are up to date, 812 added',
  'Run the job command',
  'compiling 214 files',
  'tests: 118 passed, 0 failed',
  'uploading the report',
];

/** The last lines of a job's log at the mock second; a live job adds a line every few seconds. */
export function logTail(job: TJob, state: JobStateAt, ran: number, lines = 6): string {
  if (state === 'waiting') return 'Waiting for a runner. No log yet.';
  const seen = Math.min(LOG.length, 2 + Math.floor(ran / 14));
  const base = LOG.slice(0, seen).slice(-lines);
  if (state === 'failed') base.push('Error: the command exited with code 1');
  if (state === 'cancelled') base.push('The run was cancelled.');
  return base
    .map(
      (l, i) =>
        `${String(Math.max(1, seen - base.length + i + 1)).padStart(3, ' ')}  ${l}`,
    )
    .join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// Machine and runner facts

export type MachineKind = 'docker' | 'tart' | 'host' | 'native' | 'mix';
export const KIND_WORD: Record<MachineKind, string> = {
  docker: 'Docker containers',
  tart: 'Tart VMs',
  host: 'Host runners',
  native: 'Native Windows',
  mix: 'Mixed',
};

export function kindOf(m: MachineDef): MachineKind {
  const kinds = new Set(m.runners.map((r) => r.backend));
  if (kinds.size > 1) return 'mix';
  const k = [...kinds][0];
  return k === 'container' ? 'docker' : k === 'tart-vm' ? 'tart' : (k ?? 'host');
}

export const backendKind = (r: RunnerDef): Exclude<MachineKind, 'mix'> =>
  r.backend === 'container' ? 'docker' : r.backend === 'tart-vm' ? 'tart' : r.backend;

export type MachineSize = 'small' | 'medium' | 'large';
export const SIZE_WORD: Record<MachineSize, string> = {
  small: 'Small (under 16 GB)',
  medium: 'Medium (16 to 63 GB)',
  large: 'Large (64 GB and more)',
};
export const sizeOf = (m: MachineDef): MachineSize =>
  m.memoryGb < 16 ? 'small' : m.memoryGb < 64 ? 'medium' : 'large';

export const OS_WORD = { windows: 'Windows', macos: 'macOS', linux: 'Linux' } as const;

/** The runner of a machine by its short name. */
export const runnerOf = (m: MachineDef, short: string): RunnerDef | undefined =>
  m.runners.find((r) => runnerShort(r.name, m.id) === short);

/** Every job that ran or runs on a machine (and runner), newest first. */
export const jobsOnMachine = (
  items: readonly JobItem[],
  machine: string,
  runner?: string,
) =>
  items
    .filter((j) => j.job.machine === machine && (!runner || j.job.runner === runner))
    .sort((a, b) => endAt(b) - endAt(a));

export const endAt = (j: JobItem): number => j.run.startT + j.job.startSec + j.ran;

export { endTOf, machineLabel };
export type { JobResult };
