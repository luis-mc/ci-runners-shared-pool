// Demo data for the LOOK119 prototype, modelled on the recording of 04 Dec 2026: luis-mc/moobable run #777
// "RELEASE-42 …", PR #374, attempt 4, jobs lint-typecheck-test and web E2E (24 steps, fails in "E2E (gating specs)").
// Everything is computed from one simulated clock `t` (seconds since the recording started), so a screen can be
// drawn at any moment and the live updates are the same on every reload. Log lines are illustrative.

export type JobState =
  'waiting' | 'running' | 'passed' | 'failed' | 'skipped' | 'cancelled';
export type StepState = 'pending' | 'running' | 'passed' | 'failed' | 'skipped';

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
  runner: string;
  slot: number;
  waitWhy?: string;
  steps: readonly StepDef[];
  /** A job that never ran (skipped by an `if:`). */
  skipped?: boolean;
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
}

export const MACHINE = {
  id: 'gameroompc',
  name: 'GameRoomPC',
  host: 'Windows 11, Linux containers in WSL2',
  slots: 17,
  memoryBudget: 85,
  cpuBudget: 60,
};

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

export const RUNS: readonly RunDef[] = [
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
    jobs: [1000, 1001, 1002],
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
    jobs: [2001, 2002],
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

export const JOBS: readonly JobDef[] = [
  {
    id: 1000,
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
    name: 'lint-typecheck-test',
    runId: 46929866464,
    queuedAt: -20,
    startAt: -17,
    runner: 'gameroompc-pool-2-r1298239042',
    slot: 1,
    steps: LINT_STEPS,
  },
  {
    id: 1002,
    name: 'web E2E',
    runId: 46929866464,
    queuedAt: -21,
    startAt: -19,
    runner: 'gameroompc-pool-4-r1298239077',
    slot: 2,
    steps: E2E_STEPS,
  },
  {
    id: 2001,
    name: 'go test (linux)',
    runId: 46929870120,
    queuedAt: -45,
    startAt: -40,
    runner: 'gameroompc-pool-1-r1298238811',
    slot: 3,
    steps: GO_STEPS,
  },
  {
    id: 2002,
    name: 'web e2e (shard 2 of 4)',
    runId: 46929870120,
    queuedAt: -6,
    startAt: 34,
    runner: 'gameroompc-pool-5-r1298239310',
    slot: 4,
    waitWhy:
      'Waits for memory on GameRoomPC: 63% used of the 85% budget, this job needs about 8 GB more',
    steps: SHARD_STEPS,
  },
  {
    id: 3001,
    name: 'check',
    runId: 46929811002,
    queuedAt: -330,
    startAt: -326,
    runner: 'gameroompc-pool-3-r1298230001',
    slot: 5,
    steps: [
      ...setup,
      checkout(6),
      { name: 'Run docs_check.py', secs: 40 },
      { name: 'Complete job', secs: 2 },
    ],
  },
];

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
  /** Seconds waited before the runner took the job. */
  waited: number;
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

export function jobAt(def: JobDef, t: number): JobView {
  const run = RUNS.find((r) => r.id === def.runId) as RunDef;
  if (def.skipped)
    return {
      def,
      run,
      state: 'skipped',
      waited: 0,
      elapsed: 0,
      steps: [],
      seen: 'github',
    };
  if (t < def.startAt)
    return {
      def,
      run,
      state: 'waiting',
      waited: t - def.queuedAt,
      elapsed: 0,
      steps: def.steps.map((s, i) => ({
        n: i + 1,
        name: s.name,
        state: 'pending',
        secs: 0,
        log: [],
      })),
      seen: 'github',
    };
  const since = t - def.startAt;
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
        state: 'running',
        secs: since - start,
        log: lines.slice(0, part),
      };
      current = v;
      return v;
    }
    return { n, name: s.name, state: 'pending', secs: 0, log: [] };
  });
  const done = since >= total(def);
  const state: JobState = done ? (failed ? 'failed' : 'passed') : 'running';
  const sinceChange = done ? since - total(def) : since;
  return {
    def,
    run,
    state,
    waited: def.startAt - def.queuedAt,
    elapsed: done ? total(def) : since,
    steps,
    current,
    failedStep: failed,
    seen: sinceChange < 4 ? 'runner' : 'github',
    endedAt: done ? def.startAt + total(def) : undefined,
  };
}

export type RunState = 'waiting' | 'running' | 'passed' | 'failed';

export interface RunView {
  def: RunDef;
  jobs: readonly JobView[];
  state: RunState;
  elapsed: number;
  startAt: number;
  endedAt?: number | undefined;
}

export function runAt(def: RunDef, t: number): RunView {
  const jobs = def.jobs.map((id) => jobAt(JOBS.find((j) => j.id === id) as JobDef, t));
  const real = jobs.filter((j) => j.state !== 'skipped');
  const startAt = Math.min(...real.map((j) => j.def.queuedAt));
  const open = real.some((j) => j.state === 'running' || j.state === 'waiting');
  const anyFail = real.some((j) => j.state === 'failed');
  const state: RunState = open
    ? real.every((j) => j.state === 'waiting')
      ? 'waiting'
      : 'running'
    : anyFail
      ? 'failed'
      : 'passed';
  const endedAt = open ? undefined : Math.max(...real.map((j) => j.endedAt ?? 0));
  return { def, jobs, state, startAt, endedAt, elapsed: (endedAt ?? t) - startAt };
}

/** Memory and CPU of GameRoomPC: a base load plus a share per running job. */
export function loadAt(t: number): { memory: number; cpu: number; busy: number } {
  const busy = JOBS.filter((j) => jobAt(j, t).state === 'running').length;
  const wave = Math.round(3 * Math.sin(t / 7));
  return { memory: 41 + busy * 7 + wave, cpu: 8 + busy * 6 + wave, busy };
}

/** A clock time for a simulated second: the recording started at 07:53:32. */
export function clock(t: number): string {
  const base = 7 * 3600 + 53 * 60 + 32 + Math.floor(t);
  const h = Math.floor(base / 3600) % 24;
  const m = Math.floor(base / 60) % 60;
  const s = base % 60;
  return [h, m, s].map((x) => String(x).padStart(2, '0')).join(':');
}

export function dur(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} min ${r} s` : `${m} min`;
}
