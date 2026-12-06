// CRSP514: a fix pressed at Done keeps its own words and its Ready row on the page while Done turns green.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderApp, repository, signedIn } from '../../testing/mock';
afterEach(cleanup);
const job = { workflow: '.github/workflows/ci.yml', job: 'build', line: 12 };
const labels = ['self-hosted', 'linux', 'crsp-home'];
const value = JSON.stringify(labels);
const base = {
  id: 'stale',
  os: 'linux',
  container: false,
  hosted: false,
  variable: 'CI_RUNS_ON',
  jobs: [job],
};
const staleNeed = {
  ...base,
  status: 'needs_fix',
  action: 'set_variable',
  labels: ['self-hosted', 'linux', 'pool-main'],
  served_by: [],
  problem: 'x',
  fix: { variable: 'CI_RUNS_ON', value, runners: ['home-1'] },
};
const readyNeed = {
  ...base,
  status: 'ready',
  action: 'none',
  labels,
  served_by: ['home-1'],
};
const needs = (items: unknown[], status: string) => ({
  repository_id: 7,
  full_name: 'octo/app',
  status,
  scanned_at: '2026-11-14T09:00:00Z',
  actions_url: 'https://github.com/octo/app/actions',
  items,
});
const plan = (state: string) => ({
  id: 'p1',
  area: 'repositories',
  state,
  created_at: '2026-11-14T09:00:00Z',
  created_by: 'octo',
  steps: [
    {
      id: 's1',
      action: 'pool_on',
      text: 'Turn on octo/app',
      target: 'octo/app',
      repository_id: 7,
      needs_yes: false,
      state: state === 'done' ? 'done' : 'planned',
    },
  ],
});
it('a fix at Done keeps its words and Done turns green', async () => {
  let fixed = 0;
  const api = signedIn()
    .on('GET', '/api/v1/github/repositories', {
      items: [repository({ id: 7, full_name: 'octo/app', pool_on: false })],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('GET', '/api/v1/repositories/:id/stuck-runs', {
      repository: 'octo/app',
      limit_hours: 24,
      runs: [11, 12].map((id) => ({
        run_id: id,
        workflow: 'CI',
        branch: 'main',
        created_at: new Date(Date.now() - 60 * 60_000).toISOString(),
        url: `https://github.com/octo/app/actions/runs/${id}`,
        waiting: true,
      })),
    })
    .on('POST', '/api/v1/repository-plans', plan('planned'))
    .on('POST', '/api/v1/repository-plans/:id/apply', plan('done'))
    .on('GET', '/api/v1/repository-plans/:id', plan('done'))
    .on('GET', '/api/v1/repositories/:id/needs', () =>
      fixed ? needs([readyNeed], 'ready') : needs([staleNeed], 'needs_fix'),
    )
    .on('POST', '/api/v1/repositories/:id/needs/:needId/fix', () => {
      fixed += 1;
      return {
        outcome: 'fixed',
        variable: 'CI_RUNS_ON',
        value,
        needs: needs([readyNeed], 'ready'),
      };
    });
  renderApp(api, '/setup/repositories/turn-on?repo=7');
  await screen.findByRole('checkbox', { name: 'Select octo/app' });
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(
      false,
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  const on = await screen.findByRole<HTMLButtonElement>('button', {
    name: /^Turn on 1 repository/,
  });
  await waitFor(() => expect(on.disabled).toBe(false));
  fireEvent.click(on);
  expect(
    await screen.findByText(
      /^The pool is on for octo\/app, but its jobs cannot run yet\./,
    ),
  ).toBeTruthy();
  const btn = await screen.findByRole('button', { name: 'Set CI_RUNS_ON' });
  fireEvent.click(btn);
  expect(
    await screen.findByText('CI_RUNS_ON is now ["self-hosted","linux","crsp-home"].'),
  ).toBeTruthy();
  expect(fixed).toBe(1);
  expect(
    await screen.findByText('The jobs of octo/app run on the pool now.'),
  ).toBeTruthy();
  expect(screen.getByText('Ready')).toBeTruthy();
  // CRSP505: the runs that waited are offered on the same kept part; nothing starts without the press.
  expect(await screen.findByText('2 runs were waiting for these labels.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Run them again' })).toBeTruthy();
  expect(api.count('POST', '/api/v1/repositories/7/stuck-runs/rerun')).toBe(0);
});
