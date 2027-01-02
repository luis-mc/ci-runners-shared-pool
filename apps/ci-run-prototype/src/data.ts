// Demo data for the LOOK119/121 prototype. The first scenario is modelled on the recording of 04 Dec 2026:
// luis-mc/moobable run #777 "RELEASE-42 …", PR #374, attempt 4 (jobs lint-typecheck-test and web E2E, 24 steps, fails
// in "E2E (gating specs)"). LOOK121 adds four more machines and eleven more runs along the same clock.
// Everything is computed from one simulated clock `t` (seconds since the recording started, 07:53:32), so a screen
// can be drawn at any moment and the live updates are the same on every reload. Log lines are illustrative.
//
// EXPORTS FOR OTHER PAGES (read-only data, never mutate)
//   Machines   MACHINES: MachineDef[]  MACHINE (= GameRoomPC)  machineById(id)  machineStateAt(m, t) -> online|draining|offline
//              machineLoadAt(m, t) -> {memory, cpu, busy}  loadAt(t) (GameRoomPC)  machinesOnline(t)
//              MachineDef has id, name, os, osLabel, arch, hardware, cores, memoryGb, slots, budgets, backendText,
//              labels, runners: RunnerDef[] (name, slot, backend, labels, note), windows (offline/draining spans)
//   Runs       RUNS: RunDef[] (15 runs)  RUNS_BY_ID  runAt(def, t) -> RunView {state, jobs, startAt, endedAt, elapsed}
//   Jobs       JOBS: JobDef[] (all jobs)  jobAt(def, t) -> JobView {state, waited, waitText, steps, current, failedStep}
//   Repos      REPOS: string[] (owner/name, unique, in the order of first run)  repoShort(repo)
//   Helpers    clock(t) -> 'HH:MM:SS'  dur(secs)  runnerShort(name, machineId)  runnerByName(name)
// Job states: waiting | running | passed | failed | skipped | cancelled | upcoming (queued later, e.g. needs a job).
// Run states: upcoming | waiting | running | passed | failed | cancelled.
// The timeline runs from t = -25 to t = END (960). `pool.ts` draws the same data as `SimPool`; `sim.tsx` has the
// named moments (`PRESETS`).

import { formatDuration } from '@crsp/ui';
import type { MachineDef } from './fleet';
import { MACHINES, machineStateAt, runnerByName } from './fleet';
import { NEW_RUNS, schedule } from './scenario';

export * from './fleet';
export const END = 960;

export type JobState =
  | 'upcoming'
  | 'waiting'
  | 'running'
  | 'passed'
  | 'failed'
  /** LOOK207: GitHub's `timed_out` conclusion: the job ran out its `timeout-minutes`. */
  | 'timed out'
  | 'skipped'
  | 'cancelled';
export type StepState =
  'pending' | 'running' | 'passed' | 'failed' | 'skipped' | 'cancelled';

export interface StepDef {
  name: string;
  secs: number;
  fail?: boolean;
  skip?: boolean;
  log?: readonly string[];
}

export interface JobDef {
  id: number;
  name: string;
  runId: number;
  queuedAt: number;
  startAt: number;
  /** The machine whose runner takes it, and the labels it asks for (after `self-hosted`). */
  machine: string;
  labels: readonly string[];
  /** '' when it never ran (skipped, or cancelled before a runner took it). */
  runner: string;
  slot: number;
  waitWhy?: string;
  /** The crsp wait reason: free_slot, over_memory, machine_drained, no_runner_with_labels. */
  waitReason?: string;
  /** Second the job was cancelled; the run was cancelled at that moment. */
  cancelAt?: number;
  /** Text added to the failure note: what the failure probably is. */
  failHint?: string;
  /** Matrix value, e.g. 'macos, arm64'. */
  matrix?: string;
  /** What it waits for before it is queued, e.g. 'prepare'. */
  needsText?: string;
  /** Skipped (never starts) once the job with this id has failed. */
  skipWhenFailed?: number;
  steps: readonly StepDef[];
  /** A job that never ran (skipped by an `if:`). */
  skipped?: boolean;
  /** LOOK207: its failing step ran out the time limit; GitHub concludes it `timed_out`, not `failure`. */
  timedOut?: boolean;
  /** LOOK212: the LOOK196 list id of a feed job (`r1-19`), so an old `?job=` address still finds it. */
  legacyId?: string;
}

