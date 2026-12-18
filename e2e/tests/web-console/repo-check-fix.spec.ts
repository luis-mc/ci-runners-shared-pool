// CRSP506 (CRSP505): repairing a repository whose runs-on variable is stale stops at the Needs step with a
// Fixable row; one press of Set {variable} asks the controller to set it, and the row turns Ready.
import { expect, test } from '@playwright/test';
import { repository, signedIn } from './fixtures';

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
  problem: `CI_RUNS_ON asks for pool-main, which no runner has. Set it to ${value}, the labels of home-1.`,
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

test('a stale variable is Fixable at Needs, and one press makes it Ready', async ({
  page,
}) => {
  test.setTimeout(10_000);
  let fixed = 0;
  const stuckRuns = {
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
  };
  const mock = signedIn()
    .on('GET', '/api/v1/github/repositories', {
      items: [repository({ id: 7, full_name: 'octo/app', pool_on: false })],
      stale: { stale: false },
    })
    .on('POST', '/api/v1/repository-plans', plan('planned'))
    .on('POST', '/api/v1/repository-plans/p1/apply', plan('done'))
    .on('GET', '/api/v1/repository-plans/p1', plan('done'))
    .on('GET', '/api/v1/repositories/7/needs', () =>
      fixed ? needs([readyNeed], 'ready') : needs([staleNeed], 'needs_fix'),
    )
    .on('POST', '/api/v1/repositories/7/needs/stale/fix', () => {
      fixed += 1;
      return {
        outcome: 'fixed',
        variable: 'CI_RUNS_ON',
        value,
        needs: needs([readyNeed], 'ready'),
      };
    })
    .on('GET', '/api/v1/repositories/:id/stuck-runs', stuckRuns);
  await mock.install(page);

  // D651, D781 (LOOK441): Turn on's Review is the one table of where the jobs run and holds no Needs table or fix button;
  // the Needs table and its fix are the Review of Repair.
  await page.goto('/pool/repositories/change?to=repair&repo=7');

  const pane = page.locator('.ds-pane', {
    has: page.getByRole('heading', { name: 'octo/app' }),
  });
  const row = pane.getByRole('row', { name: /pool-main/ });
  await expect(row.getByText('Fixable')).toBeVisible();
  await row.getByRole('button', { name: 'Set CI_RUNS_ON' }).click();

  // CRSP505: the fix only says what it set; the runs that waited are offered, and none starts without the press.
  await expect(pane.getByText(`CI_RUNS_ON is now ${value}.`)).toBeVisible();
  await expect(pane.getByText('2 runs were waiting for these labels.')).toBeVisible();
  await expect(pane.getByRole('button', { name: 'Run them again' })).toBeVisible();
  expect(mock.count('POST', '/api/v1/repositories/7/stuck-runs/rerun')).toBe(0);
  await expect(
    pane.getByRole('row', { name: /crsp-home/ }).getByText('Ready'),
  ).toBeVisible();
  expect(fixed).toBe(1);
});
