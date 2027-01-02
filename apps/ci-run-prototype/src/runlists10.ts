// LOOK196 / LOOK212 (WP-M): the background feed of the demo: runs that run across the whole recording and the finished
// history before it. They are made here as ordinary run and job RECORDS (`RunDef` / `JobDef`, the same records as
// scenario.ts) on the same simulated clock: a history run ended at a negative second, a long run started before the
// recording and ends after it. `model.ts` puts them beside the scenario runs; every list and every page reads them
// from there (one model, `runAt` / `jobAt`), so a list row and the page it opens are the same record.
// Ids: run 8 000 000 + n, job 9 000 000 + n (n in the order below; the LOOK207 page ids stay valid). `legacyId` is the
// LOOK196 list id (`run-2731`, `r1-19`) that old addresses (`?run=`, `?job=`) still carry; the pages redirect it.
// Demo data only, the same on every reload.
import {
  GITHUB_HOSTED,
  MACHINES,
  runnerShort,
  type JobDef,
  type RunDef,
  type StepDef,
} from './data';
import { demoRand as rand, demoSeed as seedOf } from './fleet';

const RUN_BASE = 8_000_000;
const JOB_BASE = 9_000_000;

const REPO_OF = {
  moobable: 'luis-mc/moobable',
  pool: 'luis-mc/ci-runners-shared-pool',
  standards: 'luis-mc/dev-standards',
  home: 'luis-mc/home-automation',
  padevia: 'luis-mc/padevia',
  lan: 'luis-mc/lan-link',
  comics: 'luis-mc/comics-organizer',
  finance: 'luis-mc/personal-finances-management',
  spf: 'luis-mc/shared-product-framework',
} as const;

// ------------------------------------------------------------------------------------------ the generator

/** A job as the generator lays it out, in seconds from its run's start. */
interface GJob {
  key: string;
  name: string;
  machine: string;
  /** The runner's short name (`docker-3`), `ubuntu-latest` on GitHub-hosted. */
  runner: string;
  queueSec: number;
  startSec: number;
  /** The job's full length (a failed job: up to its failure). */
  durSec: number;
  fails?: boolean;
  /** Cancelled at this second of the run (in the queue when it is at or before `startSec`). */
  cutSec?: number;
}

interface GRun {
  key: string;
  number: number;
  workflow: string;
  repo: string;
  /** `ready PR #864`, `draft PR #865`, `push to main`, `tag v1.12.0`. */
  ref: string;
  /** Second of the clock the run started. */
  startT: number;
  jobs: GJob[];
}

/** A runner on a machine, by an index: `docker-3` on GameRoomPC. */
function runnerOn(machineId: string, i: number): string {
  if (machineId === GITHUB_HOSTED) return 'ubuntu-latest';
  const m = MACHINES.find((x) => x.id === machineId);
  const r = m?.runners[i % (m.runners.length || 1)];
  return r ? runnerShort(r.name, machineId) : 'pool-1';
}

interface Stage {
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

// LOOK212: the other repositories of the scenario get a finished history too, so every repository's last runs are
// records (no invented results).
const HOME: readonly Stage[] = [
  { jobs: [{ name: 'validate config', machine: 'rpi5', base: 60 }] },
];
const PADEVIA: readonly Stage[] = [
  { jobs: [{ name: 'lint', machine: 'gameroompc', base: 50 }] },
  {
    jobs: [
      { name: 'unit tests', machine: 'linuxsrv', base: 120 },
      { name: 'e2e (chromium)', machine: 'gameroompc', base: 240 },
    ],
  },
];
const LAN: readonly Stage[] = [
  {
    jobs: [
      { name: 'test (linux)', machine: 'linuxsrv', base: 90 },
      { name: 'build (windows)', machine: 'winbuild', base: 180 },
    ],
  },
];
const COMICS: readonly Stage[] = [
  { jobs: [{ name: 'swift build', machine: 'macmini', base: 150 }] },
  { jobs: [{ name: 'integration tests', machine: 'linuxsrv', base: 200 }] },
];
const FINANCE: readonly Stage[] = [
  {
    jobs: [
      { name: 'test', machine: 'linuxsrv', base: 140 },
      { name: 'typecheck', machine: 'gameroompc', base: 60 },
    ],
  },
  { jobs: [{ name: 'coverage gate', machine: 'linuxsrv', base: 30 }] },
];
const SPF: readonly Stage[] = [
  {
    jobs: [
      { name: 'build storybook', machine: 'linuxsrv', base: 110 },
      { name: 'unit tests', machine: 'gameroompc', base: 90 },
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

/** Lays the stages out on the run's axis: a stage is queued when the one before it ended, then each job waits. */
function layout(
  key: string,
  stages: readonly Stage[],
  r: () => number,
  fail?: { name: string; at: number },
): GJob[] {
  const out: GJob[] = [];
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
        key: `${key}-${n}`,
        name: j.name,
        machine: j.machine,
        runner: runnerOn(j.machine, n + Math.floor(r() * 5)),
        queueSec,
        startSec,
        durSec: failed ? Math.round(durSec * fail.at) : durSec,
        ...(failed ? { fails: true } : {}),
      });
      n += 1;
      stageEnd = Math.max(stageEnd, startSec + (out[out.length - 1] as GJob).durSec);
    }
    queue = stageEnd;
  }
  return out;
}

