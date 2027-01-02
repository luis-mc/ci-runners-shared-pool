// CRSP957-CRSP960: the runs that show every Runs-on and wait state: AWS, GitHub-hosted, not started with a planned
// target, cancelled before a start, several failures and a re-run that carries jobs. Same records as every other run.
import type { JobDef, RunDef, StepDef } from './data';
import { GITHUB_HOSTED } from './fleet';

/** The machine id of a job that runs on an EC2 instance crsp starts (never part of the machine list). */
export const AWS_MACHINE = 'aws';

const st = (
  name: string,
  secs: number,
  log: readonly string[] = [],
  fail = false,
): StepDef => ({
  name,
  secs,
  log,
  ...(fail ? { fail: true } : {}),
});
const ok = (mid: number): StepDef[] => [
  st('Set up job', 2, ['Current runner version: 2.330.0']),
  st('Run actions/checkout@v5', 4, ['Fetching the repository']),
  st('Run tests', mid, ['Running 214 tests', '214 passed']),
  st('Complete job', 2, ['Cleaning up orphan processes']),
];
const bad = (name: string, lines: readonly string[]): StepDef[] => [
  st('Set up job', 2, ['Current runner version: 2.330.0']),
  st('Run actions/checkout@v5', 4, ['Fetching the repository']),
  st(name, 35, lines, true),
  st('Complete job', 2, ['Cleaning up orphan processes']),
];

const NEVER = 1_000_000;

interface Job extends Partial<JobDef> {
  id: number;
  runId: number;
  name: string;
}
const job = (j: Job): JobDef => ({
  queuedAt: -200,
  startAt: -190,
  machine: 'linuxsrv',
  labels: ['linux', 'x64'],
  runner: '',
  slot: 1,
  steps: ok(90),
  ...j,
});
const waiting = (j: Job, waitReason: string, waitWhy: string): JobDef =>
  job({ ...j, startAt: NEVER, waitReason, waitWhy });

interface Run extends Partial<RunDef> {
  id: number;
  number: number;
  title: string;
  repo: string;
  jobs: readonly number[];
}
const run = (r: Run): RunDef => ({
  branch: 'main',
  event: 'push',
  actor: 'luis-mc',
  attempt: 1,
  attempts: 1,
  workflow: 'CI',
  workflowFile: '.github/workflows/ci.yml',
  sha: 'a1c9e04',
  artifacts: [],
  ...r,
});
const pr = (n: number, title: string) => ({
  pr: { number: n, title },
  event: 'pull_request',
  ref: `ready PR #${n}`,
});

export const CRSP_RUNS: readonly RunDef[] = [
  run({
    id: 957001,
    number: 3120,
    title: 'Nightly model training',
    repo: 'luis-mc/moobable',
    event: 'schedule',
    sha: '5be0d17',
    jobs: [957101, 957102],
  }),
  run({
    id: 957002,
    number: 3121,
    title: 'Shader cache on the GPU',
    repo: 'luis-mc/moobable',
    branch: 'feat/shader-cache',
    sha: '9fd2a6c',
    ...pr(402, 'Shader cache on the GPU'),
    jobs: [957201, 957202],
  }),
  run({
    id: 957003,
    number: 88,
    title: 'Weekly dependency report',
    repo: 'luis-mc/lan-link',
    event: 'schedule',
    workflow: 'Report',
    workflowFile: '.github/workflows/report.yml',
    sha: '77aa012',
    jobs: [957301],
  }),
  run({
    id: 957004,
    number: 3122,
    title: 'Rename the settings keys',
    repo: 'luis-mc/moobable',
    branch: 'chore/keys',
    sha: 'c04bb91',
    ...pr(403, 'Rename the settings keys'),
    jobs: [957401, 957402],
    note: 'Cancelled before it started: a newer push replaced it.',
  }),
  run({
    id: 957005,
    number: 3119,
    title: 'New sync protocol',
    repo: 'luis-mc/lan-link',
    branch: 'feat/sync-v2',
    sha: 'e3310fa',
    ...pr(211, 'New sync protocol'),
    jobs: [957501, 957502, 957503, 957504],
  }),
  run({
    id: 957006,
    number: 3117,
    title: 'Fix the flaky upload test',
    repo: 'luis-mc/moobable',
    branch: 'fix/upload-retry',
    sha: 'd81f3b2',
    attempt: 2,
    attempts: 2,
    ...pr(399, 'Fix the flaky upload test'),
    jobs: [957601, 957602, 957603, 957604],
  }),
  run({
    id: 957007,
    number: 341,
    title: 'Publish the docs site',
    repo: 'luis-mc/shared-product-framework',
    workflow: 'Docs',
    workflowFile: '.github/workflows/docs.yml',
    actor: 'dependabot',
    sha: '1029cde',
    jobs: [957701],
  }),
];

