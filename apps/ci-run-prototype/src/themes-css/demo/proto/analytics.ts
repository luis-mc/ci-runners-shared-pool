// LOOK270 (WP4): Analytics answered from the prototype's analyticsdata.ts (trends, waits, failures, savings,
// suggestions, run elsewhere). The range is the console's `days` (1, 7, 14, 30, 90) read as the prototype's RangeId.
import { JOBS, MACHINES, REPOS } from '../../../data';
import { RUN_RECS } from '../../../model';
import {
  elsewhere,
  failuresFor,
  money,
  repoTrends,
  savings,
  suggestions,
  waitByLabel,
  waitBySystem,
  dayLabels,
  rangeInfo,
  RATE,
} from '../../../analyticsdata';
import type { RangeId } from '../../../store';
import type { Mock } from '../fixtures';
import { isoOf, protoClock } from './clock';
import { apiJob, exact, jobsNow, repoId, type Schemas } from './build';

const RANGE_OF_DAYS: Record<number, RangeId> = {
  1: '24h',
  7: '7d',
  14: '14d',
  30: '30d',
  90: '90d',
};

function rangeOf(q: URLSearchParams): { id: RangeId; days: number } {
  const r = q.get('range');
  const d =
    r === 'today' || r === '1d'
      ? 1
      : r?.endsWith('d')
        ? Number(r.slice(0, -1))
        : Number(q.get('days') ?? 14);
  const id = RANGE_OF_DAYS[d] ?? '14d';
  return { id, days: rangeInfo(id).days };
}

const row = (key: string, minutes: number, money_: number): Schemas['SavingsRow'] => ({
  key,
  jobs: Math.max(1, Math.round(minutes / 6)),
  minutes,
  money: Math.round(money_ * 100) / 100,
  public_minutes: 0,
});

function savingsReport(q: URLSearchParams): Schemas['SavingsReport'] {
  const { id, days } = rangeOf(q);
  const s = savings(id);
  const byOs = new Map<string, Schemas['SavingsRow']>();
  for (const m of s.byMachine) {
    const os = MACHINES.find((x) => x.id === m.id)?.os ?? 'linux';
    const prev = byOs.get(os);
    byOs.set(os, row(os, (prev?.minutes ?? 0) + m.minutes, (prev?.money ?? 0) + m.saved));
  }
  const range = (days === 1 ? '1d' : `${days}d`) as Schemas['SavingsReport']['range'];
  return {
    range,
    from: isoOf(protoClock.t - days * 86400),
    to: isoOf(protoClock.t),
    total: row('total', s.totalMin, s.total),
    by_repository: s.byRepo.map((r) => row(r.repo, r.minutes, r.saved)),
    by_os: [...byOs.values()],
    by_machine: s.byMachine.map((m) => row(m.id, m.minutes, m.saved)),
    not_priced: 0,
    note: 'Prices are GitHub-hosted per-minute rates; self-hosted minutes would have cost this much on GitHub.',
    source_url:
      'https://docs.github.com/billing/managing-billing-for-github-actions/about-billing-for-github-actions',
    copied_on: '2026-11-20',
    rates_changed: false,
  };
}

function trends(q: URLSearchParams): Schemas['InsightTrends'] {
  const { id, days } = rangeOf(q);
  return {
    days,
    covered_days: days,
    repositories: repoTrends(id).map((t) => {
      const per = Math.max(1, Math.round(t.runs / Math.max(1, t.series.length)));
      const prev = t.series.slice(0, Math.max(1, Math.floor(t.series.length / 4)));
      return exact<Schemas['InsightTrendRepository']>({
        repository_id: repoId(t.repo),
        repository: t.repo,
        jobs: t.runs,
        median_seconds: t.now,
        previous_jobs: t.runs,
        previous_median_seconds: Math.round(
          prev.reduce((a, b) => a + b, 0) / prev.length,
        ),
        change_percent: t.change,
        flaky: t.flaky,
        points: t.series.map((s, i) => ({
          at: isoOf(
            protoClock.t - (t.series.length - 1 - i) * (id === '24h' ? 3600 : 86400),
          ),
          median_seconds: s,
          jobs: per,
        })),
      });
    }),
  };
}

