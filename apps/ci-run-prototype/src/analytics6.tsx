// LOOK122: Analytics, round 2 (D167). One page answers "slower? waiting why? runner or code?". ONE range control sits at
// the top (default 14 days); it is shared state (store.range), so every number and chart on Analytics and on each
// sub-page (Suggestions, Savings, Compare, Charts, Run elsewhere) follows it at once. All data is generated from the
// pool's own repos and machines; it is demo data and is the same on every reload.
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BarList,
  Button,
  CodeBlock,
  Disclosure,
  ExportButton,
  Heatmap,
  LinkButton,
  Message,
  Page,
  PageHeader,
  Pane,
  SelectField,
  Segmented,
  StatReadout,
  StatTile,
  Status,
  Steps,
  Table,
  TrendChart,
  type BarItem,
  type Column,
  type Series,
} from '@crsp/ui';
import {
  JOBS,
  MACHINES,
  REPOS,
  RUNS,
  clock,
  dur,
  jobAt,
  machineLoadAt,
  machineStateAt,
  repoShort,
} from './data';
import { demoValue } from './demo';
import { HISTORY_PATH } from './history6';
import { GuardrailsPane, TestsPane } from './tests6';
import { Live, jobSecs, median, p90, rand, seedOf, repoPath, runsOnLine } from './pages5';
import { useSim } from './sim';
import {
  applySuggestion,
  hideSuggestion,
  RANGES,
  setRange,
  showSuggestion,
  useStore,
  type RangeId,
} from './store';
import { Crumbs, RowList, TrendBars } from './ui6';

// ---------------------------------------------------------------------------------------------------------------
// The range

const rangeInfo = (id: RangeId) =>
  RANGES.find((r) => r.id === id) ?? (RANGES[2] as (typeof RANGES)[number]);
/** How much more or less history than the 14 days the demo numbers were drawn for. */
const scaleOf = (id: RangeId) => rangeInfo(id).days / 14;
const scaled = (n: number, id: RangeId) => Math.max(1, Math.round(n * scaleOf(id)));
const money = (n: number) => `$${n.toFixed(2)}`;

function RangeBar() {
  const { range } = useStore();
  return (
    <div className="p-range">
      <Segmented<RangeId>
        label="Range for all of Analytics"
        allLabel={null}
        value={range}
        onChange={(v) => v && setRange(v)}
        options={RANGES.map((r) => ({ value: r.id, label: r.label }))}
      />
      <span className="p-sub">
        Every number and chart on Analytics and its pages follows this range.
      </span>
    </div>
  );
}

