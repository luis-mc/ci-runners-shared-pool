// Charts (LOOK183, Q-A11): the shared range, the prototype's panes, each chart with a text alternative, the share of
// days within 20% of the forecast, the busiest hours and the daily summaries export.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';
import { withinTwentyPercent } from './Charts';

afterEach(cleanup);

const stats = {
  days: [
    {
      day: '2026-11-17',
      jobs: 10,
      failed: 1,
      wait_p50: 10,
      wait_p90: 30,
      run_p50: 200,
      run_p90: 300,
      cpu_pct: 40,
      mem_pct: 55,
      jobs_forecast: 11,
    },
    {
      day: '2026-11-18',
      jobs: 12,
      failed: 0,
      wait_p50: 12,
      wait_p90: 20,
      run_p50: 210,
      run_p90: 280,
      cpu_pct: 44,
      mem_pct: 57,
      jobs_forecast: 20,
    },
  ],
  hours: [{ weekday: 2, hour: 9, count: 5 }],
  forecast_next: [{ day: '2026-11-19', jobs: 11, lo: 9, hi: 13 }],
  forecast_points: [
    {
      job_id: 1,
      forecast_seconds: 200,
      actual_seconds: 210,
      lo: 180,
      hi: 240,
      basis: 'job_key',
    },
    {
      job_id: 2,
      forecast_seconds: 200,
      actual_seconds: 400,
      lo: 180,
      hi: 240,
      basis: 'job_key',
    },
  ],
};

const PATH = '/api/v1/jobs/stats';

describe('Charts', () => {
  it('uses the shared range: 14 days first, then the one the person picks', async () => {
    const api = jobsApi({ stats });
    renderApp(api, '/analytics/charts');
    await screen.findByRole('region', { name: 'Busiest hours' });
    expect(api.calls.find((c) => c.path === PATH)?.query.get('days')).toBe('14');
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Range for all of Analytics' })).getByRole(
        'button',
        { name: '7 days' },
      ),
    );
    await waitFor(() =>
      expect(
        api.calls
          .filter((c) => c.path === PATH)
          .at(-1)
          ?.query.get('days'),
      ).toBe('7'),
    );
    expect(screen.queryByRole('group', { name: 'Range of the charts' })).toBeNull();
  });

  it('shows the prototype panes in order, with the reservation example gone to Queue analysis', async () => {
    renderApp(jobsApi({ stats }), '/analytics/charts');
    await screen.findByRole('region', { name: 'Busiest hours' });
    const names = screen
      .getAllByRole('region')
      .map((r) => r.getAttribute('aria-label') ?? '');
    const order = [
      'Jobs per day',
      'Wait per day, slow end',
      'CPU and memory, pool average',
      'Forecast: next 7 days',
      'Forecast against what happened',
      'CPU per machine, today',
      'Run time per day',
      'Export',
      'Busiest hours',
    ].map((n) => names.indexOf(n));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(names).not.toContain('Free CPU, with and without a reservation');
  });

  it('says how many days were within 20% of the forecast, and gives every chart a table view', async () => {
    renderApp(jobsApi({ stats }), '/analytics/charts');
    expect(
      await screen.findByText(
        '50% of the days were within 20% of the forecast. The aim is about 80%.',
      ),
    ).toBeTruthy();
    expect(screen.getAllByText(/Show as table/i).length).toBeGreaterThan(0);
  });

  it('counts a day as inside when its jobs are within 20% of the forecast', () => {
    const day = (jobs: number, jobs_forecast?: number) => ({
      day: '2026-11-17',
      jobs,
      failed: 0,
      wait_p50: 0,
      wait_p90: 0,
      run_p50: 0,
      run_p90: 0,
      ...(jobs_forecast === undefined ? {} : { jobs_forecast }),
    });
    expect(withinTwentyPercent([day(10, 12), day(10, 13), day(10)])).toEqual({
      inside: 1,
      of: 2,
    });
  });

  it('says nothing was forecast when no day has a forecast', async () => {
    const bare = {
      ...stats,
      days: stats.days.map(({ jobs_forecast: _f, ...d }) => d),
    };
    renderApp(jobsApi({ stats: bare }), '/analytics/charts');
    expect(
      await screen.findByText('No day of this range had a forecast yet.'),
    ).toBeTruthy();
  });

  it('exports the daily summaries of the range from the controller', async () => {
    const api = jobsApi({ stats });
    renderApp(api, '/analytics/charts');
    await screen.findByRole('region', { name: 'Busiest hours' });
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => undefined;
    fireEvent.click(screen.getByRole('button', { name: 'Export as CSV' }));
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/exports/job-summaries')).toBe(1),
    );
  });

  it('says it could not load the charts', async () => {
    renderApp(
      jobsApi().on('GET', PATH, apiError(500, 'internal', 'busy')),
      '/analytics/charts',
    );
    expect(await screen.findByText(/Could not load the charts/)).toBeTruthy();
  });
});