export interface RunDef {
  id: number;
  number: number;
  title: string;
  repo: string;
  pr?: { number: number; title: string };
  branch: string;
  event: string;
  actor: string;
  attempt: number;
  attempts: number;
  workflow: string;
  workflowFile: string;
  sha: string;
  jobs: readonly number[];
  artifacts: readonly { name: string; size: string }[];
  /** One line on how the run ended, when GitHub says (e.g. cancelled by a newer push). */
  note?: string;
  /** The earlier attempt of this run (a re-run has its own run record here). */
  previousRunId?: number;
  /** LOOK212: how the run was started, as the lists say it: `ready PR #866`, `push to main`, `tag v1.12.0`. */
  ref?: string;
  /** LOOK212: the LOOK196 list id of a feed run (`run-2731`), so an old `?run=` address still finds it. */
  legacyId?: string;
}

const checkout = (s: number): StepDef => ({
  name: 'Run actions/checkout@v5',
  secs: s,
  log: [
    'Fetching the repository',
    'From https://github.com/luis-mc/moobable',
    ' * [new ref] f4bb956 -> pull/374/merge',
    'HEAD is now at f4bb956',
  ],
});
const setup: StepDef[] = [
  {
    name: 'Set up job',
    secs: 2,
    log: ['Current runner version: 2.330.0', 'Runner name: gameroompc-pool'],
  },
  {
    name: 'Set up runner',
    secs: 2,
    log: [
      'crsp clean (job-started): removed 3 entries, dependencies kept',
      'crsp: slot free, load 63% of 85% memory, go',
    ],
  },
];

const LINT_STEPS: StepDef[] = [
  ...setup,
  checkout(33),
  { name: 'Set up pnpm', secs: 4 },
  { name: 'Set up Node 24', secs: 6 },
  {
    name: 'Install dependencies',
    secs: 28,
    log: ['Lockfile is up to date', 'Packages: +1184', 'Done in 26.8s'],
  },
  { name: 'Lint', secs: 12, log: ['> eslint .', '0 problems'] },
  { name: 'Typecheck', secs: 14, log: ['> tsc -b', 'done'] },
  {
    name: 'Unit tests',
    secs: 16,
    log: ['Test Files  64 passed (64)', 'Tests  812 passed (812)'],
  },
  {
    name: 'Dependency scan (report only)',
    secs: 3,
    log: [
      '1 advisory (low): esbuild',
      'Error: Process completed with exit code 1.',
      'continue-on-error: the job goes on',
    ],
  },
  { name: 'Post Set up Node 24', secs: 1 },
  { name: 'Post Run actions/checkout@v5', secs: 1 },
  { name: 'Complete job', secs: 3, log: ['Cleaning up orphan processes'] },
];

const E2E_FAIL_LOG = [
  '> moobable-web@0.42.0 e2e:gating',
  '> playwright test --project=gating',
  'Running 232 tests using 4 workers',
  '  ✘   1 [gating] › auth.spec.ts:12:3 › signs in with a passkey (1ms)',
  '  ✘   2 [gating] › board.spec.ts:8:3 › shows the board (1ms)',
  '  ✘   3 [gating] › board.spec.ts:31:3 › moves a card (1ms)',
  '  …',
  "Error: browserType.launch: Executable doesn't exist at /state/ms-playwright/chromium_headless_shell-1255/chrome-linux/headless_shell",
  '  232 failed',
  'Error: Process completed with exit code 1.',
];

const E2E_STEPS: StepDef[] = [
  ...setup,
  checkout(28),
  { name: 'Set up pnpm', secs: 3 },
  { name: 'Set up Node 24', secs: 5 },
  { name: 'Get pnpm store path', secs: 1 },
  {
    name: 'Restore pnpm cache',
    secs: 4,
    log: ['Cache restored from key: pnpm-linux-9f2c'],
  },
  { name: 'Install dependencies', secs: 18 },
  {
    name: 'Restore Playwright browsers',
    secs: 3,
    log: ['Cache not found for key: pw-1255-linux'],
  },
  {
    name: 'Install Playwright browsers',
    secs: 1,
    log: ['Skipped: PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1'],
  },
  {
    name: 'Build web',
    secs: 14,
    log: [
      'vite v8.3.8 building for production',
      '✓ 412 modules transformed',
      'built in 12.9s',
    ],
  },
  { name: 'Start preview server', secs: 2 },
  { name: 'Wait for preview server', secs: 2, log: ['http://127.0.0.1:4173 is up'] },
  { name: 'E2E (gating specs)', secs: 9, fail: true, log: E2E_FAIL_LOG },
  { name: 'E2E (quarantined, report only)', secs: 0, skip: true },
  {
    name: 'Upload playwright-report',
    secs: 4,
    log: ['Artifact playwright-report uploaded, 4.03 MB'],
  },
  { name: 'Upload test results', secs: 2 },
  { name: 'Write job summary', secs: 1 },
  { name: 'Post Restore Playwright browsers', secs: 1 },
  { name: 'Post Restore pnpm cache', secs: 1 },
  { name: 'Post Set up Node 24', secs: 1 },
  { name: 'Post Set up pnpm', secs: 1 },
  { name: 'Post Run actions/checkout@v5', secs: 1 },
  { name: 'Complete job', secs: 1 },
];

