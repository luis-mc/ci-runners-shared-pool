// Run elsewhere (owner decision D7; CRSP746: a Table with Reason chips and a row detail): Queue and Running list only jobs crsp can run; a job another runner runs has
// its own filter naming the runner and labels. The API has no runner_origin filter, so the browser filters.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderApp as baseRenderApp } from '../../testing/mock';
import { job, jobsApi } from '../../testing/jobsData';
import { overview } from '../../testing/mock';
import { WHERE_PATH } from '../crsp/setup/configuration/configPaths';

// LOOK94: Terminal lists one row per job; this file tests the list of runs the other layouts keep.
const renderApp: typeof baseRenderApp = (api, path, opts = {}) =>
  baseRenderApp(api, path, { layout: 'neon', ...opts });

beforeEach(() => window.localStorage.removeItem('crsp.analytics.days'));
afterEach(cleanup);

// A queued job with no wait reason is "not queued yet" and the live list hides it (Q-N12), so both carry one.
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
  it('keeps other runners out of the live Jobs list', async () => {
    const api = jobsApi({ jobs: queued }).on(
      'GET',
      '/api/v1/overview',
      overview({ queued, queued_count: 2 }),
    );
    renderApp(api, '/pool/timeline?show=jobs');
    expect(await screen.findByText(/mine/)).toBeTruthy();
    expect(screen.queryByText(/theirs/)).toBeNull();
  });

  const answer = {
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
  };
  const PATH = '/api/v1/insights/elsewhere';

  it('says in the lead how many jobs ran off the pool and what it cost, and lists them', async () => {
    const mock = jobsApi({ jobs: queued }).on('GET', PATH, answer);
    renderApp(mock, '/analytics/elsewhere');
    await screen.findByRole('table', { name: 'Run elsewhere' });
    // D468 (LOOK258, owner 09 Dec; replaces the assertion that the lead said it): a page that is not a Help article shows its title alone.
    expect(
      screen.queryByText('2 jobs ran off the pool in the last 14 days, $4.20.'),
    ).toBeNull();
    const table = await screen.findByRole('table', { name: 'Run elsewhere' });
    expect(within(table).getByText('$4.20')).toBeTruthy();
    expect(within(table).getByText('no crsp label')).toBeTruthy();
    expect(within(table).getByText('Where jobs run')).toBeTruthy();
    expect(mock.calls.some((c) => c.path === PATH && c.query.get('days') === '14')).toBe(
      true,
    );
  });

  it('offers Keep on the pool for Where jobs run, and a disabled Move to the pool otherwise', async () => {
    renderApp(jobsApi().on('GET', PATH, answer), '/analytics/elsewhere');
    await screen.findByRole('table', { name: 'Run elsewhere' });
    expect(
      screen.getByRole('button', { name: /Keep on the pool/ }).getAttribute('href'),
    ).toBe(WHERE_PATH);
    const move = screen.getByRole('button', { name: /Move to the pool/ });
    expect(
      move.hasAttribute('disabled') || move.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    // The reason is in the row detail, so the row stays one line (UX-72).
    expect(screen.queryByText(/crsp cannot open the pull request yet/)).toBeNull();
    const table = screen.getByRole('table', { name: 'Run elsewhere' });
    fireEvent.click(within(table).getAllByRole('button', { name: /Details/ })[0]!);
    expect(await screen.findByText(/crsp cannot open the pull request yet/)).toBeTruthy();
  });

  it('filters by Reason chips with a count each', async () => {
    renderApp(jobsApi().on('GET', PATH, answer), '/analytics/elsewhere');
    await screen.findByRole('table', { name: 'Run elsewhere' });
    expect(screen.getByRole('button', { name: 'no crsp label 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'not on the pool 0' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Where jobs run 1' }));
    const table = await screen.findByRole('table', { name: 'Run elsewhere' });
    await waitFor(() => expect(within(table).queryByText('no crsp label')).toBeNull());
    expect(within(table).getByText('Where jobs run')).toBeTruthy();
    expect(screen.getByText('1 job')).toBeTruthy();
  });

  it('shows why and the runs-on line in the row detail, and none for Where jobs run', async () => {
    renderApp(jobsApi().on('GET', PATH, answer), '/analytics/elsewhere');
    const table = await screen.findByRole('table', { name: 'Run elsewhere' });
    const details = within(table).getAllByRole('button', { name: /Details/ });
    fireEvent.click(details[0]!);
    expect(await screen.findByText(/Its runs-on has no crsp label/)).toBeTruthy();
    expect(
      screen.getByText('runs-on: [self-hosted, crsp-pool, linux, x64]'),
    ).toBeTruthy();
    fireEvent.click(details[1]!);
    expect(
      await screen.findByText(/Where jobs run sent it to GitHub-hosted runners/),
    ).toBeTruthy();
    expect(
      screen.getAllByText('runs-on: [self-hosted, crsp-pool, linux, x64]'),
    ).toHaveLength(1);
  });

  it('follows the Range filter', async () => {
    const mock = jobsApi().on('GET', PATH, answer);
    renderApp(mock, '/analytics/elsewhere?days=30');
    await screen.findByRole('table', { name: 'Run elsewhere' });
    expect(mock.calls.find((c) => c.path === PATH)?.query.get('days')).toBe('30');
    expect(
      screen.queryByText('2 jobs ran off the pool in the last 30 days, $4.20.'),
    ).toBeNull();
  });

  it('says so when nothing runs elsewhere', async () => {
    const mock = jobsApi({ jobs: [] }).on('GET', PATH, {
      days: 14,
      covered_days: 14,
      total_cost_usd: 0,
      items: [],
    });
    renderApp(mock, '/analytics/elsewhere');
    expect(
      (await screen.findAllByText('Every job of the range ran on the pool.')).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('table', { name: 'Run elsewhere' })).toBeNull();
  });
});
