// LOOK215: the demo data of Analytics (was analytics6.tsx, LOOK122 D167); the screens are analytics215.tsx.
// LOOK122: Analytics, round 2 (D167). One page answers "slower? waiting why? runner or code?". ONE range control sits at
// the top (default 14 days); it is shared state (store.range), so every number and chart on Analytics and on each
// sub-page (Suggestions, Savings, Compare, Charts, Run elsewhere) follows it at once. All data is generated from the
// pool's own repos and machines; it is demo data and is the same on every reload.
import { JOBS, MACHINES, REPOS, RUNS, jobAt, repoShort } from './data';
import { jobSecs, median, p90, rand, seedOf } from './pages5';
import { RANGES, type RangeId } from './store';

// ---------------------------------------------------------------------------------------------------------------
// The range

export const rangeInfo = (id: RangeId) =>
  RANGES.find((r) => r.id === id) ?? (RANGES[2] as (typeof RANGES)[number]);
/** How much more or less history than the 14 days the demo numbers were drawn for. */
export const scaleOf = (id: RangeId) => rangeInfo(id).days / 14;
export const scaled = (n: number, id: RangeId) =>
  Math.max(1, Math.round(n * scaleOf(id)));
export const money = (n: number) => `$${n.toFixed(2)}`;

// ---------------------------------------------------------------------------------------------------------------
// Data for the range

export interface RepoTrend {
  repo: string;
  series: number[];
  now: number;
  change: number;
  flaky: number;
  runs: number;
}

const DRIFT: Record<string, number> = {
  moobable: 0.22,
  padevia: 0.09,
  'comics-organizer': -0.12,
  'personal-finances-management': 0.04,
};

export function repoTrends(range: RangeId): RepoTrend[] {
  const info = rangeInfo(range);
  const n = range === '24h' ? 24 : info.days;
  return REPOS.map((repo) => {
    const secs = JOBS.filter(
      (j) => !j.skipped && j.steps.length && JOB_REPO.get(j.id) === repo,
    ).map(jobSecs);
    const base = Math.max(60, Math.max(...secs, 60));
    const r = rand(seedOf(repo + range));
    const d0 = DRIFT[repoShort(repo)] ?? (rand(seedOf(repo))() - 0.5) * 0.06;
    const d = d0 * Math.min(1.6, Math.sqrt(info.days / 14));
    const series = Array.from({ length: n }, (_, i) =>
      Math.round(base * (1 - d + (d * 2 * i) / Math.max(1, n - 1)) * (0.94 + r() * 0.12)),
    );
    const q = Math.max(1, Math.floor(n / 4));
    const first = median(series.slice(0, q));
    const last = median(series.slice(-q));
    return {
      repo,
      series,
      now: last,
      change: Math.round(((last - first) / first) * 100),
      flaky:
        repoShort(repo) === 'personal-finances-management'
          ? scaled(2, range)
          : repoShort(repo) === 'moobable'
            ? scaled(1, range)
            : 0,
      runs: scaled(20 + Math.round(rand(seedOf(repo))() * 60), range),
    };
  }).sort((a, b) => b.change - a.change);
}

export const JOB_REPO = new Map(
  RUNS.flatMap((r) => r.jobs.map((id) => [id, r.repo] as const)),
);

export interface OsWait {
  key: string;
  label: string;
  p90: number;
  waits: number;
  note: string;
}

