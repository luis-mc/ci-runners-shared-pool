// LOOK191: the Analytics landing (prototype AnalyticsScreen): lead, two tiles, three question panes, folded Tests and
// Guardrails, and the More rows with the suggestions line (Q-A1, Q-A13).
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';
import {
  causeRows,
  changeWord,
  homeLead,
  movedRepositories,
  passRate,
  suggestionsLine,
  systemLabel,
  systemNote,
} from './words';

afterEach(cleanup);

const points = Array.from({ length: 32 }, (_, i) => ({
  at: `2026-11-${String((i % 28) + 1).padStart(2, '0')}T00:00:00Z`,
  median_seconds: 100 + i,
  jobs: 1,
}));
const trend = (id: number, name: string, change: number | undefined, flaky = 0) => ({
  repository_id: id,
  repository: name,
  jobs: 10,
  median_seconds: 260,
  previous_jobs: 10,
  previous_median_seconds: 240,
  ...(change === undefined ? {} : { change_percent: change }),
  flaky,
  points,
});
const stat = { total_seconds: 100, p50_seconds: 60, p90_seconds: 420 };
const row = (key: string, jobs = 5) => ({
  key,
  jobs,
  wait: stat,
  hold: stat,
  run: stat,
});

const api = () =>
  jobsApi({ jobs: [] })
    .on('GET', '/api/v1/insights/trends', {
      days: 14,
      covered_days: 14,
      repositories: [
        trend(1, 'octo/app', 12),
        trend(2, 'octo/api', -9),
        trend(3, 'octo/docs', 1),
      ],
    })
    .on('GET', '/api/v1/insights/failure-causes', {
      days: 14,
      covered_days: 14,
      total: 10,
      code: 4,
      flaky: 2,
      runner: 3,
      cancelled: 1,
    })
    .on('GET', '/api/v1/jobs/stats', {
      days: [
        {
          day: '2026-11-20',
          jobs: 100,
          failed: 9,
          wait_p50: 1,
          wait_p90: 2,
          run_p50: 3,
          run_p90: 4,
        },
      ],
      hours: [],
      forecast_points: [],
    })
    .on('GET', '/api/v1/insights/elsewhere', {
      days: 14,
      covered_days: 14,
      total_cost_usd: 1,
      items: [],
    });

describe('words', () => {
  it('names the system and counts its machines', () => {
    expect(systemLabel('macos-arm64')).toBe('macOS arm64');
    expect(systemLabel('linux-amd64')).toBe('Linux x64');
    const m = (os: string, arch: string, slots: number) => ({
      os,
      arch,
      online: true,
      settings: { job_slots: slots },
    });
    expect(
      systemNote('macos-arm64', [m('macos', 'arm64', 2), m('linux', 'amd64', 4)]),
    ).toBe('1 machine, 2 slots');
    expect(systemNote('windows-x64', [])).toBe('no machine');
  });
  it('keeps the repositories that moved 5% or have flaky failures, at most four', () => {
    const items = [
      trend(1, 'o/a', 12),
      trend(2, 'o/b', 1),
      trend(3, 'o/c', 1, 2),
      trend(4, 'o/d', -9),
    ];
    expect(movedRepositories(items).map((r) => r.repository)).toEqual([
      'o/a',
      'o/c',
      'o/d',
    ]);
    expect(changeWord({ change_percent: 12 })).toBe('12% slower');
    expect(changeWord({ change_percent: -9 })).toBe('9% faster');
    expect(changeWord({ change_percent: 0.2 })).toBe('same');
  });
  it('builds the pass rate, the causes and the lead', () => {
    const c = {
      days: 14,
      covered_days: 14,
      total: 10,
      code: 4,
      flaky: 2,
      runner: 3,
      cancelled: 1,
    };
    expect(passRate(100, c)).toBe(91);
    expect(passRate(0, c)).toBeUndefined();
    expect(causeRows(c).map((r) => r.value)).toEqual([4, 2, 3, 1]);
    expect(causeRows(c)[2]?.to).toBe('/doctor');
    expect(
      homeLead(
        14,
        trend(1, 'octo/app', 12),
        { ...row('macos-arm64'), key: 'macos-arm64' },
        c,
      ),
    ).toBe(
      'The last 14 days. Slower? app is 12% slower. Waiting why? macOS arm64 jobs wait longest. Runner or code? 3 of 10 failures were the runner.',
    );
    expect(homeLead(1, undefined, undefined, undefined)).toBe('The last day.');
  });
  it('says the suggestions line in one sentence', () => {
    expect(suggestionsLine(3, 45, 14)).toBe(
      '3 changes would save about 45 minutes a week, the last 14 days measured',
    );
    expect(suggestionsLine(0, 0, 14)).toBe('Nothing to change right now');
  });
});