const GO_STEPS: StepDef[] = [
  ...setup,
  checkout(12),
  { name: 'Set up Go 1.27', secs: 8 },
  { name: 'go vet', secs: 40 },
  {
    name: 'go test ./... (short)',
    secs: 210,
    log: [
      'ok  internal/assign  3.1s',
      'ok  internal/events  0.8s',
      'ok  internal/scheduler  12.4s',
    ],
  },
  { name: 'Complete job', secs: 2 },
];

const SHARD_STEPS: StepDef[] = [
  ...setup,
  checkout(10),
  { name: 'Set up pnpm', secs: 3 },
  { name: 'Install dependencies', secs: 20 },
  {
    name: 'Playwright (shard 2 of 4)',
    secs: 150,
    log: ['Running 61 tests using 2 workers', '  ✓  31 passed'],
  },
  { name: 'Complete job', secs: 2 },
];

const FIRST_RUNS: readonly RunDef[] = [
  {
    id: 46929866464,
    number: 777,
    title: 'RELEASE-42: Navy theme, public site, agent config, plugin update',
    repo: 'luis-mc/moobable',
    pr: {
      number: 374,
      title: 'RELEASE-42: Navy theme, public site, agent config, plugin update',
    },
    branch: 'PS6-integration',
    event: 'pull_request',
    actor: 'luis-mc',
    attempt: 4,
    attempts: 4,
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: 'f4bb956',
    jobs: [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008],
    artifacts: [{ name: 'playwright-report', size: '4.03 MB' }],
  },
  {
    id: 46929870120,
    number: 1204,
    title: 'CRSP612: tray shows the run title',
    repo: 'luis-mc/ci-runners-shared-pool',
    pr: { number: 741, title: 'CRSP612: tray shows the run title' },
    branch: 'CRSP612-tray-run-title',
    event: 'pull_request',
    actor: 'luis-mc',
    attempt: 1,
    attempts: 1,
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '8e1d03a',
    jobs: [2001, 2002, 2003],
    artifacts: [],
  },
  {
    id: 46929811002,
    number: 318,
    title: 'Bump luismc-docs to 2.32.1',
    repo: 'luis-mc/dev-standards',
    branch: 'main',
    event: 'push',
    actor: 'luis-mc',
    attempt: 1,
    attempts: 1,
    workflow: 'Checks',
    workflowFile: '.github/workflows/checks.yml',
    sha: '2c9b7f0',
    jobs: [3001],
    artifacts: [],
  },
];

