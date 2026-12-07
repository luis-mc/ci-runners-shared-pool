// LOOK121: the added runs and jobs of the demo timeline, and the small scheduler that places them. Each job says
// which machine and labels it needs and when it is queued (or which jobs it needs); the scheduler finds the first
// runner of that machine that is free and the machine is taking jobs, so queues and waits come out true. Nothing here
// is drawn; `data.ts` imports `NEW_RUNS` and `NEW_JOBS`. Times are simulated seconds, t = 0 is 07:53:32.
import type { JobDef, RunDef, StepDef } from './data';
import {
  MACHINES,
  clock,
  machineStateAt,
  machineWindowAt,
  type MachineDef,
} from './fleet';

// ------------------------------------------------------------------------------------------ step helpers

const st = (
  name: string,
  secs: number,
  log?: readonly string[],
  fail = false,
): StepDef => ({
  name,
  secs,
  ...(log ? { log } : {}),
  ...(fail ? { fail: true } : {}),
});

const SETUP: Record<string, readonly StepDef[]> = {
  gameroompc: [
    st('Set up job', 2, ['Current runner version: 2.330.0', 'Runner group: crsp-pool']),
    st('Set up runner', 2, [
      'crsp clean (job-started): removed 3 entries, dependencies kept',
      'crsp: slot free, load 49% of 85% memory, go',
    ]),
  ],
  macmini: [
    st('Set up job', 2, ['Current runner version: 2.330.0', 'Runner group: crsp-pool']),
    st('Set up runner', 6, [
      'crsp: cloned Tart VM from macos15-xcode16 in 5 s (APFS clone)',
      'crsp: slot free, load 47% of 85% memory, go',
    ]),
  ],
  linuxsrv: [
    st('Set up job', 2, ['Current runner version: 2.330.0', 'Runner group: crsp-pool']),
    st('Set up runner', 2, [
      'crsp: container from ubuntu-24.04-ci started in 1.2 s',
      'crsp: slot free, load 31% of 85% memory, go',
    ]),
  ],
  winbuild: [
    st('Set up job', 3, ['Current runner version: 2.330.0', 'Runner group: crsp-pool']),
    st('Set up runner', 3, [
      'crsp clean (job-started): D:\\work wiped, 2 entries removed',
      'Found MSBuild 17.14 and Windows SDK 10.0.26100',
    ]),
  ],
  rpi5: [
    st('Set up job', 2, ['Current runner version: 2.330.0', 'Runner group: crsp-pool']),
    st('Set up runner', 3, [
      'crsp clean (job-started): workspace wiped, 1 entry removed',
      'crsp: cpu temperature 54 C, memory 21% of 85%, go',
    ]),
  ],
};

const checkout = (repo: string, sha: string, secs: number): StepDef =>
  st('Run actions/checkout@v5', secs, [
    'Fetching the repository',
    `From https://github.com/luis-mc/${repo}`,
    ` * [new ref] ${sha} -> merge`,
    `HEAD is now at ${sha}`,
  ]);

const POST: readonly StepDef[] = [
  st('Post Run actions/checkout@v5', 1),
  st('Complete job', 2, ['Cleaning up orphan processes']),
];

const body = (
  machine: string,
  repo: string,
  sha: string,
  checkoutSecs: number,
  mid: readonly StepDef[],
): StepDef[] => [
  ...(SETUP[machine] as readonly StepDef[]),
  checkout(repo, sha, checkoutSecs),
  ...mid,
  ...POST,
];

const pnpmNode = (secs: number): StepDef[] => [
  st('Set up pnpm', 3),
  st('Set up Node 24', 5),
  st('Install dependencies', secs, [
    'Lockfile is up to date',
    'Done in ' + (secs - 1) + '.4s',
  ]),
];

// ------------------------------------------------------------------------------------------ the runs

type Spec = {
  id: number;
  name: string;
  runId: number;
  machine: string;
  /** Labels the job asks for in `runs-on` (after self-hosted). */
  labels: readonly string[];
  steps: readonly StepDef[];
  queuedAt?: number;
  needs?: readonly number[];
  needsText?: string;
  cancelAt?: number;
  failHint?: string;
  matrix?: string;
  /** LOOK207: the failing step ran out its time limit (GitHub `timed_out`). */
  timedOut?: boolean;
};

const run = (
  r: Omit<RunDef, 'attempt' | 'attempts' | 'artifacts' | 'event' | 'actor'> &
    Partial<Pick<RunDef, 'attempt' | 'attempts' | 'artifacts' | 'event' | 'actor'>>,
): RunDef => ({
  attempt: 1,
  attempts: 1,
  artifacts: [],
  event: 'pull_request',
  actor: 'luis-mc',
  ...r,
});