describe('Analytics landing', () => {
  it('shows the lead, the three panes, Tests, Guardrails and the More rows', async () => {
    const mock = api()
      .on('GET', '/api/v1/insights/waits', {
        days: 14,
        group: 'os_arch',
        rows: [row('macos-arm64'), row('linux-amd64')],
      })
      .on('GET', '/api/v1/insights/findings', {
        items: [
          {
            id: 1,
            kind: 'wait.slot',
            scope: 'pool',
            area: 'pool',
            title: 'Add a slot',
            fix: 'Add 1 job slot.',
            evidence: {},
            minutes_saved_week: 40,
            first_seen: '2026-11-20T00:00:00Z',
            last_seen: '2026-11-21T00:00:00Z',
          },
        ],
      });
    renderApp(mock, '/analytics');
    expect(await screen.findByRole('region', { name: 'Slower?' })).toBeTruthy();
    expect(await screen.findByText('12% slower')).toBeTruthy();
    expect(screen.getByText('9% faster')).toBeTruthy();
    expect(await screen.findByText(/Slower\? app is 12% slower\./)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Waiting why?' })).toBeTruthy();
    expect(await screen.findByText(/macOS arm64 \(/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Runner or code?' })).toBeTruthy();
    expect(await screen.findByText('The runner or machine, not the code')).toBeTruthy();
    expect(screen.getByText('Pass rate')).toBeTruthy();
    expect(screen.getByText('Pool busy')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Tests' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Guardrails' })).toBeTruthy();
    const more = screen.getByRole('region', { name: 'More analytics' });
    for (const t of [
      'Suggestions',
      'Savings',
      'Compare',
      'Charts',
      'Run elsewhere',
      'Run failures',
      'Insights',
      'Queue analysis',
    ])
      expect(within(more).getByText(t)).toBeTruthy();
    expect(
      await within(more).findByText(
        '1 change would save about 40 minutes a week, the last 14 days measured',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('sends the one range to every call', async () => {
    const mock = api().on('GET', '/api/v1/insights/waits', {
      days: 7,
      group: 'os_arch',
      rows: [],
    });
    renderApp(mock, '/analytics?days=7');
    await screen.findByRole('region', { name: 'Slower?' });
    await screen.findByText('No finished job waited in this range.');
    for (const p of ['/api/v1/insights/trends', '/api/v1/insights/failure-causes']) {
      const calls = mock.calls.filter((c) => c.path === p);
      expect(calls.length).toBeGreaterThan(0);
      expect(calls.every((c) => c.query.get('days') === '7')).toBe(true);
    }
  });

  it('names a pane that fails and keeps the others', async () => {
    const mock = api().on('GET', '/api/v1/insights/waits', {
      days: 14,
      group: 'os_arch',
      rows: [],
    });
    mock.on(
      'GET',
      '/api/v1/insights/trends',
      Response.json({ error: { code: 'internal', message: 'broken' } }, { status: 500 }),
    );
    renderApp(mock, '/analytics');
    expect(await screen.findByText(/the repositories that got slower/)).toBeTruthy();
    expect(await screen.findByText('The runner or machine, not the code')).toBeTruthy();
  });
});