export function waitBySystem(t: number, range: RangeId): OsWait[] {
  const groups = [
    {
      key: 'macos',
      label: 'macOS arm64',
      ids: ['macmini'],
      history: 170,
      note: (n: number) => `one Mac mini, ${n} slots`,
    },
    {
      key: 'win',
      label: 'Windows x64',
      ids: ['gameroompc', 'winbuild'],
      history: 35,
      note: (n: number) => `2 machines, ${n} slots`,
    },
    {
      key: 'linux',
      label: 'Linux x64',
      ids: ['linuxsrv', 'gameroompc'],
      history: 9,
      note: (n: number) => `2 machines, ${n} slots`,
    },
    {
      key: 'arm',
      label: 'Linux arm64',
      ids: ['rpi5'],
      history: 55,
      note: (n: number) => `one Raspberry Pi, ${n} slots`,
    },
  ];
  return groups
    .map((g) => {
      const r = rand(seedOf(g.key + range));
      const hist = Array.from(
        { length: Math.max(8, Math.round(60 * scaleOf(range))) },
        () => Math.round(g.history * (0.2 + r() * 1.6)),
      );
      const live = JOBS.filter(
        (j) => g.ids.includes(j.machine) && j.startAt <= t && j.runner,
      ).map((j) => j.startAt - j.queuedAt);
      const slots = MACHINES.filter((m) => g.ids.includes(m.id)).reduce(
        (n, m) => n + m.slots,
        0,
      );
      return {
        key: g.key,
        label: g.label,
        p90: p90([...hist, ...live]),
        waits: hist.length + live.length,
        note: g.note(slots),
      };
    })
    .sort((a, b) => b.p90 - a.p90);
}

export function failuresFor(t: number, range: RangeId) {
  const live = JOBS.map((d) => jobAt(d, t)).filter((j) => j.state === 'failed');
  const runner =
    scaled(3, range) + live.filter((j) => /runner/.test(j.def.failHint ?? '')).length;
  const flaky =
    scaled(5, range) +
    live.filter((j) => /time zone|flaky/.test(j.def.failHint ?? '')).length;
  const code = scaled(14, range);
  const cancel = scaled(6, range);
  return { runner, flaky, code, cancel, total: runner + flaky + code + cancel };
}

export const RATE: Record<string, number> = {
  macos: 0.08,
  win: 0.016,
  linux: 0.008,
  arm: 0.005,
};

export function savings(range: RangeId) {
  const f = scaleOf(range);
  const byMachine = MACHINES.map((m) => {
    const r = rand(seedOf(m.id));
    const jobsPerDay = Math.round(8 + r() * 30);
    const jobs = Math.max(1, Math.round(jobsPerDay * rangeInfo(range).days));
    const minutes = Math.round(jobs * (4 + r() * 6));
    const rate =
      m.os === 'macos'
        ? RATE.macos
        : m.os === 'windows'
          ? RATE.win
          : m.arch === 'arm64'
            ? RATE.arm
            : RATE.linux;
    return { id: m.id, name: m.name, jobs, minutes, saved: minutes * (rate as number) };
  });
  const totalMin = byMachine.reduce((n, m) => n + m.minutes, 0);
  const total = byMachine.reduce((n, m) => n + m.saved, 0);
  const byRepo = REPOS.map((repo) => {
    const r = rand(seedOf(repo + 'sav'));
    const share = 0.05 + r() * 0.2;
    return { repo, minutes: Math.round(totalMin * share), saved: total * share };
  }).sort((a, b) => b.saved - a.saved);
  return { byMachine, byRepo, totalMin, total, f };
}

export function dayLabels(
  range: RangeId,
  count = rangeInfo(range).days,
  ahead = 0,
): string[] {
  if (range === '24h')
    return Array.from(
      { length: 24 },
      (_, i) => `${String((8 + i + 1) % 24).padStart(2, '0')}:00`,
    );
  return Array.from({ length: count + ahead }, (_, i) => {
    const d = new Date(2026, 11, 4 - (count - 1 - i));
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  });
}

export interface LabelWait {
  labels: string;
  jobs: number;
  median: number;
  slow: number;
}