const R = (n: number) => 46930000000 + n;

export const NEW_RUNS: readonly RunDef[] = [
  // The quiet stretch: one run, alone on the pool.
  run({
    id: R(100001),
    number: 212,
    title: 'Hallway presence sensor in the evening scene',
    repo: 'luis-mc/home-automation',
    pr: { number: 88, title: 'Hallway presence sensor in the evening scene' },
    branch: 'hallway-presence',
    workflow: 'Validate',
    workflowFile: '.github/workflows/validate.yml',
    sha: 'b71c4e2',
    jobs: [4101],
  }),
  // The burst: seven runs from six repos inside two minutes.
  run({
    id: R(200001),
    number: 778,
    title: 'RELEASE-43: Android wrapper and offline cache',
    repo: 'luis-mc/moobable',
    branch: 'main',
    event: 'push',
    workflow: 'Release',
    workflowFile: '.github/workflows/release.yml',
    sha: 'a93e5d1',
    jobs: [4201, 4202, 4203, 4204, 4205],
    artifacts: [
      { name: 'moobable-linux-x64.AppImage', size: '88 MB' },
      { name: 'moobable-windows-x64.msix', size: '71 MB' },
      { name: 'moobable-macos-arm64.dmg', size: '94 MB' },
    ],
  }),
  run({
    id: R(200002),
    number: 96,
    title: 'Bump playwright from 1.57.2 to 1.58.0',
    repo: 'luis-mc/padevia',
    pr: { number: 51, title: 'Bump playwright from 1.57.2 to 1.58.0' },
    branch: 'dependabot/npm_and_yarn/playwright-1.58.0',
    actor: 'dependabot[bot]',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: 'c40f8b3',
    jobs: [4211, 4212, 4213, 4214, 4215],
  }),
  run({
    id: R(200003),
    number: 64,
    title: 'Discovery over mDNS on Windows',
    repo: 'luis-mc/lan-link',
    pr: { number: 19, title: 'Discovery over mDNS on Windows' },
    branch: 'mdns-windows',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '5d2e7a9',
    jobs: [4221, 4222, 4223],
  }),
  run({
    id: R(200004),
    number: 131,
    title: 'Import CBZ files with page reordering',
    repo: 'luis-mc/comics-organizer',
    pr: { number: 44, title: 'Import CBZ files with page reordering' },
    branch: 'cbz-reorder',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '19ab3c6',
    jobs: [4231, 4232, 4233],
  }),
  run({
    id: R(200005),
    number: 58,
    title: 'CSV import for credit unions',
    repo: 'luis-mc/personal-finances-management',
    pr: { number: 23, title: 'CSV import for credit unions' },
    branch: 'csv-credit-unions',
    attempts: 2,
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '7e0c1d4',
    jobs: [4241, 4242],
  }),
  run({
    id: R(200007),
    number: 203,
    title: 'Tokens: spacing scale v3',
    repo: 'luis-mc/shared-product-framework',
    pr: { number: 77, title: 'Tokens: spacing scale v3' },
    branch: 'spacing-scale-v3',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: 'e8b1f20',
    jobs: [4261, 4262, 4263],
    note: 'Cancelled by a newer push to the branch (concurrency group): run #204 took over.',
  }),
  run({
    id: R(200008),
    number: 204,
    title: 'Tokens: spacing scale v3',
    repo: 'luis-mc/shared-product-framework',
    pr: { number: 77, title: 'Tokens: spacing scale v3' },
    branch: 'spacing-scale-v3',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: 'd2c7a90',
    jobs: [4271, 4272, 4273],
  }),
  run({
    id: R(200009),
    number: 1205,
    title: 'CRSP640: Windows agent installer signs with the new certificate',
    repo: 'luis-mc/ci-runners-shared-pool',
    pr: {
      number: 744,
      title: 'CRSP640: Windows agent installer signs with the new certificate',
    },
    branch: 'CRSP640-agent-signing',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '3f6a8d1',
    jobs: [4281, 4282, 4283],
  }),
  // The retry of the finance run (re-run failed jobs, attempt 2).
  run({
    id: R(200006),
    number: 58,
    title: 'CSV import for credit unions',
    repo: 'luis-mc/personal-finances-management',
    pr: { number: 23, title: 'CSV import for credit unions' },
    branch: 'csv-credit-unions',
    attempt: 2,
    attempts: 2,
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '7e0c1d4',
    jobs: [4251, 4252],
    previousRunId: R(200005),
  }),
  // Later: the merge to main with the Windows box restarting, and a job that waits for the offline Pi.
  run({
    id: R(300002),
    number: 213,
    title: 'Heating schedule for the guest room',
    repo: 'luis-mc/home-automation',
    pr: { number: 89, title: 'Heating schedule for the guest room' },
    branch: 'guest-room-heating',
    workflow: 'Validate',
    workflowFile: '.github/workflows/validate.yml',
    sha: '0c9d5e8',
    jobs: [4311],
  }),
  run({
    id: R(300001),
    number: 1206,
    title: 'CRSP640: Windows agent installer signs with the new certificate (#744)',
    repo: 'luis-mc/ci-runners-shared-pool',
    branch: 'main',
    event: 'push',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '9b4e2f7',
    jobs: [4301, 4302, 4303],
  }),
  // LOOK209: two runs for the States page. 1207 fails one job while another still runs (partly failed); 132 has a job
  // that ran out its time limit (timed out).
  run({
    id: R(400001),
    number: 1207,
    title: 'Runner pool: retry a lost job once',
    repo: 'luis-mc/ci-runners-shared-pool',
    pr: { number: 747, title: 'Runner pool: retry a lost job once' },
    branch: 'CRSP651-retry-lost-job',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '6d1b0c4',
    jobs: [4401, 4402, 4403, 4404],
  }),
  run({
    id: R(400002),
    number: 132,
    title: 'Import ZIP archives with nested folders',
    repo: 'luis-mc/comics-organizer',
    pr: { number: 46, title: 'Import ZIP archives with nested folders' },
    branch: 'zip-nested-folders',
    workflow: 'CI',
    workflowFile: '.github/workflows/ci.yml',
    sha: '2a7f9e3',
    jobs: [4411, 4412],
  }),
];