export const CRSP_JOBS: readonly JobDef[] = [
  job({
    id: 957101,
    runId: 957001,
    name: 'train (aws)',
    machine: AWS_MACHINE,
    labels: ['linux', 'x64', 'gpu-aws'],
    runner: 'aws-i-07c2-pool-1',
    queuedAt: -150,
    startAt: -120,
    steps: ok(900),
  }),
  job({
    id: 957102,
    runId: 957001,
    name: 'evaluate',
    machine: 'linuxsrv',
    runner: 'linuxsrv-docker-3-r1298239101',
    queuedAt: -150,
    startAt: -140,
    steps: ok(700),
  }),
  waiting(
    {
      id: 957201,
      runId: 957002,
      name: 'GPU tests',
      machine: 'gameroompc',
      labels: ['linux', 'x64', 'cuda'],
      queuedAt: -420,
    },
    'no_runner_with_labels',
    'No runner online has the labels linux, x64, cuda. Add the label to a runner or change runs-on.',
  ),
  job({
    id: 957202,
    runId: 957002,
    name: 'lint',
    runner: 'linuxsrv-docker-1-r1298239042',
    queuedAt: -420,
    startAt: -410,
    steps: ok(40),
  }),
  waiting(
    {
      id: 957301,
      runId: 957003,
      name: 'report',
      machine: 'linuxsrv',
      labels: ['linux', 'x64'],
      queuedAt: -2400,
    },
    'schedule_stuck',
    'Schedule stuck: queued 40 min while Linux server has a free slot. GitHub has not offered the job to a runner.',
  ),
  job({
    id: 957401,
    runId: 957004,
    name: 'build',
    queuedAt: -300,
    startAt: -100,
    cancelAt: -240,
    machine: 'gameroompc',
  }),
  job({
    id: 957402,
    runId: 957004,
    name: 'test',
    queuedAt: -300,
    startAt: -100,
    cancelAt: -240,
    machine: 'gameroompc',
  }),
  job({
    id: 957501,
    runId: 957005,
    name: 'build (linux)',
    runner: 'linuxsrv-docker-2-r1298239077',
    queuedAt: -900,
    startAt: -890,
    steps: bad('Build', [
      '2027-01-02T07:38:11.412Z ##[error]src/sync/frame.rs:41:9: mismatched types: expected u32, found u64',
      '##[error]Process completed with exit code 101.',
    ]),
  }),
  job({
    id: 957502,
    runId: 957005,
    name: 'test (windows)',
    machine: 'winbuild',
    labels: ['windows', 'x64'],
    runner: 'winbuild-native-1-r1298239201',
    queuedAt: -900,
    startAt: -880,
    steps: bad('Run tests', [
      'test sync::reconnect ... FAILED',
      '##[error]assertion failed: left == right (3 != 2) at tests/reconnect.rs:88',
      '##[error]Process completed with exit code 1.',
    ]),
  }),
  job({
    id: 957503,
    runId: 957005,
    name: 'test (macos)',
    machine: 'macmini',
    labels: ['macos', 'arm64'],
    runner: 'macmini-tart-1-r1298239301',
    queuedAt: -900,
    startAt: -870,
    steps: bad('Run tests', ['##[error]The action timed out after 30 minutes.']),
    timedOut: true,
  }),
  job({
    id: 957504,
    runId: 957005,
    name: 'package',
    queuedAt: -900,
    startAt: -800,
    skipped: true,
    steps: [],
  }),
  job({
    id: 957601,
    runId: 957006,
    name: 'build',
    runner: 'linuxsrv-docker-1-r1298239042',
    queuedAt: -1800,
    startAt: -1790,
  }),
  job({
    id: 957602,
    runId: 957006,
    name: 'unit tests',
    runner: 'linuxsrv-docker-2-r1298239077',
    queuedAt: -1800,
    startAt: -1785,
  }),
  job({
    id: 957603,
    runId: 957006,
    name: 'upload test',
    runner: 'linuxsrv-docker-3-r1298239101',
    queuedAt: -130,
    startAt: -120,
    steps: ok(600),
  }),
  job({
    id: 957604,
    runId: 957006,
    name: 'release notes',
    machine: GITHUB_HOSTED,
    labels: ['ubuntu-latest'],
    runner: '',
    queuedAt: -1800,
    startAt: -1700,
    skipped: true,
    steps: [],
  }),
  job({
    id: 957701,
    runId: 957007,
    name: 'deploy docs',
    machine: GITHUB_HOSTED,
    labels: ['ubuntu-latest'],
    runner: 'GitHub Actions 1000004211',
    queuedAt: -60,
    startAt: -50,
    steps: ok(300),
  }),
];

/** The jobs of a re-run that were not run again: their result is the one of the attempt named. */
export const CARRIED: ReadonlyMap<number, number> = new Map([
  [957601, 1],
  [957602, 1],
]);