function Head({ title, lead, trail }: { title: string; lead: string; trail?: boolean }) {
  return (
    <>
      {trail ? (
        <Crumbs trail={[{ to: '/analytics', label: 'Analytics' }]} here={title} />
      ) : null}
      <PageHeader title={title} lead={lead} />
      <RangeBar />
    </>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Data for the range

interface RepoTrend {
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

function repoTrends(range: RangeId): RepoTrend[] {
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

const JOB_REPO = new Map(RUNS.flatMap((r) => r.jobs.map((id) => [id, r.repo] as const)));

interface OsWait {
  key: string;
  label: string;
  p90: number;
  waits: number;
  note: string;
}

function waitBySystem(t: number, range: RangeId): OsWait[] {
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

function failuresFor(t: number, range: RangeId) {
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

const RATE: Record<string, number> = {
  macos: 0.08,
  win: 0.016,
  linux: 0.008,
  arm: 0.005,
};

function savings(range: RangeId) {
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

function dayLabels(range: RangeId, count = rangeInfo(range).days, ahead = 0): string[] {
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

interface LabelWait {
  labels: string;
  jobs: number;
  median: number;
  slow: number;
}

/** Waits by the label set a job asked for (`self-hosted, linux, x64`): the console's table, folded here. */
function waitByLabel(t: number, range: RangeId): LabelWait[] {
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
const labelCols: Column<LabelWait>[] = [
  {
    id: 'labels',
    header: 'Labels asked for',
    grow: 2,
    cell: (r) => <code>{r.labels}</code>,
  },
  { id: 'jobs', header: 'Jobs', cell: (r) => String(r.jobs), sort: (r) => r.jobs },
  {
    id: 'median',
    header: 'Median wait',
    cell: (r) => dur(r.median),
    sort: (r) => r.median,
  },
  { id: 'slow', header: 'Slow end', cell: (r) => dur(r.slow), sort: (r) => r.slow },
];

// ---------------------------------------------------------------------------------------------------------------
// Analytics

export function AnalyticsScreen() {
  const { t } = useSim();
  const { range } = useStore();
  const info = rangeInfo(range);
  const trends = repoTrends(range);
  const waits = waitBySystem(t, range);
  const fails = failuresFor(t, range);
  const worst = trends[0] as RepoTrend;
  const slow = waits[0] as OsWait;
  const moved = trends.filter((r) => Math.abs(r.change) >= 5 || r.flaky > 0).slice(0, 4);
  const sugg = suggestions(range);
  const sav = savings(range);
  const waitItems: BarItem[] = waits.map((w) => ({
    key: w.key,
    label: `${w.label} (${w.note})`,
    value: w.p90,
    text: `slow end ${dur(w.p90)}`,
    linkName: `Jobs for ${w.label}`,
    to: `${HISTORY_PATH}?q=label:${w.key === 'macos' ? 'macos' : w.key === 'win' ? 'windows' : w.key === 'arm' ? 'arm64' : 'linux'}`,
  }));
  const causes: BarItem[] = [
    {
      key: 'code',
      label: 'The code (a test or build step failed)',
      value: fails.code,
      text: `${fails.code} jobs`,
      linkName: 'Failed jobs caused by code',
      to: `${HISTORY_PATH}?result=failed`,
    },
    {
      key: 'flaky',
      label: 'A flaky test (passed when re-run)',
      value: fails.flaky,
      text: `${fails.flaky} jobs`,
      linkName: 'Flaky failures',
      to: `${HISTORY_PATH}?result=failed&q=dates`,
    },
    {
      key: 'runner',
      label: 'The runner or machine, not the code',
      value: fails.runner,
      text: `${fails.runner} jobs`,
      linkName: 'Failures caused by the runner',
      to: '/doctor',
    },
    {
      key: 'cancel',
      label: 'Cancelled by a newer push',
      value: fails.cancel,
      text: `${fails.cancel} jobs`,
      linkName: 'Cancelled jobs',
      to: `${HISTORY_PATH}?result=cancelled`,
    },
  ];
  const totalJobs = scaled(260, range);
  const failedJobs = fails.total - fails.cancel;
  const pass = Math.round((1 - failedJobs / totalJobs) * 100);
  const takers = MACHINES.filter((m) => machineStateAt(m, t) === 'online');
  const slotsAll = takers.reduce((n, m) => n + m.runners.length, 0);
  const slotsBusy = takers.reduce((n, m) => n + machineLoadAt(m, t).busy, 0);
  const busyPct = slotsAll ? Math.round((slotsBusy / slotsAll) * 100) : 0;
  const byLabel = waitByLabel(t, range);
  return (
    <Page>
      <Head
        title="Analytics"
        lead={`${info.words[0]?.toUpperCase()}${info.words.slice(1)}. Slower? ${repoShort(worst.repo)} is ${worst.change}% ${worst.change >= 0 ? 'slower' : 'faster'}. Waiting why? ${slow.label} jobs wait longest. Runner or code? ${fails.runner} of ${fails.total} failures were the runner.`}
      />
      <Live
        text={`Today's numbers include every job up to ${clock(t)}; they move as jobs finish.`}
      />
      <StatReadout>
        <StatTile
          glyph
          label="Pass rate"
          value={String(pass)}
          unit="%"
          tone={pass >= 90 ? 'ok' : 'warn'}
          to={`${HISTORY_PATH}?result=failed`}
          linkName="See the failed jobs"
          note={`${failedJobs} of ${totalJobs} jobs failed in ${info.words}`}
        />
        <StatTile
          glyph
          label="Pool busy"
          value={String(busyPct)}
          unit="%"
          tone={busyPct >= 85 ? 'warn' : 'ok'}
          to="/pool/now"
          linkName="Open Now"
          note={`${slotsBusy} of ${slotsAll} runners busy now on ${takers.length} machines`}
        />
      </StatReadout>
      <div className="p-three">
        <Pane title="Slower?" count={moved.length}>
          <ul className="p-plain">
            {moved.map((r) => (
              <li key={r.repo} className="p-trend">
                <span className="p-trend__head">
                  <Link className="ds-link p-trend__name" to={repoPath(r.repo)}>
                    {repoShort(r.repo)}
                  </Link>
                  <Status
                    kind={r.change > 8 ? 'waiting' : 'ok'}
                    word={
                      r.change > 0
                        ? `${r.change}% slower`
                        : r.change < 0
                          ? `${-r.change}% faster`
                          : 'same'
                    }
                  />
                </span>
                <span className="p-sub">
                  median {dur(r.now)}
                  {r.flaky ? `, ${r.flaky} flaky` : ''}
                </span>
                <span className="p-trend__spark">
                  <TrendBars
                    label={`${repoShort(r.repo)} run time over ${info.words}`}
                    values={r.series}
                    tone={r.change > 8 ? 'needs' : 'ok'}
                  />
                </span>
              </li>
            ))}
          </ul>
          <p className="p-fold-line">
            {trends.length - moved.length} more stayed within 5%. All repositories:{' '}
            <Link className="ds-link" to="/analytics/compare">
              Compare
            </Link>
            .
          </p>
        </Pane>
        <Pane title="Waiting why?" count={waits.length}>
          <BarList
            label={`Slow end of the wait by system, ${info.words}`}
            items={waitItems}
          />
          <p className="p-fold-line">
            {slow.label}: {slow.note}.{' '}
            {slow.key === 'macos'
              ? 'A second Mac would cut the wait most.'
              : 'More slots would cut the wait.'}
          </p>
          <Disclosure summary={`Waits by runner label: ${byLabel.length} sets`}>
            <Table
              caption="Waits by runner label"
              columns={labelCols}
              rows={byLabel}
              rowKey={(r) => r.labels}
              oneLine
            />
          </Disclosure>
        </Pane>
        <Pane title="Runner or code?" count={fails.total}>
          <BarList label={`Failed jobs by cause, ${info.words}`} items={causes} />
          <p className="p-fold-line">
            {fails.runner} failures were the runner.{' '}
            <Link className="ds-link" to="/doctor">
              Open Doctor
            </Link>
            .
          </p>
        </Pane>
      </div>
      <TestsPane />
      <GuardrailsPane />
      <Pane title="More analytics" count={6}>
        <RowList
          items={[
            {
              key: 's',
              title: 'Suggestions',
              line: `${sugg.length} changes would save about ${sugg.reduce((n, x) => n + x.minutes, 0)} minutes in ${info.words}`,
              to: '/analytics/suggestions',
            },
            {
              key: 'v',
              title: 'Savings',
              line: `${money(sav.total)} and ${sav.totalMin} minutes against GitHub-hosted runners`,
              to: '/analytics/savings',
            },
            {
              key: 'c',
              title: 'Compare',
              line: "One repository's jobs on crsp and on GitHub-hosted runners",
              to: '/analytics/compare',
            },
            {
              key: 'h',
              title: 'Charts',
              line: 'CPU, memory, jobs and waits per day, busiest hours, forecast',
              to: '/analytics/charts',
            },
            {
              key: 'e',
              title: 'Run elsewhere',
              line: `${elsewhere(range).length} jobs ran on another runner instead of the pool`,
              to: '/analytics/elsewhere',
            },
            {
              key: 'f',
              title: 'Run failures',
              line: 'Which workflows fail most, and how many failures are flaky',
              to: '/analytics/failures',
            },
          ]}
        />
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Suggestions

interface Suggestion {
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
      to: { to: '/setup/pool/machines/add', label: 'Add a machine' },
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

function Review({ x }: { x: Suggestion }) {
  const st = useStore();
  const busy = Boolean(st.busy[x.id]);
  return (
    <div>
      <ul className="p-plain">
        <li>
          <b>What changes:</b> {x.setting}
        </li>
        <li>
          <b>Now:</b> {x.now}
        </li>
        <li>
          <b>After:</b> {x.after}
        </li>
        <li>
          <b>Who decides:</b> you. crsp changes nothing until you press Apply.
        </li>
      </ul>
      {x.code ? <CodeBlock label={`Change for ${x.title}`} text={x.code} /> : null}
      {x.apply ? (
        <p className="p-fold-line">
          <Button
            kind="primary"
            busy={busy}
            busyLabel="Applying"
            onPress={() => x.apply && applySuggestion(x.id, x.apply.text)}
          >
            {`Apply: ${x.apply.label}`}
          </Button>
        </p>
      ) : null}
    </div>
  );
}

function SuggestionRow({ x, i, words }: { x: Suggestion; i: number; words: string }) {
  const st = useStore();
  const applied = Boolean(st.applied[x.id]);
  const asked = demoValue('review') === x.id;
  return (
    <li className="p-prob">
      <div className="p-row">
        <span className="p-row__main">
          <Status
            kind={applied ? 'ok' : 'info'}
            word={applied ? 'applied' : `#${i + 1}`}
          />{' '}
          <b>{x.title}</b>
          <span className="p-sub">
            {x.why} Saves about {x.minutes} minutes in {words}. Confidence: {x.confidence}
            .
          </span>
        </span>
        <span className="p-row__act">
          {x.to ? <LinkButton to={x.to.to}>{x.to.label}</LinkButton> : null}
          <Link className="ds-link" to={`/analytics/suggestions/${x.id}`}>
            Details
          </Link>
        </span>
      </div>
      {x.apply && !applied ? (
        <details className="ds-details" open={asked}>
          <summary>Review before applying: {x.apply.label}</summary>
          <Review x={x} />
        </details>
      ) : null}
    </li>
  );
}

export function SuggestionsScreen() {
  const s = useStore();
  const info = rangeInfo(s.range);
  const all = suggestions(s.range);
  const list = all.filter((x) => !s.hidden[x.id]);
  const hidden = all.filter((x) => s.hidden[x.id]);
  const open = list.filter((x) => !s.applied[x.id]);
  return (
    <Page>
      <Head
        title="Suggestions"
        lead={`Changes that would save the most minutes, ranked, from ${info.words}. ${open.length} still open. crsp changes nothing until you review it and press Apply.`}
        trail
      />
      <Pane title="Ranked" count={list.length}>
        <ul className="p-plain">
          {list.map((x, i) => (
            <SuggestionRow key={x.id} x={x} i={i} words={info.words} />
          ))}
        </ul>
      </Pane>
      {hidden.length ? (
        <Pane
          title="Hidden for 7 days"
          count={hidden.length}
          fold={{ summary: hidden.map((x) => x.title).join('; ') }}
        >
          <ul className="p-plain">
            {hidden.map((x) => (
              <li key={x.id}>
                {x.title}{' '}
                <Button onPress={() => showSuggestion(x.id)}>Show it again</Button>
              </li>
            ))}
          </ul>
        </Pane>
      ) : null}
    </Page>
  );
}

/** The page for one suggestion: what was measured, the steps, the estimate, first and last seen, Hide 7 days. */
export function SuggestionScreen() {
  const { id } = useParams();
  const s = useStore();
  const info = rangeInfo(s.range);
  const x = suggestions(s.range).find((v) => v.id === id);
  if (!x)
    return (
      <Page>
        <Crumbs
          trail={[
            { to: '/analytics', label: 'Analytics' },
            { to: '/analytics/suggestions', label: 'Suggestions' },
          ]}
          here="Not found"
        />
        <PageHeader
          title="No such suggestion"
          lead="It may have been applied or removed."
        />
      </Page>
    );
  const applied = Boolean(s.applied[x.id]);
  const hidden = Boolean(s.hidden[x.id]);
  return (
    <Page>
      <Crumbs
        trail={[
          { to: '/analytics', label: 'Analytics' },
          { to: '/analytics/suggestions', label: 'Suggestions' },
        ]}
        here={x.title}
      />
      <PageHeader
        title={x.title}
        lead={`Saves about ${x.minutes} minutes in ${info.words}. Confidence: ${x.confidence}. First seen ${x.firstSeen}, last seen ${x.lastSeen}.`}
      />
      {applied ? (
        <Message tone="done">
          Applied. crsp watches the next runs to check the saving.
        </Message>
      ) : null}
      {hidden ? (
        <Message tone="note">
          Hidden for 7 days. It comes back on its own, or{' '}
          <Button onPress={() => showSuggestion(x.id)}>show it now</Button>.
        </Message>
      ) : null}
      <Pane title="What was measured">
        <p className="p-fold-line">{x.measured}</p>
        <p className="p-fold-line">{x.why}</p>
      </Pane>
      <Pane title="Steps" count={x.steps.length}>
        <Steps label={`Steps for ${x.title}`} steps={x.steps} />
      </Pane>
      {x.apply && !applied ? (
        <Pane title="Review before applying" tone="needs">
          <Review x={x} />
        </Pane>
      ) : null}
      {x.to ? (
        <p className="p-fold-line">
          <LinkButton to={x.to.to}>{x.to.label}</LinkButton>
        </p>
      ) : null}
      {!hidden && !applied ? (
        <Pane title="Not now">
          <p className="p-fold-line">
            Hide this suggestion for 7 days. It comes back if it still holds.
          </p>
          <Button onPress={() => hideSuggestion(x.id, x.title)}>Hide for 7 days</Button>
        </Pane>
      ) : null}
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Savings

export function SavingsScreen() {
  const { range } = useStore();
  const info = rangeInfo(range);
  const sav = savings(range);
  type M = (typeof sav.byMachine)[number];
  type R = (typeof sav.byRepo)[number];
  const mc: Column<M>[] = [
    { id: 'm', header: 'Machine', cell: (r) => r.name },
    { id: 'j', header: 'Jobs', cell: (r) => String(r.jobs) },
    { id: 'min', header: 'Minutes', cell: (r) => String(r.minutes) },
    { id: 's', header: 'Saved', cell: (r) => money(r.saved) },
  ];
  const rc: Column<R>[] = [
    {
      id: 'r',
      header: 'Repository',
      cell: (r) => (
        <Link className="ds-link" to={repoPath(r.repo)}>
          {repoShort(r.repo)}
        </Link>
      ),
    },
    { id: 'min', header: 'Minutes', cell: (r) => String(r.minutes) },
    { id: 's', header: 'Saved', cell: (r) => money(r.saved) },
  ];
  return (
    <Page>
      <Head
        title="Savings"
        lead={`Against GitHub-hosted runners, ${info.words}: ${money(sav.total)} and ${sav.totalMin} minutes of billed time.`}
        trail
      />
      <StatReadout>
        <StatTile
          glyph
          label="Saved"
          value={money(sav.total)}
          tone="money"
          note={info.words}
        />
        <StatTile
          glyph
          label="Minutes run on your machines"
          value={String(sav.totalMin)}
          unit="min"
          tone="time"
        />
        <StatTile
          glyph
          label="Jobs"
          value={String(sav.byMachine.reduce((n, m) => n + m.jobs, 0))}
          tone="info"
        />
      </StatReadout>
      <div className="p-two">
        <Pane title="By repository" count={sav.byRepo.length}>
          <Table<R>
            caption="Savings by repository"
            columns={rc}
            rows={sav.byRepo}
            rowKey={(r) => r.repo}
          />
        </Pane>
        <Pane title="By machine" count={sav.byMachine.length}>
          <Table<M>
            caption="Savings by machine"
            columns={mc}
            rows={sav.byMachine}
            rowKey={(r) => r.id}
          />
          <p className="p-fold-line">
            Rates used: Linux $0.008, Windows $0.016, macOS $0.08 a minute.
          </p>
        </Pane>
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Compare

export function CompareScreen() {
  const { range } = useStore();
  const info = rangeInfo(range);
  const trends = repoTrends(range);
  const [repo, setRepo] = useState<string>((trends[0] as RepoTrend).repo);
  const tr = trends.find((x) => x.repo === repo) as RepoTrend;
  const names = [
    ...new Set(
      JOBS.filter((j) => !j.skipped && JOB_REPO.get(j.id) === repo).map((j) => j.name),
    ),
  ].slice(0, 6);
  const rows = names.map((name, i) => {
    const d = JOBS.find((j) => j.name === name && JOB_REPO.get(j.id) === repo);
    const secs = d ? jobSecs(d) : 60;
    const os =
      d?.machine === 'macmini' ? 'macos' : d?.machine === 'winbuild' ? 'win' : 'linux';
    const hosted = Math.round(
      secs * (os === 'macos' ? 1.1 : os === 'win' ? 1.7 : 1.5) + 8,
    );
    const runs = Math.max(1, Math.round(tr.runs * (1 - i * 0.1)));
    return {
      name,
      crsp: secs,
      hosted,
      runs,
      cost: (hosted / 60) * runs * (RATE[os] as number),
    };
  });
  type Row = (typeof rows)[number];
  const cols: Column<Row>[] = [
    { id: 'job', header: 'Job', cell: (r) => r.name },
    { id: 'crsp', header: 'On crsp', cell: (r) => dur(r.crsp) },
    { id: 'gh', header: 'GitHub-hosted', cell: (r) => dur(r.hosted) },
    { id: 'runs', header: 'Runs', cell: (r) => String(r.runs) },
    { id: 'cost', header: 'Would cost', cell: (r) => money(r.cost) },
  ];
  return (
    <Page>
      <Head
        title="Compare"
        lead={`${repoShort(repo)}: ${info.words}, its jobs on crsp and on GitHub-hosted runners.`}
        trail
      />
      <Pane title="Repository">
        <SelectField
          label="Repository"
          value={repo}
          onChange={setRepo}
          choices={trends.map((x) => ({ value: x.repo, label: repoShort(x.repo) }))}
        />
      </Pane>
      <div className="p-two">
        <Pane title="Run time">
          <p className="p-fold-line">
            Median {dur(tr.now)} on crsp; about {dur(Math.round(tr.now * 1.5))} on
            GitHub-hosted.{' '}
          </p>
          <p className="p-trend__spark">
            <TrendBars label={`${repoShort(repo)} run time`} values={tr.series} />
          </p>
          <p className="p-fold-line"></p>
          <p className="p-fold-line">
            Waiting for a runner: crsp {dur(18)} at the slow end; GitHub-hosted {dur(6)}.
            crsp costs {money(0)} a minute.
          </p>
        </Pane>
        <Pane title="By job" count={rows.length}>
          <Table<Row>
            caption={`Jobs of ${repoShort(repo)} on crsp and on GitHub-hosted runners`}
            columns={cols}
            rows={rows}
            rowKey={(r) => r.name}
          />
        </Pane>
      </div>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Charts

export function ChartsScreen() {
  const { range } = useStore();
  const info = rangeInfo(range);
  const n = range === '24h' ? 24 : info.days;
  const labels = dayLabels(range);
  const r = rand(seedOf('charts' + range));
  const jobs = labels.map((x, i) => ({
    x,
    y: Math.round(
      (range === '24h' ? 4 : 60) * (0.6 + r() * 0.8) * (1 + Math.sin(i / 2) * 0.2),
    ),
  }));
  const wait = labels.map((x) => ({ x, y: Math.round(10 + r() * 50) }));
  const cpu = labels.map((x, i) => ({
    x,
    y: Math.round(34 + Math.sin(i / 1.7) * 12 + r() * 8),
  }));
  const mem = labels.map((x, i) => ({
    x,
    y: Math.round(52 + Math.cos(i / 2.3) * 9 + r() * 6),
  }));
  const last = jobs[jobs.length - 1]?.y ?? 40;
  const ahead = range === '24h' ? 6 : 7;
  const fLabels = Array.from({ length: ahead }, (_, i) =>
    range === '24h'
      ? `${String((9 + n + i) % 24).padStart(2, '0')}:00`
      : new Date(2026, 11, 5 + i).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
        }),
  );
  const forecast = fLabels.map((x) => ({
    x,
    y: last,
    lo: Math.round(last * 0.8),
    hi: Math.round(last * 1.2),
  }));
  const hrs = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, di) => ({
    label: d,
    values: Array.from({ length: 24 }, (_, h) =>
      Math.round(
        Math.max(
          0,
          (di < 5 ? 1 : 0.35) * 10 * Math.exp(-((h - 14) ** 2) / 40) * (0.7 + r() * 0.6),
        ),
      ),
    ),
  }));
  const jobSeries: Series[] = [
    { id: 'jobs', label: 'Jobs', kind: 'column', points: jobs },
  ];
  const waitSeries: Series[] = [
    { id: 'wait', label: 'Slow end of the wait', points: wait },
  ];
  const loadSeries: Series[] = [
    { id: 'cpu', label: 'CPU', points: cpu },
    { id: 'mem', label: 'Memory', points: mem },
  ];
  const fSeries: Series[] = [{ id: 'f', label: 'Jobs, forecast', points: forecast }];
  const per = range === '24h' ? 'hour' : 'day';
  // Forecast against what happened: each day's forecast and the actual count; the aim is about 80% of days inside.
  const actual = labels.map((x, i) => ({ x, y: jobs[i]?.y ?? 0 }));
  const predicted = labels.map((x, i) => {
    const a = jobs[i]?.y ?? 0;
    return { x, y: Math.round(a * (0.78 + ((i * 7) % 11) / 25)) };
  });
  const inside = actual.filter(
    (a, i) => Math.abs(a.y - (predicted[i]?.y ?? 0)) <= a.y * 0.2,
  ).length;
  const hit = Math.round((inside / Math.max(1, actual.length)) * 100);
  const vsSeries: Series[] = [
    { id: 'actual', label: 'Actual jobs', kind: 'column', points: actual },
    { id: 'forecast', label: 'Forecast', points: predicted },
  ];
  // CPU per machine today, by hour.
  const hours = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);
  const cpuBy: Series[] = MACHINES.map((m) => {
    const rr = rand(seedOf(`cpu${m.id}`));
    return {
      id: m.id,
      label: m.name,
      points: hours.map((x, h) => ({
        x,
        y: Math.round(
          12 + Math.max(0, Math.sin((h - 7) / 3.8)) * 40 * (0.5 + rr() * 0.8),
        ),
      })),
    };
  });
  // Run time per day: the median of a run, by day.
  const runTime: Series[] = [
    {
      id: 'run',
      label: 'Median run time',
      points: labels.map((x, i) => ({
        x,
        y: Math.round(420 + Math.sin(i / 2.2) * 60 + r() * 40 + i * 2),
      })),
    },
  ];
  const csvOf = (): Blob => {
    const head = 'date,jobs,forecast,wait slow end s,cpu pct,memory pct,median run s';
    const lines = labels.map(
      (x, i) =>
        `${x},${jobs[i]?.y},${predicted[i]?.y},${wait[i]?.y},${cpu[i]?.y},${mem[i]?.y},${runTime[0]?.points[i]?.y}`,
    );
    return new Blob([[head, ...lines].join('\n')], { type: 'text/csv' });
  };
  return (
    <Page>
      <Head
        title="Charts"
        lead={`Jobs, waits and load per ${per} over ${info.words}, the busiest hours and what comes next.`}
        trail
      />
      <div className="p-two">
        <Pane title={`Jobs per ${per}`}>
          <TrendChart
            label={`Jobs per ${per}`}
            series={jobSeries}
            unit="count"
            emptyText="No jobs in this range."
          />
        </Pane>
        <Pane title={`Wait per ${per}, slow end`}>
          <TrendChart
            label={`Wait per ${per}`}
            series={waitSeries}
            unit="seconds"
            emptyText="No waits in this range."
          />
        </Pane>
        <Pane title="CPU and memory, pool average">
          <TrendChart
            label="CPU and memory"
            series={loadSeries}
            unit="percent"
            emptyText="No load data."
          />
        </Pane>
        <Pane title={`Forecast: next ${ahead} ${per}s`}>
          <TrendChart
            label="Jobs forecast with range"
            series={fSeries}
            unit="count"
            emptyText="Not enough history."
          />
        </Pane>
      </div>
      <Pane title="Forecast against what happened">
        <TrendChart
          label="Jobs, forecast against actual"
          series={vsSeries}
          unit="count"
          emptyText="Not enough history."
        />
        <p className="p-fold-line">
          {hit}% of the {per}s were within 20% of the forecast. The aim is about 80%.
        </p>
      </Pane>
      <div className="p-two">
        <Pane title="CPU per machine, today">
          <TrendChart
            label="CPU per machine today"
            series={cpuBy}
            unit="percent"
            emptyText="No load data."
          />
        </Pane>
        <Pane title={`Run time per ${per}`}>
          <TrendChart
            label={`Median run time per ${per}`}
            series={runTime}
            unit="seconds"
            emptyText="No runs in this range."
          />
        </Pane>
      </div>
      <Pane title="Export">
        <p className="p-fold-line">
          One line per {per}: jobs, forecast, wait, load and run time, for {info.words}.
        </p>
        <ExportButton
          what="daily summaries"
          label="Export as CSV"
          run={() => Promise.resolve({ blob: csvOf() })}
        />
      </Pane>
      <Pane
        title="Busiest hours"
        fold={{ summary: 'Jobs by weekday and hour of the day' }}
      >
        <Heatmap label="Jobs by weekday and hour" rows={hrs} unit="count" />
      </Pane>
    </Page>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Run elsewhere

interface Away {
  id: string;
  repo: string;
  job: string;
  where: string;
  why: 'labels' | 'cloud' | 'new';
  cost: number;
}

function elsewhere(range: RangeId): Away[] {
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

const WHY: Record<Away['why'], string> = {
  labels: 'Its runs-on has no crsp label, so GitHub gave the job to its own runner.',
  cloud: 'It waited over 10 minutes and Cloud overflow sent it to GitHub-hosted runners.',
  new: 'The repository is not on the pool yet.',
};

export function ElsewhereScreen() {
  const { range } = useStore();
  const info = rangeInfo(range);
  const list = elsewhere(range);
  const total = list.reduce((n, x) => n + x.cost, 0);
  return (
    <Page>
      <Head
        title="Run elsewhere"
        lead={`${list.length} jobs ran on another runner instead of the pool in ${info.words}. That cost ${money(total)}.`}
        trail
      />
      <Pane title="Jobs that left the pool" count={list.length}>
        <ul className="p-plain">
          {list.map((x) => (
            <li key={x.id} className="p-prob">
              <div className="p-row">
                <span className="p-row__main">
                  <Status kind="waiting" word="elsewhere" /> <b>{x.job}</b> of{' '}
                  <Link className="ds-link" to={repoPath(x.repo)}>
                    {repoShort(x.repo)}
                  </Link>
                  <span className="p-sub">
                    Ran on {x.where}, {money(x.cost)}. {WHY[x.why]}
                  </span>
                </span>
              </div>
              <details className="ds-details">
                <summary>
                  {x.why === 'cloud' ? 'Keep it on the pool' : 'Move it to the pool'}
                </summary>
                {x.why === 'cloud' ? (
                  <p className="p-fold-line">
                    Turn Cloud overflow off, or add capacity.{' '}
                    <Link className="ds-link" to="/settings/cloud">
                      Change Cloud overflow
                    </Link>
                    .
                  </p>
                ) : (
                  <CodeBlock
                    label={`runs-on for ${x.job}`}
                    text={runsOnLine(['crsp-pool', 'linux', 'x64'])}
                  />
                )}
              </details>
            </li>
          ))}
        </ul>
      </Pane>
    </Page>
  );
}

export type { ReactNode };
export { Message };