const endSec = (jobs: readonly GJob[]): number =>
  Math.max(
    ...jobs.map((j) =>
      j.cutSec !== undefined
        ? Math.min(j.cutSec, j.startSec + j.durSec)
        : j.startSec + j.durSec,
    ),
  );

/** A run cancelled at `cut`: jobs not yet queued are dropped, the others are cut there (in the queue or mid-step). */
const cancelAt = (jobs: readonly GJob[], cut: number): GJob[] =>
  jobs
    .filter((j) => j.queueSec < cut)
    .map((j) => (j.startSec + j.durSec > cut ? { ...j, cutSec: cut } : j));

// ---- Running across the recording: four runs whose last jobs end after it.

function runningRuns(): GRun[] {
  const r = rand(seedOf('runs10-live'));
  const a = layout('r1', MOOBABLE_BIG.slice(0, 3), r);
  const a2 = a.map((j, i) => (i >= a.length - 6 ? { ...j, durSec: 2400 } : j));
  const b = layout('r2', POOL.slice(0, 3), r, {
    name: 'go test (agent, windows)',
    at: 0.55,
  });
  const b2 = b.map((j) => (j.name.startsWith('e2e') ? { ...j, durSec: 2400 } : j));
  const c = layout('r3', STANDARDS, r);
  const c2 = c.map((j) =>
    j.name === 'link check'
      ? { ...j, startSec: j.queueSec + 600, durSec: 900 }
      : j.name === 'plugin tests'
        ? { ...j, durSec: 2400 }
        : j,
  );
  return [
    {
      key: 'run-2731',
      number: 2731,
      workflow: 'CI',
      repo: REPO_OF.moobable,
      ref: 'ready PR #866',
      startT: -610,
      jobs: a2,
    },
    {
      key: 'run-1894',
      number: 1894,
      workflow: 'CI',
      repo: REPO_OF.pool,
      ref: 'ready PR #864',
      startT: -430,
      jobs: b2,
    },
    {
      key: 'run-512',
      number: 512,
      workflow: 'Docs check',
      repo: REPO_OF.standards,
      ref: 'push to main',
      startT: -150,
      jobs: c2,
    },
    // LOOK209: a run whose two jobs wait for the one Mac mini the whole recording.
    {
      key: 'run-2732',
      number: 2732,
      workflow: 'CI',
      repo: REPO_OF.moobable,
      ref: 'draft PR #859',
      startT: -45,
      jobs: [
        {
          key: 'r4-0',
          name: 'build (macos, arm64)',
          machine: 'macmini',
          runner: runnerOn('macmini', 0),
          queueSec: 2,
          startSec: 100000,
          durSec: 340,
        },
        {
          key: 'r4-1',
          name: 'app smoke (macos)',
          machine: 'macmini',
          runner: runnerOn('macmini', 1),
          queueSec: 2,
          startSec: 100000,
          durSec: 180,
        },
      ],
    },
  ];
}

// ---- Finished: the history before the recording, newest first.

interface Workflow {
  repo: string;
  workflow: string;
  stages: readonly Stage[];
  refs: readonly string[];
  first: number;
}

