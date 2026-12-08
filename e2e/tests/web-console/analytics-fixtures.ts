// CRSP746: the mocked controller for the Analytics pages of the console (prototype LOOK215): findings in the three
// states, the jobs stats with a forecast, the savings, the compare read, the waits by system and by label, the causes
// and the jobs that ran elsewhere. Every read an Analytics page makes has an answer here, so a page shows full data.
import { insightsJobs, signedIn } from './fixtures';
import { at, insightsApi } from './insights-fixtures';

const day = (back: number) =>
  new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);

const base = {
  kind: 'workflow.timeout',
  scope: 'repo',
  repository_id: 7,
  repository: 'octo/app',
  area: 'workflows',
  evidence: { slots: 4 },
  fix: 'Change .github/workflows/ci.yml: shard e2e.',
  first_seen: at(-3000),
  last_seen: at(-5),
};

const stat = (n: number) => ({
  total_seconds: n * 60,
  p50_seconds: n * 30,
  p90_seconds: n * 90,
  known: 12,
});

/** The findings answer by `state`: open (default), hidden for 7 days, resolved (applied). */
const findings = (c: { query: URLSearchParams }) => {
  const state = c.query.get('state');
  if (state === 'hidden')
    return {
      items: [
        {
          ...base,
          id: 3,
          title: 'Cache the node_modules folder',
          minutes_saved_week: 15,
          dismissed_until: at(60 * 24 * 5),
        },
      ],
      total: 1,
    };
  if (state === 'resolved')
    return {
      items: [
        {
          ...base,
          id: 4,
          title: 'Add a slot to build-1',
          minutes_saved_week: 20,
          resolved_at: at(-600),
        },
      ],
      total: 1,
    };
  return {
    items: [
      {
        ...base,
        id: 1,
        title: 'Split the e2e job into 1 shards',
        minutes_saved_week: 40,
        action_kind: 'machine_slots',
      },
      { ...base, id: 2, title: 'Cache the build output', minutes_saved_week: 25 },
    ],
    total: 2,
  };
};

const side = (n: number, median: number, p95: number) => ({
  queue: { count: n, median_seconds: 1, p95_seconds: p95 },
  run: { count: n, median_seconds: median, p95_seconds: median },
});

/** The compare read of one repository (Analytics > Compare), shared with the screen checks of ux-routes. */
export const compareRead = (c: { query: URLSearchParams }) => ({
  repository: c.query.get('repository') ?? 'octo/app',
  days: Number(c.query.get('days') ?? 14),
  since: at(-20_000),
  excluded: false,
  rows: [
    {
      job: 'build',
      crsp: side(8, 130, 20),
      hosted: side(8, 260, 60),
      minutes_saved: 17,
      cost_avoided_usd: 1.25,
    },
    {
      job: 'test',
      crsp: side(8, 300, 25),
      hosted: side(8, 420, 70),
      minutes_saved: 16,
      cost_avoided_usd: 0.9,
    },
  ],
  unmatched_jobs: 0,
  total_minutes_saved: 33,
  total_cost_avoided_usd: 2.15,
});

export const analyticsApi = () =>
  insightsJobs(insightsApi(signedIn()))
    .on('GET', '/api/v1/insights/findings', findings)
    .on('GET', '/api/v1/jobs/stats', {
      days: Array.from({ length: 14 }, (_, i) => ({
        day: day(13 - i),
        jobs: 5 + (i % 4),
        failed: i % 5 === 0 ? 1 : 0,
        wait_p50: 60,
        wait_p90: 300 + i * 20,
        run_p50: 300 + i * 5,
        run_p90: 600,
        cpu_pct: 40 + i,
        mem_pct: 55 + (i % 6),
        jobs_forecast: 5 + (i % 3),
      })),
      hours: [
        { weekday: 1, hour: 9, count: 6 },
        { weekday: 2, hour: 14, count: 9 },
        { weekday: 4, hour: 11, count: 4 },
      ],
      forecast_points: [],
      forecast_next: Array.from({ length: 7 }, (_, i) => ({
        day: day(-(i + 1)),
        jobs: 6 + (i % 3),
        lo: 4,
        hi: 9,
      })),
    })
    .on('GET', '/api/v1/jobs', { items: [], total: 3, stale: { stale: false } })
    .on('GET', '/api/v1/insights/waits', (c: { query: URLSearchParams }) => {
      const keys =
        c.query.get('group') === 'os_arch'
          ? ['linux-x64', 'windows-x64']
          : ['crsp-e2e-7f3a', 'crsp-build-c4a7'];
      return {
        days: 14,
        group: c.query.get('group') ?? 'label',
        hold_cap_seconds: 120,
        rows: keys.map((key, i) => ({
          key,
          jobs: 12,
          wait: stat(2 + i * 3),
          hold: stat(1),
          run: stat(3),
        })),
      };
    })
    .on('GET', '/api/v1/savings/rates', {
      source_url: '',
      copied_on: '2026-11-15',
      changed: false,
      machine_sizes: {},
      rates: [
        { os: 'linux', size: 'standard', per_minute: 0.008 },
        { os: 'windows', size: 'standard', per_minute: 0.016 },
        { os: 'macos', size: 'standard', per_minute: 0.08 },
      ],
    })
    .on('GET', '/api/v1/compare', compareRead)
    .on('GET', '/api/v1/insights/elsewhere', {
      days: 14,
      covered_days: 14,
      total_cost_usd: 5.6,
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
        {
          repository: 'octo/docs',
          job_name: 'deploy',
          runner_name: 'github-hosted',
          runner_labels: [],
          took_seconds: 90,
          result: 'success',
          why: 'cloud',
          cost_usd: 1.4,
        },
      ],
    });
