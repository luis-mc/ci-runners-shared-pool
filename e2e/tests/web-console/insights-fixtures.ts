// The insights API and the machine load, for the screens of Analytics (LOOK65): the screens call them through the generated client.
import type { Mock } from './fixtures';

export const at = (min: number) => new Date(Date.now() + min * 60_000).toISOString();

const finding = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  kind: 'workflow.timeout',
  scope: 'repo',
  repository_id: 7,
  repository: 'octo/app',
  area: 'workflows',
  title: `Split the e2e job into ${id} shards`,
  fix: 'Change .github/workflows/ci.yml: shard e2e.',
  evidence: {},
  minutes_saved_week: 40 * id,
  first_seen: at(-3000),
  last_seen: at(-5),
  ...over,
});

const stats = (n: number) => ({
  total_seconds: n * 60,
  p50_seconds: n * 30,
  p95_seconds: n * 90,
});

export const insightsApi = (mock: Mock): Mock =>
  mock
    .on('GET', '/api/v1/insights/findings', {
      items: [finding(1, { action_kind: 'machine_slots' }), finding(2)],
      total: 2,
    })
    .on('GET', '/api/v1/insights/summary', {
      open: 2,
      minutes_saved_week: 120,
      enough_data: true,
    })
    .on('GET', '/api/v1/insights/digests', { items: [] })
    // Cloud overflow (LOOK190): the wait and the targets of the one settings record.
    .on('GET', '/api/v1/settings', {
      overflow_after_minutes: 10,
      overflow_targets: [],
      overflow_usage: [],
    })
    // Run failures and Run elsewhere (LOOK183): the pages of Analytics fed by their own endpoints.
    .on('GET', '/api/v1/insights/workflow-failures', {
      days: 14,
      covered_days: 14,
      items: [
        {
          repository: 'octo/app',
          workflow: 'ci',
          runs: 10,
          failed: 5,
          flaky: 2,
          latest_failed_run_id: 8141,
        },
      ],
      flake_trend: [{ day: '2026-11-18', value: 0.4 }],
    })
    .on('GET', '/api/v1/insights/elsewhere', {
      days: 14,
      covered_days: 14,
      total_cost_usd: 4.2,
      items: [
        {
          repository: 'octo/app',
          job_name: 'build',
          runner_name: 'ubuntu-latest',
          runner_labels: ['ubuntu-latest'],
          took_seconds: 120,
          result: 'success',
          why: 'labels',
          cost_usd: 4.2,
        },
      ],
    })
    .on('GET', '/api/v1/jobs/stats', { days: [], hours: [], forecast_points: [] })
    .on('GET', '/api/v1/jobs/groups', { items: [] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0, stale: { stale: false } })
    .on('GET', '/api/v1/insights/waits', {
      days: 7,
      group: 'job_key',
      hold_cap_seconds: 120,
      rows: [
        { key: 'octo/app build', jobs: 4, wait: stats(2), hold: stats(1), run: stats(3) },
      ],
    })
    .on('GET', '/api/v1/insights/trends', {
      days: 14,
      covered_days: 14,
      repositories: [
        {
          repository_id: 1,
          repository: 'octo/app',
          jobs: 10,
          median_seconds: 260,
          previous_jobs: 10,
          previous_median_seconds: 230,
          change_percent: 13,
          flaky: 1,
          points: Array.from({ length: 32 }, (_, i) => ({
            at: at(-i),
            median_seconds: 200 + i,
            jobs: 1,
          })),
        },
      ],
    })
    .on('GET', '/api/v1/insights/failure-causes', {
      days: 14,
      covered_days: 14,
      total: 6,
      code: 3,
      flaky: 1,
      runner: 1,
      cancelled: 1,
    })
    .on('GET', '/api/v1/insights/timeline', {
      from: at(-360),
      to: at(0),
      lanes: [
        {
          runner_name: 'crsp-linux-1',
          origin: 'crsp',
          machine_name: 'build-1',
          segments: [
            {
              kind: 'job',
              start: at(-50),
              end: at(-30),
              repository: 'octo/app',
              job_ident: 'build',
            },
            { kind: 'idle', start: at(-30), end: at(-20) },
          ],
        },
      ],
    })
    .on(
      'GET',
      '/api/v1/insights/findings/:id',
      finding(1, { action_kind: 'machine_slots' }),
    )
    .on('POST', '/api/v1/insights/findings/:id/plans', {
      id: 'plan-1',
      finding_id: 1,
      action_kind: 'machine_slots',
      state: 'draft',
      changes: [
        {
          target: 'm1',
          target_name: 'build-1',
          field: 'job_slots',
          from: 4,
          to: 5,
          words: 'Raise the job slots of build-1 from 4 to 5.',
        },
      ],
      results: [],
      estimate: 'p95 wait from about 9 to about 3 min',
      created_at: at(0),
    })
    .on('GET', '/api/v1/insights/pool-sizing', {
      days: 7,
      method: 'Allen-Cunneen with Sakasegawa',
      label_sets: [
        {
          labels: ['self-hosted', 'linux'],
          slots: 4,
          utilisation: 0.91,
          jobs_per_hour: 18,
          p50_wait_seconds: 240,
          p95_wait_seconds: 540,
          estimates: [
            {
              extra_slots: 1,
              p95_wait_seconds: 180,
              mean_wait_seconds: 60,
              utilisation: 0.73,
            },
          ],
          p95_wait_by_day: [{ day: at(-1440).slice(0, 10), value: 540 }],
        },
      ],
    })
    .on('GET', '/api/v1/insights/tests', {
      items: [
        {
          test_id: 't1',
          name: 'handles case 1',
          repository: 'octo/app',
          job_idents: ['ci.yml / test'],
          kind: 'unit',
          runs: 40,
          failures: 4,
          p50_ms: 900,
          p95_ms: 12_100,
          over_limit_seconds: 10,
          last_seen: at(-60),
        },
      ],
      total: 1,
      reports_found: true,
    })
    .on('GET', '/api/v1/insights/guardrails', {
      items: [
        {
          repository_id: 7,
          repository: 'octo/app',
          guardrails: ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7'].map((g, i) => ({
            guardrail: g,
            state: i === 0 ? 'break' : 'pass',
            ...(i === 0 ? { count: 3 } : {}),
            source: 'guard_report',
            reported_at: at(-1440),
          })),
          known_count_by_day: [{ day: at(-1440).slice(0, 10), value: 9 }],
        },
      ],
    })
    .on('GET', '/api/v1/runs/:id/savings', {
      savings: [
        {
          minutes: 4,
          words:
            'The run would end 4 min sooner if build started as soon as it was queued.',
          job: 'build',
          change: 'no_wait',
        },
      ],
      waste: [],
    })
    .on('GET', '/api/v1/repositories/:id/workflow-checks', {
      checked_at: at(-60),
      items: [
        {
          workflow: 'ci.yml',
          check_id: 'workflow.timeout',
          job: 'test',
          status: 'fail',
          line: 12,
          detail: 'The job has no timeout-minutes.',
        },
      ],
    })
    .on('GET', '/api/v1/machines/:id/load', {
      items: [
        { at: at(-60), cpu_pct: 20, memory_pct: 30 },
        { at: at(-30), cpu_pct: 55, memory_pct: 40 },
      ],
    });
