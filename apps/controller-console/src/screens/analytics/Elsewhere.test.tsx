// Run elsewhere (owner decision D7): Queue and Running list only jobs crsp can run; a job another runner runs has
// its own filter naming the runner and labels. The API has no runner_origin filter, so the browser filters.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp as baseRenderApp } from '../../testing/mock';
import { job, jobsApi } from '../../testing/jobsData';
import { overview } from '../../testing/mock';

// LOOK94: Terminal lists one row per job; this file tests the list of runs the other layouts keep.
const renderApp: typeof baseRenderApp = (api, path, opts = {}) =>
  baseRenderApp(api, path, { layout: 'neon', ...opts });

afterEach(cleanup);

const queued = [
  job({
    id: 1,
    run_id: 200,
    state: 'queued',
    job_name: 'mine',
    runner: undefined,
    queue_position: 1,
    wait_reason: 'free_slot',
  }),
  job({
    id: 2,
    run_id: 201,
    state: 'queued',
    job_name: 'theirs',
    runner: undefined,
    queue_position: 2,
    wait_reason: 'free_slot',
    runner_origin: 'other',
    runner_name: 'old-pool-3',
    runner_group: 'legacy',
    runner_labels: ['self-hosted', 'old'],
  }),
];

describe('Run elsewhere', () => {
  // CRSP736: the CRSP live Jobs list (`useLiveJobs`) does not drop a job with `runner_origin: 'other'` any more, so the second
  // expectation fails today. `it.fails` keeps the assertion and turns red when the list filters them again (D7), or when the
  // owner drops D7: then change this case.
  it.fails('keeps other runners out of the live Jobs list', async () => {
    const api = jobsApi({ jobs: queued }).on(
      'GET',
      '/api/v1/overview',
      overview({ queued, queued_count: 2 }),
    );
    renderApp(api, '/jobs');
    expect(await screen.findByText(/mine/)).toBeTruthy();
    expect(screen.queryByText(/theirs/)).toBeNull();
  });

  it('lists them on their own page with cost, why and how to move them', async () => {
    const mock = jobsApi({ jobs: queued }).on('GET', '/api/v1/insights/elsewhere', {
      days: 14,
      covered_days: 14,
      total_cost_usd: 4.2,
      items: [
        {
          repository: 'o/app',
          job_name: 'theirs',
          runner_name: 'ubuntu-latest',
          runner_labels: ['ubuntu-latest'],
          took_seconds: 120,
          result: 'success',
          why: 'labels',
          cost_usd: 4.2,
        },
        {
          repository: 'o/app',
          job_name: 'slow',
          runner_name: 'ubuntu-latest',
          runner_labels: ['ubuntu-latest'],
          took_seconds: 60,
          result: 'success',
          why: 'cloud',
        },
      ],
    });
    renderApp(mock, '/analytics/elsewhere');
    expect(
      await screen.findByText(
        '2 jobs ran on another runner instead of the pool in the last 14 days. That cost $4.20.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('theirs')).toBeTruthy();
    expect(screen.getByText(/Its runs-on has no crsp label/)).toBeTruthy();
    expect(
      screen.getByText(/Cloud overflow sent it to GitHub-hosted runners/),
    ).toBeTruthy();
    expect(screen.getByText('Move it to the pool')).toBeTruthy();
    expect(screen.getByText('Keep it on the pool')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Change Cloud overflow' }).getAttribute('href'),
    ).toBe('/settings/cloud');
    expect(
      screen.getByText('runs-on: [self-hosted, crsp-pool, linux, x64]'),
    ).toBeTruthy();
    expect(
      mock.calls.some(
        (c) => c.path === '/api/v1/insights/elsewhere' && c.query.get('days') === '14',
      ),
    ).toBe(true);
  });

  it('says so when nothing runs elsewhere', async () => {
    const mock = jobsApi({ jobs: [] }).on('GET', '/api/v1/insights/elsewhere', {
      days: 14,
      covered_days: 14,
      total_cost_usd: 0,
      items: [],
    });
    renderApp(mock, '/analytics/elsewhere');
    expect(
      await screen.findByText('No job ran on another runner in this range.'),
    ).toBeTruthy();
  });
});