const FIRST_JOBS: readonly JobDef[] = [
  {
    id: 1000,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: 'decide: skip a tree already tested',
    runId: 46929866464,
    queuedAt: -22,
    startAt: -22,
    runner: '',
    slot: 0,
    steps: [],
    skipped: true,
  },
  {
    id: 1001,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: 'lint-typecheck-test',
    runId: 46929866464,
    queuedAt: -20,
    startAt: -17,
    runner: 'gameroompc-pool-2-r1298239042',
    slot: 2,
    steps: LINT_STEPS,
  },
  {
    id: 1002,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: 'web E2E',
    runId: 46929866464,
    queuedAt: -21,
    startAt: -19,
    runner: 'gameroompc-pool-4-r1298239077',
    slot: 4,
    failHint:
      'Every test failed in about 1 ms on pool-4: probably the runner, not the code. Likely.',
    steps: E2E_STEPS,
  },
  // LOOK276: the rest of the CI graph of run #777: three unit-test systems after the lint job, two more e2e shards,
  // and the package job that never ran because the gating e2e failed.
  ...(['linux', 'windows', 'macos'] as const).map((os, i): JobDef => ({
    id: 1003 + i,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: `unit tests (${os})`,
    runId: 46929866464,
    queuedAt: -16,
    startAt: -14 + i,
    runner: [
      'gameroompc-pool-1-r1298238811',
      'gameroompc-pool-3-r1298230001',
      'gameroompc-pool-2-r1298239042',
    ][i] as string,
    slot: [1, 3, 2][i] as number,
    matrix: os,
    steps: [
      ...setup,
      checkout(6),
      { name: 'Unit tests', secs: 40 + i * 9 },
      { name: 'Complete job', secs: 2 },
    ],
  })),
  ...[2, 3].map((n, i): JobDef => ({
    id: 1006 + i,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: `web E2E (shard ${n} of 3)`,
    runId: 46929866464,
    queuedAt: -21,
    startAt: -18,
    runner: ['gameroompc-pool-1-r1298238811', 'gameroompc-pool-3-r1298230001'][
      i
    ] as string,
    slot: [1, 3][i] as number,
    matrix: `shard ${n}`,
    steps: E2E_STEPS.map((st) => ({ ...st, fail: false })),
  })),
  {
    id: 1008,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: 'package',
    runId: 46929866464,
    queuedAt: -21,
    startAt: -21,
    runner: '',
    slot: 0,
    steps: [],
    skipped: true,
    needsText: 'web E2E',
  },
  {
    id: 2001,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: 'go test (linux)',
    runId: 46929870120,
    queuedAt: -45,
    startAt: -40,
    runner: 'gameroompc-pool-1-r1298238811',
    slot: 1,
    steps: GO_STEPS,
  },
  {
    id: 2002,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: 'web e2e (shard 2 of 4)',
    runId: 46929870120,
    queuedAt: -6,
    startAt: 34,
    runner: 'gameroompc-pool-5-r1298239310',
    slot: 5,
    waitReason: 'over_memory',
    waitWhy:
      'Waits for memory on GameRoomPC: 63% used of the 85% budget, this job needs about 8 GB more',
    steps: SHARD_STEPS,
  },
  {
    // LOOK268: queued only when "go test (linux)" and the shard have passed, so until then it is "not queued yet".
    id: 2003,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: 'package (linux)',
    runId: 46929870120,
    queuedAt: 150,
    startAt: 156,
    runner: 'gameroompc-pool-1-r1298238811',
    slot: 1,
    needsText: 'go test (linux) and web e2e (shard 2 of 4)',
    steps: [
      ...setup,
      checkout(12),
      { name: 'Download artifacts', secs: 14, log: ['2 artifacts, 41 MB'] },
      { name: 'Build packages', secs: 60, log: ['3 packages built'] },
      { name: 'Upload artifact', secs: 6 },
      { name: 'Complete job', secs: 2 },
    ],
  },
  {
    id: 3001,
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    name: 'check',
    runId: 46929811002,
    queuedAt: -330,
    startAt: -326,
    runner: 'gameroompc-pool-3-r1298230001',
    slot: 3,
    steps: [
      ...setup,
      checkout(6),
      { name: 'Run docs_check.py', secs: 40 },
      { name: 'Complete job', secs: 2 },
    ],
  },
];

const FIRST_RUN_IDS = new Map(FIRST_RUNS.map((r) => [r.id, r.repo]));
const NEW_REPOS = new Map(NEW_RUNS.map((r) => [r.id, r.repo]));
const ALL_REPOS = new Map([...FIRST_RUN_IDS, ...NEW_REPOS]);

export const JOBS: readonly JobDef[] = [
  ...FIRST_JOBS,
  ...schedule(FIRST_JOBS, ALL_REPOS),
];
const JOB_BY_ID = new Map(JOBS.map((j) => [j.id, j]));

const firstQueue = (r: RunDef) =>
  Math.min(...r.jobs.map((id) => (JOB_BY_ID.get(id) as JobDef).queuedAt));
export const RUNS: readonly RunDef[] = [
  ...FIRST_RUNS,
  ...[...NEW_RUNS].sort((a, b) => firstQueue(a) - firstQueue(b)),
];
export const RUNS_BY_ID = new Map(RUNS.map((r) => [r.id, r]));