const FIN_FAIL = [
  ' FAIL  src/import/dates.test.ts > parses 31/12 in UTC+13',
  'AssertionError: expected 2026-12-31 to equal 2027-01-01',
  '  Test Files  1 failed | 41 passed (42)',
  '  Tests  1 failed | 318 passed (319)',
  'Error: Process completed with exit code 1.',
];

const SPECS: readonly Spec[] = [
  // ---------------------------------------------------------------- quiet: home-automation on the Pi, alone
  {
    id: 4101,
    name: 'validate config',
    runId: R(100001),
    machine: 'rpi5',
    labels: ['linux', 'arm64'],
    queuedAt: 280,
    steps: body('rpi5', 'home-automation', 'b71c4e2', 6, [
      st('Set up Python 3.13', 9),
      st('Install Home Assistant core', 41, [
        'Collecting homeassistant==2026.11.4',
        'Successfully installed homeassistant-2026.11.4',
      ]),
      st('yamllint', 4, ['0 problems']),
      st('Check configuration', 28, [
        'Testing configuration at /config',
        'Configuration valid!',
      ]),
    ]),
  },
  // ---------------------------------------------------------------- moobable release, a matrix over three systems
  {
    id: 4201,
    name: 'prepare',
    runId: R(200001),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    queuedAt: 470,
    steps: body('gameroompc', 'moobable', 'a93e5d1', 9, [
      ...pnpmNode(18),
      st('Compute version', 2, [
        'version=0.43.0',
        'matrix=linux-x64,windows-x64,macos-arm64',
      ]),
    ]),
  },
  {
    id: 4202,
    name: 'build (linux, x64)',
    runId: R(200001),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    needs: [4201],
    needsText: 'prepare',
    matrix: 'linux, x64',
    steps: body('linuxsrv', 'moobable', 'a93e5d1', 7, [
      ...pnpmNode(16),
      st('Build web', 26, ['vite v8.3.8 building for production', 'built in 24.6s']),
      st('Package AppImage', 58, ['Packing moobable-linux-x64.AppImage', 'Size 88 MB']),
      st('Upload artifact', 5),
    ]),
  },
  {
    id: 4203,
    name: 'build (windows, x64)',
    runId: R(200001),
    machine: 'winbuild',
    labels: ['windows', 'x64'],
    needs: [4201],
    needsText: 'prepare',
    matrix: 'windows, x64',
    steps: body('winbuild', 'moobable', 'a93e5d1', 14, [
      ...pnpmNode(24),
      st('Build web', 28),
      st('Package MSIX', 96, [
        'MakeAppx pack /d out /p moobable-windows-x64.msix',
        'Package created, 71 MB',
      ]),
      st('Upload artifact', 6),
    ]),
  },
  {
    id: 4204,
    name: 'build (macos, arm64)',
    runId: R(200001),
    machine: 'macmini',
    labels: ['macos', 'arm64'],
    needs: [4201],
    needsText: 'prepare',
    matrix: 'macos, arm64',
    steps: body('macmini', 'moobable', 'a93e5d1', 9, [
      ...pnpmNode(21),
      st('Build web', 25),
      st('Archive with Xcode', 62, [
        'xcodebuild archive -scheme Moobable',
        '** ARCHIVE SUCCEEDED **',
      ]),
      st('Notarize', 70, [
        'Submitting moobable-macos-arm64.dmg',
        'Status: In Progress',
        'Status: Accepted',
      ]),
      st('Upload artifact', 5),
    ]),
  },
  {
    id: 4205,
    name: 'publish release',
    runId: R(200001),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    needs: [4202, 4203, 4204],
    needsText: 'the three builds',
    steps: body('linuxsrv', 'moobable', 'a93e5d1', 5, [
      st('Download artifacts', 12, ['3 artifacts, 253 MB']),
      st('Create GitHub release', 9, ['Release v0.43.0 created as a draft']),
    ]),
  },
  // ---------------------------------------------------------------- padevia: dependabot bump, e2e shards
  {
    id: 4211,
    name: 'lint-typecheck',
    runId: R(200002),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    queuedAt: 478,
    steps: body('linuxsrv', 'padevia', 'c40f8b3', 6, [
      ...pnpmNode(15),
      st('Lint', 11, ['> eslint .', '0 problems']),
      st('Typecheck', 17, ['> tsc -b', 'done']),
    ]),
  },
  {
    id: 4212,
    name: 'unit tests',
    runId: R(200002),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    queuedAt: 478,
    steps: body('gameroompc', 'padevia', 'c40f8b3', 8, [
      ...pnpmNode(17),
      st('Unit tests', 44, ['Test Files  38 passed (38)', 'Tests  402 passed (402)']),
    ]),
  },
  ...[1, 2].map((n): Spec => ({
    id: 4212 + n,
    name: `e2e (shard ${n} of 2)`,
    runId: R(200002),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    queuedAt: 478,
    matrix: `shard ${n}`,
    steps: body('linuxsrv', 'padevia', 'c40f8b3', 6, [
      ...pnpmNode(15),
      st('Install Playwright browsers', 21, ['Downloading Chromium 1.58.0']),
      st(`Playwright (shard ${n} of 2)`, 92, [
        `Running 74 tests using 2 workers`,
        '  ✓  74 passed',
      ]),
      st('Upload playwright-report', 3),
    ]),
  })),
  {
    id: 4215,
    name: 'e2e (webkit, macOS)',
    runId: R(200002),
    machine: 'macmini',
    labels: ['macos', 'arm64'],
    queuedAt: 480,
    matrix: 'webkit',
    steps: body('macmini', 'padevia', 'c40f8b3', 6, [
      ...pnpmNode(19),
      st('Install Playwright browsers', 16, ['Downloading WebKit 26.0']),
      st('Playwright (webkit)', 112, [
        'Running 74 tests using 2 workers',
        '  ✓  74 passed',
      ]),
    ]),
  },
  // ---------------------------------------------------------------- lan-link: one job per system
  {
    id: 4221,
    name: 'test (linux)',
    runId: R(200003),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    queuedAt: 482,
    matrix: 'linux',
    steps: body('gameroompc', 'lan-link', '5d2e7a9', 5, [
      st('Set up Go 1.27', 7),
      st('go test ./...', 52, [
        'ok  internal/discovery  4.1s',
        'ok  internal/mdns  2.2s',
      ]),
    ]),
  },
  {
    id: 4222,
    name: 'test (windows)',
    runId: R(200003),
    machine: 'winbuild',
    labels: ['windows', 'x64'],
    queuedAt: 482,
    matrix: 'windows',
    steps: body('winbuild', 'lan-link', '5d2e7a9', 11, [
      st('Set up Go 1.27', 14),
      st('go test ./...', 76, [
        'ok  internal/discovery  6.8s',
        'ok  internal/mdns  3.4s',
      ]),
    ]),
  },
  {
    id: 4223,
    name: 'test (macos)',
    runId: R(200003),
    machine: 'macmini',
    labels: ['macos', 'arm64'],
    queuedAt: 482,
    matrix: 'macos',
    steps: body('macmini', 'lan-link', '5d2e7a9', 6, [
      st('Set up Go 1.27', 8),
      st('go test ./...', 104, [
        'ok  internal/discovery  5.0s',
        'ok  internal/mdns  2.9s',
      ]),
    ]),
  },
  // ---------------------------------------------------------------- comics-organizer: a Mac app, UI tests after the build
  {
    id: 4231,
    name: 'build macOS app',
    runId: R(200004),
    machine: 'macmini',
    labels: ['macos', 'arm64'],
    queuedAt: 486,
    steps: body('macmini', 'comics-organizer', '19ab3c6', 7, [
      st('Resolve Swift packages', 24),
      st('xcodebuild build', 128, [
        'Compiling ComicsOrganizer (86 files)',
        '** BUILD SUCCEEDED **',
      ]),
      st('Upload app bundle', 6),
    ]),
  },
  {
    id: 4232,
    name: 'unit tests',
    runId: R(200004),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    queuedAt: 486,
    steps: body('linuxsrv', 'comics-organizer', '19ab3c6', 5, [
      st('Set up Swift 6', 12),
      st('swift test (core library)', 38, ['Executed 211 tests, with 0 failures']),
    ]),
  },
  {
    id: 4233,
    name: 'UI tests (macOS)',
    runId: R(200004),
    machine: 'macmini',
    labels: ['macos', 'arm64'],
    needs: [4231],
    needsText: 'build macOS app',
    steps: body('macmini', 'comics-organizer', '19ab3c6', 6, [
      st('Download app bundle', 8),
      st('xcodebuild test (UI)', 96, [
        'Test Suite UITests passed',
        'Executed 34 tests, with 0 failures',
      ]),
    ]),
  },
  // ---------------------------------------------------------------- personal-finances: a flaky failure, then the retry
  {
    id: 4241,
    name: 'test',
    runId: R(200005),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    queuedAt: 492,
    failHint:
      'The same test passed on the last 5 runs of main and fails only in UTC+13: a time zone bug in the test, not the CSV code. Likely.',
    steps: body('gameroompc', 'personal-finances-management', '7e0c1d4', 9, [
      ...pnpmNode(22),
      st('Lint', 11, ['> eslint .', '0 problems']),
      st('Unit tests', 48, FIN_FAIL, true),
      { name: 'Upload coverage', secs: 0, skip: true },
    ]),
  },
  {
    id: 4242,
    name: 'coverage gate',
    runId: R(200005),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    needs: [4241],
    needsText: 'test',
    steps: body('gameroompc', 'personal-finances-management', '7e0c1d4', 5, [
      st('Check coverage threshold', 6),
    ]),
  },
  {
    id: 4251,
    name: 'test',
    runId: R(200006),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    queuedAt: 640,
    steps: body('gameroompc', 'personal-finances-management', '7e0c1d4', 9, [
      ...pnpmNode(22),
      st('Lint', 11, ['> eslint .', '0 problems']),
      st('Unit tests', 48, ['Test Files  42 passed (42)', 'Tests  319 passed (319)']),
      st('Upload coverage', 4),
    ]),
  },
  {
    id: 4252,
    name: 'coverage gate',
    runId: R(200006),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    needs: [4251],
    needsText: 'test',
    steps: body('gameroompc', 'personal-finances-management', '7e0c1d4', 5, [
      st('Check coverage threshold', 6, ['Coverage 91.4% (threshold 85%)']),
    ]),
  },
  // ---------------------------------------------------------------- shared-product-framework: cancelled, then the newer run
  {
    id: 4261,
    name: 'build storybook',
    runId: R(200007),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    queuedAt: 500,
    cancelAt: 566,
    steps: body('linuxsrv', 'shared-product-framework', 'e8b1f20', 6, [
      ...pnpmNode(15),
      st('Build storybook', 74, [
        'info => Building manager and preview',
        '✓ 612 stories',
      ]),
    ]),
  },
  {
    id: 4262,
    name: 'visual regression (gpu)',
    runId: R(200007),
    machine: 'linuxsrv',
    labels: ['linux', 'x64', 'gpu'],
    queuedAt: 500,
    cancelAt: 566,
    steps: body('linuxsrv', 'shared-product-framework', 'e8b1f20', 6, [
      ...pnpmNode(15),
      st('Render 612 stories on the GPU', 128, [
        'Rendering 612 stories with Chromium (GPU raster)',
      ]),
      st('Compare with the baseline', 14),
    ]),
  },
  {
    id: 4263,
    name: 'publish preview',
    runId: R(200007),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    needs: [4261, 4262],
    needsText: 'build storybook and visual regression',
    cancelAt: 566,
    steps: body('linuxsrv', 'shared-product-framework', 'e8b1f20', 5, [
      st('Deploy preview', 18),
    ]),
  },
  {
    id: 4271,
    name: 'build storybook',
    runId: R(200008),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    queuedAt: 567,
    steps: body('linuxsrv', 'shared-product-framework', 'd2c7a90', 6, [
      ...pnpmNode(15),
      st('Build storybook', 74, [
        'info => Building manager and preview',
        '✓ 612 stories',
      ]),
    ]),
  },
  {
    id: 4272,
    name: 'visual regression (gpu)',
    runId: R(200008),
    machine: 'linuxsrv',
    labels: ['linux', 'x64', 'gpu'],
    queuedAt: 567,
    steps: body('linuxsrv', 'shared-product-framework', 'd2c7a90', 6, [
      ...pnpmNode(15),
      st('Render 612 stories on the GPU', 128, [
        'Rendering 612 stories with Chromium (GPU raster)',
      ]),
      st('Compare with the baseline', 14, ['612 stories, 0 differences']),
    ]),
  },
  {
    id: 4273,
    name: 'publish preview',
    runId: R(200008),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    needs: [4271, 4272],
    needsText: 'build storybook and visual regression',
    steps: body('linuxsrv', 'shared-product-framework', 'd2c7a90', 5, [
      st('Deploy preview', 18, ['Preview ready']),
    ]),
  },
  // ---------------------------------------------------------------- crsp PR: Linux, Windows agent, macOS tray
  {
    id: 4281,
    name: 'go test (linux)',
    runId: R(200009),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    queuedAt: 505,
    steps: body('gameroompc', 'ci-runners-shared-pool', '3f6a8d1', 12, [
      st('Set up Go 1.27', 8),
      st('go vet', 36),
      st('go test ./... (short)', 118, [
        'ok  internal/assign  3.0s',
        'ok  internal/scheduler  12.1s',
      ]),
    ]),
  },
  {
    id: 4282,
    name: 'agent build (windows)',
    runId: R(200009),
    machine: 'winbuild',
    labels: ['windows', 'x64'],
    queuedAt: 505,
    steps: body('winbuild', 'ci-runners-shared-pool', '3f6a8d1', 16, [
      st('Set up Go 1.27', 15),
      st('go build ./cmd/crsp-agent', 44),
      st('Sign the installer', 38, [
        'signtool sign /fd SHA256 CrspAgent.msi',
        'Successfully signed',
      ]),
      st('Upload installer', 8),
    ]),
  },
  {
    id: 4283,
    name: 'tray build (macos)',
    runId: R(200009),
    machine: 'macmini',
    labels: ['macos', 'arm64'],
    queuedAt: 505,
    steps: body('macmini', 'ci-runners-shared-pool', '3f6a8d1', 8, [
      st('Set up Go 1.27', 9),
      st('Build the tray app', 164, ['Compiling CrspTray', '** BUILD SUCCEEDED **']),
      st('Upload app bundle', 6),
    ]),
  },
  // ---------------------------------------------------------------- later: the merge; the Windows box restarts; the Pi is back
  {
    id: 4301,
    name: 'agent build (windows)',
    runId: R(300001),
    machine: 'winbuild',
    labels: ['windows', 'x64'],
    queuedAt: 665,
    steps: body('winbuild', 'ci-runners-shared-pool', '9b4e2f7', 16, [
      st('Set up Go 1.27', 15),
      st('go build ./cmd/crsp-agent', 44),
      st('Sign the installer', 38, ['Successfully signed']),
      st('Upload installer', 8),
    ]),
  },
  {
    id: 4302,
    name: 'go test (linux)',
    runId: R(300001),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    queuedAt: 665,
    steps: body('gameroompc', 'ci-runners-shared-pool', '9b4e2f7', 12, [
      st('Set up Go 1.27', 8),
      st('go vet', 36),
      st('go test ./... (short)', 118, ['ok  internal/assign  3.0s']),
    ]),
  },
  {
    id: 4303,
    name: 'tray build (macos)',
    runId: R(300001),
    machine: 'macmini',
    labels: ['macos', 'arm64'],
    queuedAt: 665,
    steps: body('macmini', 'ci-runners-shared-pool', '9b4e2f7', 8, [
      st('Set up Go 1.27', 9),
      st('Build the tray app', 118),
      st('Upload app bundle', 6),
    ]),
  },
  {
    id: 4311,
    name: 'deploy check (arm64)',
    runId: R(300002),
    machine: 'rpi5',
    labels: ['linux', 'arm64', 'rpi'],
    queuedAt: 610,
    steps: body('rpi5', 'home-automation', '0c9d5e8', 6, [
      st('Set up Python 3.13', 9),
      st('Check configuration', 34, ['Configuration valid!']),
      st('Dry-run the heating schedule', 21, [
        'guest_room: 18 C at 06:30, 21 C at 17:00',
      ]),
    ]),
  },
  // ---------------------------------------------------------------- LOOK209: ci-runners-shared-pool, partly failed
  {
    id: 4401,
    name: 'lint',
    runId: R(400001),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    queuedAt: 700,
    steps: body('linuxsrv', 'ci-runners-shared-pool', '6d1b0c4', 5, [
      ...pnpmNode(14),
      st('Lint', 18, ['> eslint .', '0 problems']),
    ]),
  },
  {
    id: 4402,
    name: 'go test (controller)',
    runId: R(400001),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    queuedAt: 700,
    failHint:
      'The assertion compares a retry counter that the change resets too early: the code, not the runner. Likely.',
    steps: body('linuxsrv', 'ci-runners-shared-pool', '6d1b0c4', 5, [
      st('Set up Go 1.27', 8),
      st('go vet', 24),
      st('go test ./... (short)', 38, [
        'ok  internal/assign  3.1s',
        '--- FAIL: TestRetryLostJob (0.42s)',
        '    retry_test.go:88: attempts = 2, want 1',
        'FAIL  internal/scheduler  12.9s',
        'Error: Process completed with exit code 1.',
      ], true),
      { name: 'Upload test report', secs: 0, skip: true },
    ]),
  },
  {
    id: 4403,
    name: 'e2e (console)',
    runId: R(400001),
    machine: 'gameroompc',
    labels: ['linux', 'x64'],
    queuedAt: 700,
    steps: body('gameroompc', 'ci-runners-shared-pool', '6d1b0c4', 8, [
      ...pnpmNode(20),
      st(
        'Playwright (console)',
        600,
        Array.from({ length: 300 }, (_, i) =>
          i % 25 === 0
            ? `Running specs ${i + 1} to ${i + 25} of 300 using 2 workers`
            : `  ✓  ${i + 1} [console] › spec-${String(i + 1).padStart(3, '0')}.spec.ts (${300 + ((i * 37) % 900)}ms)`,
        ),
      ),
      st('Upload playwright-report', 4),
    ]),
  },
  {
    id: 4404,
    name: 'publish preview',
    runId: R(400001),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    needs: [4402],
    needsText: 'go test (controller)',
    steps: body('linuxsrv', 'ci-runners-shared-pool', '6d1b0c4', 5, [
      st('Publish the preview', 22),
    ]),
  },
  // ---------------------------------------------------------------- LOOK209: comics-organizer, a job that timed out
  {
    id: 4411,
    name: 'integration tests',
    runId: R(400002),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    queuedAt: 560,
    timedOut: true,
    failHint:
      'The step used its whole 4-minute limit (timeout-minutes: 4) while one test waited for a port that never opened: a stuck test, not the runner. Likely.',
    steps: body('linuxsrv', 'comics-organizer', '2a7f9e3', 5, [
      st('Set up Swift 6', 12),
      st('swift test (integration, 4 min limit)', 240, [
        'Test Suite IntegrationTests started',
        '  ✓ testImportsFlatZip (0.8s)',
        '  ✓ testImportsOneLevel (1.1s)',
        '  … testImportsDeepFolders is still running',
        '##[error]The action has timed out after 4 minutes.',
        'Error: The operation was canceled: the job exceeded its time limit (timeout-minutes: 4).',
      ], true),
      { name: 'Upload test results', secs: 0, skip: true },
    ]),
  },
  {
    id: 4412,
    name: 'package',
    runId: R(400002),
    machine: 'linuxsrv',
    labels: ['linux', 'x64'],
    needs: [4411],
    needsText: 'integration tests',
    steps: body('linuxsrv', 'comics-organizer', '2a7f9e3', 5, [st('Build the archive', 30)]),
  },
];

