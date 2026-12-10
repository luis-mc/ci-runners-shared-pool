// CRSP746: Analytics > Compare: the repository is the second filter, the slowest repository first; one repository's
// jobs on crsp and on GitHub-hosted runners.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Schemas } from '../../api/api';
import { jobsApi } from '../../testing/jobsData';
import { renderApp } from '../../testing/mock';
import { bySlowdown, middleRun, slowWait } from './Compare';

beforeEach(() => window.localStorage.removeItem('crsp.analytics.days'));
afterEach(cleanup);

const trend = (
  id: number,
  repository: string,
  change?: number,
): Schemas['InsightTrendRepository'] => ({
  repository_id: id,
  repository,
  jobs: 20,
  median_seconds: 120,
  previous_jobs: 20,
  previous_median_seconds: 100,
  ...(change === undefined ? {} : { change_percent: change }),
  flaky: 0,
  points: [],
});
const side = (count: number, median: number, p95: number) => ({
  queue: { count, median_seconds: 1, p95_seconds: p95 },
  run: { count, median_seconds: median, p95_seconds: median },
});
const speed = (job: string, crsp: number, hosted: number): Schemas['SpeedRow'] => ({
  job,
  crsp: side(5, crsp, 20),
  hosted: side(5, hosted, 60),
  minutes_saved: 3,
  cost_avoided_usd: 1.25,
});
const comparison = (
  repository: string,
  rows: Schemas['SpeedRow'][],
): Schemas['SpeedComparison'] => ({
  repository,
  days: 14,
  since: '2026-11-04T00:00:00Z',
  excluded: false,
  rows,
  unmatched_jobs: 0,
  total_minutes_saved: 3,
  total_cost_avoided_usd: 1.25,
});

const api = () =>
  jobsApi()
    .on('GET', '/api/v1/insights/trends', {
      days: 14,
      covered_days: 14,
      repositories: [
        trend(8, 'octo/api', -10),
        trend(7, 'octo/app', 30),
        trend(9, 'octo/lib'),
      ],
    })
    .on('GET', '/api/v1/compare', (c) =>
      c.query.get('repository') === 'octo/api'
        ? comparison('octo/api', [speed('api-test', 100, 300)])
        : comparison('octo/app', [speed('build', 120, 400), speed('test', 60, 200)]),
    );

describe('Compare', () => {
  it('opens the slowest repository first and says so in the lead', async () => {
    const mock = api();
    renderApp(mock, '/analytics/compare');
    await screen.findByRole('heading', { level: 1 });
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(
      screen.queryByText('app on crsp and on GitHub-hosted runners, the last 14 days.'),
    ).toBeNull();
    expect(await screen.findByRole('table', { name: 'Jobs of app' })).toBeTruthy();
    expect(
      mock.calls.find((c) => c.path === '/api/v1/compare')?.query.get('repository'),
    ).toBe('octo/app');
    const repo = screen.getByRole<HTMLSelectElement>('combobox', {
      name: 'Repository',
    });
    expect(
      within(repo)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['app', 'api', 'lib']);
    expect(repo.value).toBe('octo/app');
  });

  it('shows the medians and each job on crsp and on GitHub-hosted runners', async () => {
    renderApp(api(), '/analytics/compare');
    const t = await screen.findByRole('table', { name: 'Jobs of app' });
    const rows = within(t).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1]?.textContent).toContain('build');
    expect(rows[1]?.textContent).toContain('$1.25');
    expect(screen.getByText('Median On crsp')).toBeTruthy();
    expect(screen.getByText('Median GitHub-hosted')).toBeTruthy();
  });

  it('compares another repository when it is picked', async () => {
    const mock = api();
    renderApp(mock, '/analytics/compare');
    await screen.findByRole('table', { name: 'Jobs of app' });
    fireEvent.change(screen.getByRole('combobox', { name: 'Repository' }), {
      target: { value: 'octo/api' },
    });
    const t = await screen.findByRole('table', { name: 'Jobs of api' });
    expect(within(t).getByText('api-test')).toBeTruthy();
    expect(
      mock.calls
        .filter((c) => c.path === '/api/v1/compare')
        .at(-1)
        ?.query.get('repository'),
    ).toBe('octo/api');
  });

  it('reads the repository from the address and the range from the Range filter', async () => {
    const mock = api();
    renderApp(mock, '/analytics/compare?repo=octo/api&days=7');
    await screen.findByRole('table', { name: 'Jobs of api' });
    const c = mock.calls.find((x) => x.path === '/api/v1/compare');
    expect(c?.query.get('repository')).toBe('octo/api');
    expect(c?.query.get('days')).toBe('7');
  });

  it('says why a repository cannot be compared', async () => {
    renderApp(
      api().on('GET', '/api/v1/compare', {
        ...comparison('octo/app', []),
        excluded: true,
        reason: 'A public repository is not compared.',
      }),
      '/analytics/compare',
    );
    expect(await screen.findByText('A public repository is not compared.')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('says No finished job yet when no repository finished a job', async () => {
    renderApp(
      jobsApi().on('GET', '/api/v1/insights/trends', {
        days: 14,
        covered_days: 14,
        repositories: [],
      }),
      '/analytics/compare',
    );
    expect(await screen.findByText(/No finished job yet/)).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Repository' })).toBeNull();
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull());
  });

  it('puts the repository that slowed most first, and one with no change last', () => {
    expect(
      bySlowdown([trend(1, 'a', -5), trend(2, 'b'), trend(3, 'c', 20)]).map(
        (t) => t.repository,
      ),
    ).toEqual(['c', 'a', 'b']);
  });

  it('takes the middle job medians and the slow end of the waits', () => {
    const rows = [speed('a', 100, 10), speed('b', 200, 20), speed('c', 400, 30)];
    expect(middleRun(rows, 'crsp')).toBe(200);
    expect(middleRun([speed('a', 100, 10), speed('b', 200, 20)], 'crsp')).toBe(150);
    expect(middleRun([], 'hosted')).toBe(0);
    expect(slowWait(rows, 'hosted')).toBe(60);
    expect(slowWait([], 'crsp')).toBe(0);
  });
});