/** The repositories of the runs (`owner/name`), unique, in the order of the first run. */
export const REPOS: readonly string[] = [...new Set(RUNS.map((r) => r.repo))];
export const repoShort = (repo: string) => repo.replace(/^[^/]+\//, '');

export interface StepView {
  n: number;
  name: string;
  state: StepState;
  secs: number;
  log: readonly string[];
}

export interface JobView {
  def: JobDef;
  run: RunDef;
  state: JobState;
  /** Seconds waited before the runner took the job (so far, while it waits). */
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
}

const total = (d: JobDef) => d.steps.reduce((s, x) => s + x.secs, 0);

const pendingSteps = (d: JobDef): StepView[] =>
  d.steps.map((s, i) => ({
    n: i + 1,
    name: s.name,
    state: 'pending' as const,
    secs: 0,
    log: [],
  }));

function waitTextOf(def: JobDef, t: number): string {
  const why = def.waitWhy ?? 'Waits for a runner';
  if (def.waitReason !== 'free_slot') return why;
  const line = JOBS.filter(
    (j) =>
      j.machine === def.machine &&
      j.waitReason === 'free_slot' &&
      j.queuedAt <= t &&
      t < j.startAt &&
      !(j.cancelAt !== undefined && j.cancelAt <= t),
  ).sort((a, b) => a.queuedAt - b.queuedAt || a.id - b.id);
  const pos = line.findIndex((j) => j.id === def.id) + 1;
  return line.length > 1 && pos > 0
    ? `${why} Place ${pos} of ${line.length} in line.`
    : why;
}

/** The job at second t. LOOK207: `runDef` gives the run of a job that is not in RUNS (a list job made truthful). */
export function jobAt(def: JobDef, t: number, runDef?: RunDef): JobView {
  const run = runDef ?? (RUNS_BY_ID.get(def.runId) as RunDef);
  const view = (state: JobState, extra: Partial<JobView> = {}): JobView => ({
    def,
    run,
    state,
    waited: 0,
    elapsed: 0,
    steps: state === 'skipped' ? [] : pendingSteps(def),
    seen: 'github',
    ...extra,
  });
  if (def.skipped) return view('skipped');
  if (def.skipWhenFailed !== undefined) {
    const dep = jobAt(JOB_BY_ID.get(def.skipWhenFailed) as JobDef, t);
    if (isFailedState(dep.state) || dep.state === 'skipped') return view('skipped');
  }
  const cancelAt = def.cancelAt;
  if (cancelAt !== undefined && t >= cancelAt && cancelAt <= def.startAt)
    return view('cancelled', {
      waited: Math.max(0, cancelAt - def.queuedAt),
      endedAt: cancelAt,
      seen: t - cancelAt < 4 ? 'runner' : 'github',
    });
  if (t < def.queuedAt) return view('upcoming');
  if (t < def.startAt)
    return view('waiting', {
      waited: t - def.queuedAt,
      waitText: waitTextOf(def, t),
    });
  const cut =
    cancelAt !== undefined && cancelAt < def.startAt + total(def) && t >= cancelAt
      ? cancelAt
      : undefined;
  const since = (cut ?? t) - def.startAt;
  let at = 0;
  let failed: StepView | undefined;
  let current: StepView | undefined;
  const steps: StepView[] = def.steps.map((s, i) => {
    const n = i + 1;
    if (s.skip)
      return {
        n,
        name: s.name,
        state: since >= at ? 'skipped' : 'pending',
        secs: 0,
        log: [],
      };
    const start = at;
    at += s.secs;
    if (since >= at) {
      const v: StepView = {
        n,
        name: s.name,
        state: s.fail ? 'failed' : 'passed',
        secs: s.secs,
        log: s.log ?? [],
      };
      if (s.fail && !failed) failed = v;
      return v;
    }
    if (since >= start) {
      const lines = s.log ?? [];
      const part = Math.max(
        1,
        Math.ceil((lines.length * (since - start + 1)) / Math.max(1, s.secs)),
      );
      const v: StepView = {
        n,
        name: s.name,
        state: cut === undefined ? 'running' : 'cancelled',
        secs: since - start,
        log: lines.slice(0, part),
      };
      if (cut === undefined) current = v;
      return v;
    }
    return { n, name: s.name, state: 'pending', secs: 0, log: [] };
  });
  const done = since >= total(def);
  const state: JobState =
    cut !== undefined
      ? 'cancelled'
      : done
        ? failed
          ? def.timedOut
            ? 'timed out'
            : 'failed'
          : 'passed'
        : 'running';
  const sinceChange = done ? since - total(def) : since;
  return {
    def,
    run,
    state,
    waited: def.startAt - def.queuedAt,
    waitText: def.waitWhy,
    elapsed: cut !== undefined ? since : done ? total(def) : since,
    steps,
    current,
    failedStep: failed,
    seen:
      cut !== undefined
        ? t - cut < 4
          ? 'runner'
          : 'github'
        : sinceChange < 4
          ? 'runner'
          : 'github',
    endedAt: cut ?? (done ? def.startAt + total(def) : undefined),
  };
}

/** LOOK207: a failure in any form: `failed`, or `timed out` (GitHub's timed_out). */
export const isFailedState = (s: string): boolean => s === 'failed' || s === 'timed out';

export type RunState =
  /** LOOK207: `failing` is a run still going with a failed job, the word the lists use. */
  'upcoming' | 'waiting' | 'running' | 'failing' | 'passed' | 'failed' | 'cancelled';

export interface RunView {
  def: RunDef;
  jobs: readonly JobView[];
  state: RunState;
  elapsed: number;
  startAt: number;
  endedAt?: number | undefined;
}

/** The run at second t. LOOK207: `jobDefs` gives the jobs of a run that is not in RUNS (a list run made truthful). */
export function runAt(def: RunDef, t: number, jobDefs?: readonly JobDef[]): RunView {
  const jobs = jobDefs
    ? jobDefs.map((j) => jobAt(j, t, def))
    : def.jobs.map((id) => jobAt(JOB_BY_ID.get(id) as JobDef, t));
  const real = jobs.filter((j) => j.state !== 'skipped');
  const startAt = Math.min(...real.map((j) => j.def.queuedAt));
  const started = real.some((j) => j.state !== 'upcoming');
  const open = real.some(
    (j) => j.state === 'running' || j.state === 'waiting' || j.state === 'upcoming',
  );
  const anyFail = real.some((j) => j.state === 'failed' || j.state === 'timed out');
  const anyCancel = real.some((j) => j.state === 'cancelled');
  const state: RunState = !started
    ? 'upcoming'
    : open
      ? real.every((j) => j.state === 'waiting' || j.state === 'upcoming')
        ? 'waiting'
        : anyFail
          ? 'failing'
          : 'running'
      : anyFail
        ? 'failed'
        : anyCancel
          ? 'cancelled'
          : 'passed';
  const endedAt =
    open || !started ? undefined : Math.max(...real.map((j) => j.endedAt ?? 0));
  return {
    def,
    jobs,
    state,
    startAt,
    endedAt,
    elapsed: started ? (endedAt ?? t) - startAt : 0,
  };
}

/** Memory and CPU of a machine: a base load plus a share per running job; nothing while it is offline. */
export function machineLoadAt(
  m: MachineDef,
  t: number,
): { memory: number; cpu: number; busy: number } {
  if (machineStateAt(m, t) === 'offline') return { memory: 0, cpu: 0, busy: 0 };
  const busy = JOBS.filter(
    (j) => j.machine === m.id && jobAt(j, t).state === 'running',
  ).length;
  const wave = Math.round(3 * Math.sin(t / 7 + m.phase));
  return {
    memory: Math.max(1, m.base.memory + busy * m.perJob.memory + wave),
    cpu: Math.max(1, m.base.cpu + busy * m.perJob.cpu + wave),
    busy,
  };
}

/** Memory and CPU of GameRoomPC. */
export function loadAt(t: number): { memory: number; cpu: number; busy: number } {
  return machineLoadAt(MACHINES[0] as MachineDef, t);
}

/** How many machines take jobs (online) out of all. */
export function machinesOnline(t: number): {
  online: number;
  draining: number;
  all: number;
} {
  const states = MACHINES.map((m) => machineStateAt(m, t));
  return {
    online: states.filter((s) => s === 'online').length,
    draining: states.filter((s) => s === 'draining').length,
    all: states.length,
  };
}

/** LOOK212: a duration in words is the shared `formatDuration` (it says hours: "1 h 15 min"). */
export const dur = formatDuration;

/** What kind of thing a runner is, in words. */
export function backendWord(name: string): string {
  const r = runnerByName(name);
  return r
    ? {
        container: 'a Docker container',
        'tart-vm': 'a Tart macOS VM',
        host: 'a host service',
        native: 'a native Windows service',
        'kvm-vm': 'a Windows VM on KVM',
        'hyperv-vm': 'a Windows VM on Hyper-V',
      }[r.backend]
    : 'a runner';
}