/** Waits by the label set a job asked for (`self-hosted, linux, x64`): the console's table, folded here. */
export function waitByLabel(t: number, range: RangeId): LabelWait[] {
  const sets = [
    { labels: 'linux, x64', base: 9, n: 120 },
    { labels: 'windows, x64', base: 35, n: 64 },
    { labels: 'linux, arm64', base: 55, n: 21 },
    { labels: 'macos, arm64, tart', base: 170, n: 38 },
    { labels: 'linux, x64, gpu', base: 12, n: 6 },
  ];
  return sets
    .map((s) => {
      const r = rand(seedOf(`${s.labels}${range}`));
      const waits = Array.from({ length: scaled(s.n, range) }, () =>
        Math.round(s.base * (0.2 + r() * 1.6)),
      );
      const live = JOBS.filter(
        (j) => s.labels.startsWith(j.labels.join(', ')) && j.startAt <= t && j.runner,
      ).map((j) => j.startAt - j.queuedAt);
      const all = [...waits, ...live];
      return { labels: s.labels, jobs: all.length, median: median(all), slow: p90(all) };
    })
    .sort((a, b) => b.slow - a.slow);
}

// ---------------------------------------------------------------------------------------------------------------
// Analytics

// ---------------------------------------------------------------------------------------------------------------
// Suggestions

export interface Suggestion {
  id: string;
  title: string;
  why: string;
  minutes: number;
  /** How sure crsp is, as a word on the row. */
  confidence: 'high' | 'medium' | 'low';
  /** The setting that changes, and its value now and after (the review before Apply). */
  setting: string;
  now: string;
  after: string;
  /** What was measured, in a sentence. */
  measured: string;
  steps: string[];
  firstSeen: string;
  lastSeen: string;
  apply?: { label: string; text: string };
  to?: { to: string; label: string };
  code?: string;
}

export function suggestions(range: RangeId): Suggestion[] {
  const f = scaleOf(range);
  const list: Suggestion[] = [
    {
      id: 'second-mac',
      confidence: 'high',
      setting: 'Machines in the pool (macOS)',
      now: '1 Mac mini, 2 VMs at a time',
      after: '2 Macs, 4 VMs at a time',
      measured:
        'In the range, 38 macOS jobs waited a median 2 min 50 s; the slow end was 7 min.',
      steps: [
        'Open Setup > Add a machine and pick macOS.',
        'Run the one install command it shows on the new Mac.',
        'crsp makes the Tart runners; waiting jobs move over within a minute.',
      ],
      firstSeen: '2 Nov',
      lastSeen: 'today',
      title: 'Add a second Mac',
      why: 'macOS jobs wait longest; one Mac mini runs 2 VMs at a time.',
      minutes: Math.round(310 * f),
      to: { to: '/pool/configuration/machines/add', label: 'Add a machine' },
    },
    {
      id: 'cache-node',
      confidence: 'high',
      setting: 'Cache for moobable build',
      now: 'off',
      after: 'on, node_modules, 6 GB budget',
      measured:
        'Each moobable build ran Install dependencies for a median 2 min 40 s with the same lockfile on 31 of 34 runs.',
      steps: [
        'Review below shows the setting.',
        'Apply turns the cache on for this job only.',
        'The next run fills it; the one after reads it.',
      ],
      firstSeen: '19 Nov',
      lastSeen: 'today',
      title: 'Cache node_modules for moobable build',
      why: 'Every run installs the same packages: 2 min 40 s each time.',
      minutes: Math.round(190 * f),
      apply: { label: 'Turn the cache on', text: 'cache for moobable build' },
    },
    {
      id: 'lint-linux',
      confidence: 'medium',
      setting: 'Where lint jobs run',
      now: 'Windows build box (3 slots)',
      after: 'Linux server (6 slots)',
      measured:
        'Lint jobs waited a median 48 s on the Windows build box while the Linux server had free slots 82% of that time.',
      steps: [
        'Review below shows the runs-on line.',
        'Apply changes runs-on in the workflow with a pull request, or you edit it.',
        'Lint starts on Linux from the next run.',
      ],
      firstSeen: '24 Nov',
      lastSeen: 'yesterday',
      title: 'Run lint jobs on the Linux server, not the Windows build box',
      why: 'Lint needs no Windows; the build box has 3 slots and a queue.',
      minutes: Math.round(120 * f),
      apply: { label: 'Move lint to Linux', text: 'moved lint jobs to Linux server' },
      code: 'runs-on: [self-hosted, crsp-pool, linux, x64]',
    },
    {
      id: 'cpu-70',
      confidence: 'medium',
      setting: 'CPU jobs may use on Raspberry Pi 5',
      now: '60%',
      after: '70%',
      measured:
        'Raspberry Pi 5 jobs waited for CPU on 17 starts while it sat at 48% on average.',
      steps: [
        'Review below shows the limit.',
        'Apply changes it at once for new jobs.',
        'Jobs already running keep their share.',
      ],
      firstSeen: '28 Nov',
      lastSeen: 'today',
      title: 'Let jobs use 70% of the Raspberry Pi CPU, not 60%',
      why: 'Its jobs wait for CPU while it sits at 48%.',
      minutes: Math.round(55 * f),
      apply: {
        label: 'Raise it to 70%',
        text: 'raised the Raspberry Pi CPU limit to 70%',
      },
    },
    {
      id: 'tz-test',
      confidence: 'low',
      setting: 'Test src/import/dates.test.ts',
      now: 'fails in UTC+13, one re-run each time',
      after: 'fixed time in the test',
      measured: '5 re-runs in the range, each 2 min 10 s, all from the same test.',
      steps: [
        'Open the test file.',
        'Fix the clock in the test with the line below.',
        'Push; crsp stops listing it when it passes 20 runs in a row.',
      ],
      firstSeen: '30 Nov',
      lastSeen: 'today',
      title: 'Make dates.test.ts time-zone safe',
      why: 'It fails only in UTC+13 and costs a re-run each time.',
      minutes: Math.round(25 * f),
      code: 'vi.useFakeTimers({ now: new Date("2026-12-31T12:00:00Z") })',
    },
  ];
  return list.sort((a, b) => b.minutes - a.minutes);
}