const stats = (total: number, p50: number, p90: number): Schemas['DurationStats'] => ({
  total_seconds: total,
  p50_seconds: p50,
  p90_seconds: p90,
  p95_seconds: p90,
  known: 1,
});

function waits(q: URLSearchParams): Schemas['WaitSplit'] {
  const { id, days } = rangeOf(q);
  const group = q.get('group') ?? 'label';
  const rows: Schemas['WaitSplitRow'][] =
    group === 'os_arch'
      ? waitBySystem(protoClock.t, id).map((w) => ({
          key: w.label,
          jobs: w.waits,
          wait: stats(w.waits * Math.round(w.p90 / 2), Math.round(w.p90 / 2), w.p90),
          hold: stats(0, 0, 0),
          run: stats(w.waits * 300, 300, 540),
        }))
      : waitByLabel(protoClock.t, id).map((w) => ({
          key: w.labels,
          jobs: w.jobs,
          wait: stats(w.jobs * w.median, w.median, w.slow),
          hold: stats(0, 0, 0),
          run: stats(w.jobs * 300, 300, 540),
        }));
  return { days, group: 'label', hold_cap_seconds: 600, rows };
}

function suggestionList(q: URLSearchParams): Schemas['AnalyticsSuggestionList'] {
  const { id, days } = rangeOf(q);
  const list = suggestions(id);
  const items = list.map((s) =>
    exact<Schemas['AnalyticsSuggestion']>({
      id: s.id,
      kind:
        s.id === 'second-mac'
          ? 'second_machine'
          : s.id.startsWith('cache')
            ? 'cache'
            : 'other',
      title: s.title,
      why: s.why,
      target: { subject: s.setting },
      saving: { minutes_week: s.minutes },
      basis: {
        text: s.measured,
        jobs: 0,
        from: isoOf(protoClock.t - days * 86400),
        to: isoOf(protoClock.t),
      },
      confidence: s.confidence,
      apply: undefined,
      finding_id: undefined,
      state: { state: 'open' },
      first_seen: isoOf(protoClock.t - 20 * 86400),
      last_seen: isoOf(protoClock.t),
    }),
  );
  return {
    items,
    open_count: items.length,
    open_minutes_week: items.reduce((n, s) => n + s.saving.minutes_week, 0),
    enough_data: true,
    generated_at: isoOf(protoClock.t),
  };
}

function runElsewhere(q: URLSearchParams): Schemas['AnalyticsRunElsewhereList'] {
  const { id, days } = rangeOf(q);
  return {
    items: elsewhere(id).map((a) => ({
      repository: a.repo,
      job: a.job,
      ran_on: { kind: 'hosted', label: a.where, runs: 12, cost_week: a.cost },
      known: false,
      unknown_reason: 'no_history_on_pool',
      candidates: [],
    })),
    days,
    generated_at: isoOf(protoClock.t),
  };
}