const WORKFLOWS: readonly Workflow[] = [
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

const MORE_WORKFLOWS: readonly Workflow[] = [
  {
    repo: REPO_OF.home,
    workflow: 'Validate',
    stages: HOME,
    refs: ['ready PR #87', 'push to main'],
    first: 200,
  },
  {
    repo: REPO_OF.padevia,
    workflow: 'CI',
    stages: PADEVIA,
    refs: ['ready PR #50', 'push to main'],
    first: 88,
  },
  {
    repo: REPO_OF.lan,
    workflow: 'CI',
    stages: LAN,
    refs: ['ready PR #18', 'push to main'],
    first: 57,
  },
  {
    repo: REPO_OF.comics,
    workflow: 'CI',
    stages: COMICS,
    refs: ['ready PR #43', 'push to main'],
    first: 124,
  },
  {
    repo: REPO_OF.finance,
    workflow: 'CI',
    stages: FINANCE,
    refs: ['ready PR #31', 'push to main'],
    first: 50,
  },
  {
    repo: REPO_OF.spf,
    workflow: 'CI',
    stages: SPF,
    refs: ['ready PR #77', 'push to main'],
    first: 195,
  },
];

function pastRuns(
  workflows: readonly Workflow[],
  seed: string,
  count: number,
  firstEnd: number,
  keyOf: (i: number) => string,
): GRun[] {
  const r = rand(seedOf(seed));
  const counts = new Map<string, number>();
  const runs: GRun[] = [];
  // Newest first: each run ended a little before the one after it (a gap of 4 to 70 minutes).
  let endT = firstEnd;
  for (let i = 0; i < count; i += 1) {
    const w = workflows[Math.floor(r() * workflows.length)] as Workflow;
    const k = `${w.repo}/${w.workflow}`;
    const seen = counts.get(k) ?? 0;
    counts.set(k, seen + 1);
    const number = w.first + 20 - seen;
    const x = r();
    const failName = x < 0.22 ? ((w.stages[1] ?? w.stages[0])?.jobs[0]?.name ?? '') : '';
    let jobs = layout(
      keyOf(i),
      w.stages,
      r,
      failName ? { name: failName, at: 0.6 } : undefined,
    );
    if (!failName && x > 0.88)
      jobs = cancelAt(jobs, Math.round(endSec(jobs) * (0.45 + r() * 0.2)));
    if (failName) {
      // Jobs of later stages never start after a failure (needs): drop what was queued after the failed job ended.
      const failed = jobs.find((j) => j.name === failName) as GJob;
      const stop = failed.startSec + failed.durSec;
      jobs = jobs.filter((j) => j.queueSec < stop);
    }
    const run: GRun = {
      key: `run-${w.repo}-${number}`,
      number,
      workflow: w.workflow,
      repo: w.repo,
      ref: w.refs[Math.floor(r() * w.refs.length)] as string,
      startT: 0,
      jobs,
    };
    run.startT = endT - endSec(jobs);
    runs.push(run);
    endT = run.startT - (240 + Math.round(r() * 4000));
  }
  return runs;
}

// ------------------------------------------------------------------------------------------ titles

const PR_TITLES: Record<string, string> = {
  'luis-mc/moobable#866': 'Fix cache key on Windows',
  'luis-mc/moobable#861': 'Move image upload to a background queue',
  'luis-mc/moobable#859': 'Try Node 24 on the macOS jobs',
  'luis-mc/ci-runners-shared-pool#864': 'Runner pool: retry a lost job once',
  'luis-mc/ci-runners-shared-pool#862': 'Show queue wait on the Jobs list',
  'luis-mc/ci-runners-shared-pool#857': 'Agent: report disk use every minute',
  'luis-mc/dev-standards#131': 'Lint rule for plain words in docs',
  'luis-mc/dev-standards#129': 'Pin the docs checker to 2.32',
  'luis-mc/home-automation#87': 'Porch light follows sunset',
  'luis-mc/padevia#50': 'Bump vitest from 3.2 to 3.3',
  'luis-mc/lan-link#18': 'Retry discovery after sleep',
  'luis-mc/comics-organizer#43': 'Read series numbers from ComicInfo.xml',
  'luis-mc/personal-finances-management#31': 'Budget view by month',
  'luis-mc/shared-product-framework#77': 'Tokens: focus ring colour',
};
const PUSH_TITLES: Record<string, readonly string[]> = {
  'luis-mc/moobable': [
    'Merge pull request #858 from luis-mc/fix-login',
    'Bump vite to 7.2',
  ],
  'luis-mc/ci-runners-shared-pool': [
    'RELEASE-70: Cool Terminal themes',
    'Fix flaky agent test',
  ],
  'luis-mc/dev-standards': [
    'Docs: fix broken links in the guide',
    'Update the review checklist',
  ],
};

/** The run's display title (PR title, commit message or release tag). */
function titleOf(run: GRun): string {
  const pr = /PR #(\d+)/.exec(run.ref);
  if (pr) return PR_TITLES[`${run.repo}#${pr[1]}`] ?? `Pull request #${pr[1]}`;
  if (run.ref.startsWith('tag ')) return `Release ${run.ref.slice(4)}`;
  const push = PUSH_TITLES[run.repo];
  return push
    ? (push[run.number % push.length] as string)
    : `Merge to main #${run.number}`;
}

// ------------------------------------------------------------------------------------------ records

/** A short commit id that stays the same for the same run (FNV-1a of its key, 7 hex digits). */
function shaOf(key: string): string {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7);
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

const MAIN_LOG = (name: string): string[] => [
  `Run ${name}`,
  'compiling 214 files',
  'tests: 118 passed, 0 failed',
];

/** The steps of a generated job: set up, check out, install, the job's own command, clean up. */
function stepsFor(job: GJob, runner: string, sha: string): StepDef[] {
  const total = Math.max(5, job.durSec);
  const shares: readonly (readonly [string, number, readonly string[]])[] = [
    ['Set up job', 0.05, ['Current runner version: 2.330.0', `Runner name: ${runner}`]],
    [
      'Run actions/checkout@v5',
      0.08,
      ['Fetching the repository', `HEAD is now at ${sha}`],
    ],
    ['Install dependencies', 0.22, ['Lockfile is up to date', 'Packages are up to date']],
    [job.name, 0.55, MAIN_LOG(job.name)],
    ['Complete job', 0.1, ['Cleaning up orphan processes']],
  ];
  let used = 0;
  return shares.map(([name, share, log], i): StepDef => {
    const last = i === shares.length - 1;
    const secs = last
      ? Math.max(1, total - used)
      : Math.max(1, Math.round(total * share));
    used += secs;
    const main = i === 3;
    if (main && job.fails)
      return {
        name,
        secs,
        fail: true,
        log: [...log.slice(0, 2), 'Error: the command exited with code 1'],
      };
    return { name, secs, log };
  });
}

function records(groups: readonly GRun[]): { runs: RunDef[]; jobs: JobDef[] } {
  const runs: RunDef[] = [];
  const jobs: JobDef[] = [];
  groups.forEach((g, ri) => {
    const id = RUN_BASE + ri;
    const title = titleOf(g);
    const pr = /PR #(\d+)/.exec(g.ref);
    const tag = g.ref.startsWith('tag ') ? g.ref.slice(4) : undefined;
    const sha = shaOf(g.key);
    const ids: number[] = [];
    for (const j of g.jobs) {
      const jid = JOB_BASE + jobs.length;
      ids.push(jid);
      const m = MACHINES.find((x) => x.id === j.machine);
      const full = m?.runners.find((r) => runnerShort(r.name, j.machine) === j.runner);
      const runner = full?.name ?? j.runner;
      jobs.push({
        id: jid,
        name: j.name,
        runId: id,
        queuedAt: g.startT + j.queueSec,
        startAt: g.startT + j.startSec,
        machine: j.machine,
        labels: m ? m.labels : ['ubuntu-latest'],
        runner,
        slot: full ? full.slot : 1,
        ...(j.cutSec !== undefined ? { cancelAt: g.startT + j.cutSec } : {}),
        steps: stepsFor(j, runner, sha),
        legacyId: j.key,
      });
    }
    runs.push({
      id,
      number: g.number,
      title,
      repo: g.repo,
      ...(pr ? { pr: { number: Number(pr[1]), title } } : {}),
      branch: pr ? slug(title) : (tag ?? 'main'),
      event: pr ? 'pull_request' : 'push',
      actor: 'luis-mc',
      attempt: 1,
      attempts: 1,
      workflow: g.workflow,
      workflowFile: `.github/workflows/${slug(g.workflow)}.yml`,
      sha,
      jobs: ids,
      artifacts: [],
      ref: g.ref,
      legacyId: g.key,
      ...(g.jobs.some((j) => j.cutSec !== undefined)
        ? { note: 'Cancelled by a newer push to the same branch.' }
        : {}),
    });
  });
  return { runs, jobs };
}

const FEED = records([
  ...runningRuns(),
  ...pastRuns(WORKFLOWS, 'runs10-past', 20, -140, (i) => `p${i}`),
  ...pastRuns(MORE_WORKFLOWS, 'look212-past', 16, -400, (i) => `q${i}`),
]);

/** The feed's run and job records (model.ts joins them with the scenario's). */
export const FEED_RUNS: readonly RunDef[] = FEED.runs;
export const FEED_JOBS: readonly JobDef[] = FEED.jobs;