// ---------------------------------------------------------------------------------------------------------------
// Savings

// ---------------------------------------------------------------------------------------------------------------
// Run elsewhere

export interface Away {
  id: string;
  repo: string;
  job: string;
  where: string;
  why: 'labels' | 'cloud' | 'new';
  cost: number;
}

export function elsewhere(range: RangeId): Away[] {
  const r = rand(seedOf('away' + range));
  const base: Omit<Away, 'id' | 'cost'>[] = [
    {
      repo: 'luis-mc/lan-link',
      job: 'build (ubuntu-latest)',
      where: 'GitHub-hosted ubuntu-latest',
      why: 'labels',
    },
    {
      repo: 'luis-mc/comics-organizer',
      job: 'e2e',
      where: 'GitHub-hosted ubuntu-latest',
      why: 'labels',
    },
    {
      repo: 'luis-mc/moobable',
      job: 'release (macOS)',
      where: 'GitHub-hosted macos-14',
      why: 'cloud',
    },
    {
      repo: 'luis-mc/padevia',
      job: 'test',
      where: 'GitHub-hosted windows-latest',
      why: 'labels',
    },
    {
      repo: 'luis-mc/home-automation',
      job: 'lint',
      where: 'GitHub-hosted ubuntu-latest',
      why: 'new',
    },
    {
      repo: 'luis-mc/dev-standards',
      job: 'docs check',
      where: 'GitHub-hosted ubuntu-latest',
      why: 'labels',
    },
  ];
  const keep = Math.max(2, Math.min(base.length, scaled(4, range)));
  return base.slice(0, keep).map((b, i) => ({
    ...b,
    id: `${b.repo}${b.job}`,
    cost: Math.round(r() * 400 * scaleOf(range) + 40 * (i + 1)) / 100,
  }));
}

export const WHY: Record<Away['why'], string> = {
  labels: 'Its runs-on has no crsp label, so GitHub gave the job to its own runner.',
  cloud: 'It waited over 10 minutes and Cloud overflow sent it to GitHub-hosted runners.',
  new: 'The repository is not on the pool yet.',
};