export function installAnalytics(mock: Mock): void {
  const t = () => protoClock.t;
  mock
    .on('GET', '/api/v1/insights/failure-causes', (c: { query: URLSearchParams }) => {
      const { id, days } = rangeOf(c.query);
      const f = failuresFor(t(), id);
      return {
        days,
        covered_days: days,
        total: f.total,
        code: f.code,
        flaky: f.flaky,
        runner: f.runner,
        cancelled: f.cancel,
      };
    })
    .on('GET', '/api/v1/analytics/failure-causes', (c: { query: URLSearchParams }) => {
      const { id, days } = rangeOf(c.query);
      const f = failuresFor(t(), id);
      const share = (n: number) => (f.total ? n / f.total : 0);
      return {
        days,
        total_failed: f.total,
        causes: [
          {
            cause: 'code',
            jobs: f.code,
            share: share(f.code),
            reruns: { failed_rerun: 0, rerun_passed: 0 },
          },
          {
            cause: 'flaky',
            jobs: f.flaky,
            share: share(f.flaky),
            reruns: { failed_rerun: 0, rerun_passed: 0 },
          },
          {
            cause: 'runner',
            reruns: { failed_rerun: 0, rerun_passed: 0 },
            jobs: f.runner,
            share: share(f.runner),
            detail: [{ reason: 'runner_lost', jobs: Math.ceil(f.runner / 2) }],
          },
          {
            cause: 'cancelled',
            jobs: f.cancel,
            share: share(f.cancel),
            reruns: { failed_rerun: 0, rerun_passed: 0 },
          },
        ],
        by_repository: REPOS.slice(0, 5).map((r, i) => ({
          repository: r,
          code: Math.max(0, f.code - i * 2),
          flaky: i === 0 ? f.flaky : 0,
          runner: i === 1 ? f.runner : 0,
          cancelled: i === 2 ? f.cancel : 0,
        })),
        generated_at: isoOf(t()),
      } satisfies Schemas['AnalyticsFailureCauses'];
    })
    .on('GET', '/api/v1/savings', (c: { query: URLSearchParams }) =>
      savingsReport(c.query),
    )
    .on('GET', '/api/v1/insights/trends', (c: { query: URLSearchParams }) =>
      trends(c.query),
    )
    .on('GET', '/api/v1/insights/waits', (c: { query: URLSearchParams }) =>
      waits(c.query),
    )
    .on('GET', '/api/v1/analytics/suggestions', (c: { query: URLSearchParams }) =>
      suggestionList(c.query),
    )
    .on('GET', '/api/v1/analytics/run-elsewhere', (c: { query: URLSearchParams }) =>
      runElsewhere(c.query),
    )
    .on('GET', '/api/v1/compare', (c: { query: URLSearchParams }) => {
      const { days } = rangeOf(c.query);
      const repo = c.query.get('repository') ?? REPOS[0] ?? '';
      const ids = new Set(RUN_RECS.filter((r) => r.repo === repo).flatMap((r) => r.jobs));
      const names = [
        ...new Set(JOBS.filter((j) => ids.has(j.id) && !j.skipped).map((j) => j.name)),
      ].slice(0, 8);
      const rows = names.map((job, i) => {
        const run = 120 + i * 45;
        const stat = (m: number, q: number) => ({
          count: 20 + i,
          median_seconds: m,
          p95_seconds: Math.round(m * 1.6),
          ...(q ? {} : {}),
        });
        return {
          job,
          crsp: { queue: stat(8 + i * 3, 0), run: stat(run, 0) },
          hosted: { queue: stat(15 + i * 6, 0), run: stat(Math.round(run * 1.7), 0) },
          minutes_saved: Math.round(((run * 0.7 + 7) * (20 + i)) / 60),
          cost_avoided_usd: Math.round((0.4 + i * 0.35) * 100) / 100,
        };
      });
      return {
        repository: repo,
        days,
        since: isoOf(protoClock.t - days * 86400),
        excluded: false,
        rows,
        unmatched_jobs: 3,
        total_minutes_saved: rows.reduce((n, r) => n + r.minutes_saved, 0),
        total_cost_avoided_usd:
          Math.round(rows.reduce((n, r) => n + r.cost_avoided_usd, 0) * 100) / 100,
      } satisfies Schemas['SpeedComparison'];
    })
    .on(
      'GET',
      '/api/v1/savings/rates',
      () =>
        ({
          source_url:
            'https://docs.github.com/billing/managing-billing-for-github-actions/about-billing-for-github-actions',
          copied_on: '2026-11-20',
          changed: false,
          rates: [
            { os: 'linux', size: 'standard', per_minute: RATE.linux ?? 0.008 },
            { os: 'windows', size: 'standard', per_minute: RATE.win ?? 0.016 },
            { os: 'macos', size: 'standard', per_minute: RATE.macos ?? 0.08 },
          ],
          machine_sizes: {},
        }) satisfies Schemas['SavingsRates'],
    )
    .on('GET', '/api/v1/insights/findings', (c: { query: URLSearchParams }) => {
      const { id } = rangeOf(c.query);
      const items = suggestions(id).map((s, i) => ({
        id: i + 1,
        kind: s.id,
        scope: 'pool' as const,
        subject: s.setting,
        area: 'pool' as const,
        title: s.title,
        fix: s.steps.join(' '),
        evidence: { measured: s.measured },
        minutes_saved_week: s.minutes,
        first_seen: isoOf(protoClock.t - 20 * 86400),
        last_seen: isoOf(protoClock.t),
      }));
      return { items, total: items.length } satisfies Schemas['InsightFindingList'];
    })
    .on(
      'GET',
      '/api/v1/insights/tests',
      () =>
        ({
          items: [],
          total: 0,
          reports_found: false,
        }) satisfies Schemas['TestInsightList'],
    )
    .on(
      'GET',
      '/api/v1/insights/guardrails',
      () => ({ items: [] }) satisfies Schemas['GuardrailStatusList'],
    )
    .on('GET', '/api/v1/insights/workflow-failures', (c: { query: URLSearchParams }) => {
      const { days } = rangeOf(c.query);
      return {
        days,
        covered_days: days,
        items: [],
      } satisfies Schemas['WorkflowFailures'];
    })
    // The Insights page reads the busiest repositories here; without it "groups" is read as the job id of /jobs/:id.
    .on('GET', '/api/v1/jobs/groups', (c: { query: URLSearchParams }) => {
      const by = c.query.get('by') ?? 'repository';
      const rows = new Map<string, Schemas['Job'][]>();
      for (const j of jobsNow(protoClock.t).map(apiJob)) {
        const key =
          by === 'machine'
            ? (j.machine_id ?? '')
            : by === 'runner'
              ? (j.runner?.name ?? '')
              : j.repository;
        if (!key) continue;
        rows.set(key, [...(rows.get(key) ?? []), j]);
      }
      return {
        items: [...rows.entries()].map(([name, js]) => ({
          name,
          filter: `${by}=${name}`,
          running: js.filter((j) => j.state === 'running').length,
          queued: js.filter((j) => j.state === 'queued').length,
          done: js.filter((j) => j.state === 'done').length,
          failed: js.filter((j) => j.result === 'failure').length,
          wait_p50: 20,
          wait_p90: 60,
          run_p50: 270,
          run_p90: 330,
          trend: [250, 260, 270, 280],
        })),
      };
    })
    .on('GET', '/api/v1/jobs/stats', (c: { query: URLSearchParams }) => {
      const { id, days } = rangeOf(c.query);
      const labels = dayLabels(id, days);
      const trend = repoTrends(id);
      return {
        days: labels.map((_, i) => {
          const base =
            trend.reduce((n, r) => n + (r.series[i] ?? 0), 0) / Math.max(1, trend.length);
          return {
            day: new Date(protoClock.now() - (labels.length - 1 - i) * 86400000)
              .toISOString()
              .slice(0, 10),
            jobs: 20 + ((i * 7) % 15),
            failed: i % 4,
            wait_p50: 10 + (i % 5) * 4,
            wait_p90: 40 + (i % 5) * 20,
            run_p50: Math.round(base / 2),
            run_p90: Math.round(base),
          };
        }),
        hours: Array.from({ length: 5 * 10 }, (_, k) => ({
          weekday: 1 + Math.floor(k / 10),
          hour: 8 + (k % 10),
          count: 2 + ((k * 3) % 9),
        })),
        forecast_points: [],
      } satisfies Schemas['JobStats'];
    })
    .on('GET', '/api/v1/insights/summary', () => {
      const s = suggestionList(new URLSearchParams());
      return {
        open: s.open_count,
        minutes_saved_week: s.open_minutes_week,
        enough_data: true,
      };
    })
    .on('GET', '/api/v1/insights/elsewhere', (c: { query: URLSearchParams }) => {
      const { id, days } = rangeOf(c.query);
      const items = elsewhere(id).map((a) => ({
        repository: a.repo,
        job_name: a.job,
        runner_name: a.where,
        runner_labels: ['ubuntu-latest'],
        took_seconds: 240,
        result: 'success' as const,
        why: a.why,
        cost_usd: a.cost,
      }));
      return {
        days,
        covered_days: days,
        items,
        total_cost_usd: Math.round(items.reduce((n, i) => n + i.cost_usd, 0) * 100) / 100,
      } satisfies Schemas['ElsewhereReport'];
    });
  void money;
  void dayLabels;
}
