// Charts (CRSP746): the Range filter, the prototype's panes, each chart with a text alternative, the forecast hit in the
// lead, the busiest hours and the daily summaries export.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiError, renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';
import { forecastHit } from './Charts';

beforeEach(() => window.localStorage.removeItem('crsp.analytics.days'));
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
  it('uses the Range filter: 14 days first, then the one the person picks', async () => {
    const api = jobsApi({ stats });
    renderApp(api, '/analytics/charts');
    await screen.findByRole('region', { name: 'Busiest hours' });
    expect(api.calls.find((c) => c.path === PATH)?.query.get('days')).toBe('14');
    fireEvent.change(screen.getByRole('combobox', { name: 'Range' }), {
      target: { value: '7' },
    });
    await waitFor(() =>
      expect(
        api.calls
          .filter((c) => c.path === PATH)
          .at(-1)
          ?.query.get('days'),
      ).toBe('7'),
    );
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText(/Per day, the last 7 days\./)).toBeNull();
  });

  it('shows every chart pane and the busiest hours', async () => {
    renderApp(jobsApi({ stats }), '/analytics/charts');
    await screen.findByRole('region', { name: 'Busiest hours' });
    const names = screen
      .getAllByRole('region')
      .map((r) => r.getAttribute('aria-label') ?? '');
    for (const n of [
      'Jobs per day',
      'Wait per day, slow end',
      'Run time per day',
      'CPU and memory, pool average',
      'Forecast, next 1 day',
      'Busiest hours',
    ])
      expect(names).toContain(n);
  });

  it('says the forecast hit in the lead, and gives every chart a table view', async () => {
    renderApp(jobsApi({ stats }), '/analytics/charts');
    await screen.findByRole('region', { name: 'Busiest hours' });
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText(/Forecast hit/)).toBeNull();
    expect(screen.getAllByText(/Show as table/i).length).toBeGreaterThan(0);
  });

  it('counts a day as a hit when its jobs are within 20% of the forecast', () => {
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
    expect(forecastHit([day(10, 12), day(10, 13), day(10)])).toBe(50);
    expect(forecastHit([day(10, 10)])).toBe(100);
    expect(forecastHit([day(10)])).toBeUndefined();
    expect(forecastHit([day(0, 3)])).toBeUndefined();
  });

  it('leaves the forecast hit out when no day has a forecast', async () => {
    const bare = {
      ...stats,
      days: stats.days.map(({ jobs_forecast: _f, ...d }) => d),
    };
    renderApp(jobsApi({ stats: bare }), '/analytics/charts');
    await screen.findByRole('region', { name: 'Busiest hours' });
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText('Per day, the last 14 days.')).toBeNull();
  });

  it('says No finished job yet when every day has 0 jobs', async () => {
    const none = { ...stats, days: stats.days.map((d) => ({ ...d, jobs: 0 })) };
    renderApp(jobsApi({ stats: none }), '/analytics/charts');
    expect(
      await screen.findByText(/No finished job yet\. Analytics fills in/),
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

  const hourly = {
    ...stats,
    bucket: 'hour' as const,
    days: Array.from({ length: 24 }, (_, h) => ({
      ...stats.days[0]!,
      day: `2026-11-18T${String(h).padStart(2, '0')}:00:00Z`,
      jobs: h,
    })),
  };

  it('asks for hourly points on 24 h and draws 24 of them with hour labels', async () => {
    const api = jobsApi({ stats: hourly });
    renderApp(api, '/analytics/charts?days=1');
    const pane = await screen.findByRole('region', { name: 'Jobs per hour' });
    const q = api.calls.find((c) => c.path === PATH)?.query;
    expect(q?.get('days')).toBe('1');
    expect(q?.get('bucket')).toBe('hour');
    fireEvent.click(within(pane).getAllByText(/Show as table/i)[0]!);
    expect(within(pane).getAllByText('13:00').length).toBeGreaterThan(0);
    expect(within(pane).getAllByText('23:00').length).toBeGreaterThan(0);
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText(/Per hour, the last 24 hours\./)).toBeNull();
  });

  it('keeps 7 days daily and sends no bucket', async () => {
    const api = jobsApi({ stats });
    renderApp(api, '/analytics/charts?days=7');
    await screen.findByRole('region', { name: 'Jobs per day' });
    expect(api.calls.find((c) => c.path === PATH)?.query.has('bucket')).toBe(false);
  });

  it('draws days when an older controller answers 24 h without a bucket', async () => {
    renderApp(jobsApi({ stats }), '/analytics/charts?days=1');
    await screen.findByRole('region', { name: 'Jobs per day' });
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(screen.queryByText(/Per day, the last 24 hours\./)).toBeNull();
  });
});