// ------------------------------------------------------------------------------------------ the scheduler

const total = (steps: readonly StepDef[]) => steps.reduce((s, x) => s + x.secs, 0);

interface Hold {
  runner: string;
  from: number;
  to: number;
  who: string;
}

const GAP = 2;
const short = (s: string) => s.replace('luis-mc/', '');

/** Occupancies the hand-written jobs of the first scenario already hold; filled by `data.ts`. */
export function schedule(
  fixed: readonly JobDef[],
  repos: ReadonlyMap<number, string>,
): JobDef[] {
  const holds = new Map<string, Hold[]>();
  const add = (machineId: string, h: Hold) =>
    holds.set(machineId, [...(holds.get(machineId) ?? []), h]);
  for (const j of fixed)
    if (j.runner && !j.skipped)
      add(j.machine, {
        runner: j.runner,
        from: j.startAt,
        to: j.startAt + total(j.steps),
        who: j.name,
      });

  const done = new Map<number, { end: number; ok: boolean }>();
  const out: JobDef[] = [];
  const pending = [...SPECS];
  const machine = (id: string) => MACHINES.find((m) => m.id === id) as MachineDef;

  while (pending.length) {
    const ready = pending
      .filter((s) => (s.needs ?? []).every((n) => done.has(n)))
      .map((s) => ({
        s,
        q:
          s.queuedAt ??
          Math.max(...(s.needs ?? []).map((n) => (done.get(n) as { end: number }).end)) +
            GAP,
      }))
      .sort((a, b) => a.q - b.q || a.s.id - b.s.id);
    const next = ready[0];
    if (!next) throw new Error('scenario: a job needs a job that is not defined');
    const { s, q } = next;
    pending.splice(pending.indexOf(s), 1);
    const m = machine(s.machine);
    const run = s.runId;
    const base = {
      id: s.id,
      name: s.name,
      runId: run,
      machine: s.machine,
      labels: s.labels,
      steps: s.steps,
      queuedAt: q,
      ...(s.cancelAt !== undefined ? { cancelAt: s.cancelAt } : {}),
      ...(s.failHint ? { failHint: s.failHint } : {}),
      ...(s.timedOut ? { timedOut: true } : {}),
      ...(s.matrix ? { matrix: s.matrix } : {}),
      ...(s.needsText ? { needsText: s.needsText } : {}),
    };
    const dur = total(s.steps);
    const fails = s.steps.some((x) => x.fail);

    // A job whose needed job failed or was cancelled never starts.
    const broken = (s.needs ?? []).find((n) => !(done.get(n) as { ok: boolean }).ok);
    if (broken !== undefined) {
      out.push({
        ...base,
        startAt: q,
        runner: '',
        slot: 0,
        ...(s.cancelAt === undefined ? { skipWhenFailed: broken } : {}),
      });
      done.set(s.id, { end: q, ok: false });
      continue;
    }

    const runners = m.runners.filter((r) => s.labels.every((l) => r.labels.includes(l)));
    const mine = holds.get(m.id) ?? [];
    const free = (name: string, from: number, to: number) =>
      mine.every((h) => h.runner !== name || h.to <= from || h.from >= to);
    const candidates = [
      q,
      ...mine.filter((h) => h.to > q).map((h) => h.to),
      ...m.windows.filter((w) => w.to > q).map((w) => w.to),
    ].sort((a, b) => a - b);
    let start = -1;
    let runner = runners[0];
    for (const c of candidates) {
      if (machineStateAt(m, c) !== 'online') continue;
      const r = runners.find((x) => free(x.name, c, c + dur));
      if (r) {
        start = c;
        runner = r;
        break;
      }
    }
    if (start < 0 || !runner) throw new Error(`scenario: no place for job ${s.id}`);

    // Why it waits, in words, from the moment it was queued.
    let waitWhy: string | undefined;
    let waitReason: string | undefined;
    if (start - q >= 5) {
      const win = machineWindowAt(m, q);
      if (win?.state === 'offline') {
        waitReason = 'no_runner_with_labels';
        waitWhy = `No online runner has the labels ${['self-hosted', ...s.labels].join(', ')}: ${m.name} has been offline since ${clock(win.from)} (${win.why}). The job starts when it is back, expected ${clock(win.to)}.`;
      } else if (win?.state === 'draining') {
        waitReason = 'machine_drained';
        waitWhy = `${m.name} is draining (${win.why}): it finishes its jobs and takes no new one. The job starts when it is back.`;
      } else {
        waitReason = 'free_slot';
        const busy = mine.filter(
          (h) => h.from <= q && h.to > q && runners.some((r) => r.name === h.runner),
        );
        const kinds = runners.length;
        waitWhy = `Waits for a free runner on ${m.name}: all ${kinds} ${kinds === 1 ? 'runner is' : 'runners are'} busy${
          busy.length
            ? ` (${busy
                .slice(0, 2)
                .map((h) => h.who)
                .join(', ')}${busy.length > 2 ? ', …' : ''})`
            : ''
        }.`;
      }
    }
    const cut =
      s.cancelAt !== undefined && s.cancelAt > start && s.cancelAt < start + dur
        ? s.cancelAt
        : undefined;
    const cancelledInQueue = s.cancelAt !== undefined && s.cancelAt <= start;
    if (!cancelledInQueue)
      add(m.id, {
        runner: runner.name,
        from: start,
        to: cut ?? start + dur,
        who: `${short(repos.get(run) ?? '')} ${s.name}`.trim(),
      });
    out.push({
      ...base,
      startAt: start,
      runner: runner.name,
      slot: runner.slot,
      ...(waitWhy && waitReason ? { waitWhy, waitReason } : {}),
    });
    done.set(s.id, {
      end: cut ?? start + dur,
      ok: !fails && cut === undefined && !cancelledInQueue,
    });
  }
  return out;
}
