// CRSP505: after a label fix the Needs step offers the runs that waited for the old labels. Nothing starts without the
// press; the button is busy while it works; each run has its result; a failure never leaves a green sentence; a missing
// permission says what to grant.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, repository, signedIn, type MockApi } from '../../testing/mock';
import type { Schemas } from '../../api/api';

afterEach(cleanup);

type Needs = Schemas['RepositoryNeeds'];
const job = { workflow: '.github/workflows/ci.yml', job: 'build', line: 12 };
const stale = {
  id: 'stale',
  status: 'needs_fix',
  os: 'linux',
  container: false,
  hosted: false,
  labels: ['self-hosted', 'linux', 'pool-main'],
  served_by: [],
  action: 'set_variable',
  variable: 'CI_RUNS_ON',
  jobs: [job],
  fix: {
    variable: 'CI_RUNS_ON',
    value: '["self-hosted","linux","crsp-home"]',
    runners: ['home-1'],
  },
};
const fixed = {
  ...stale,
  status: 'ready',
  action: 'none',
  labels: ['self-hosted', 'linux', 'crsp-home'],
};
const needsOf = (items: unknown[], status: string): Needs =>
  ({
    repository_id: 7,
    full_name: 'octo/app',
    status,
    scanned_at: '2026-11-14T09:00:00Z',
    actions_url: 'https://github.com/octo/app/actions',
    items,
  }) as Needs;

const recent = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
const runs = {
  repository: 'octo/app',
  limit_hours: 24,
  runs: [
    {
      run_id: 11,
      workflow: 'CI',
      branch: 'main',
      created_at: recent(120),
      url: 'https://github.com/octo/app/actions/runs/11',
      waiting: true,
    },
    {
      run_id: 12,
      workflow: 'Docs',
      branch: 'feature/x',
      created_at: recent(30),
      url: 'https://github.com/octo/app/actions/runs/12',
      waiting: false,
    },
  ],
};

function world(): MockApi {
  return signedIn()
    .on('GET', '/api/v1/github/repositories', {
      items: [repository({ pool_on: true })],
      stale: { stale: false },
    })
    .on('GET', '/api/v1/repositories/:id', repository({ pool_on: true }))
    .on('GET', '/api/v1/repositories/:id/needs', needsOf([stale], 'needs_fix'))
    .on('GET', '/api/v1/repositories/:id/stuck-runs', runs)
    .on('POST', '/api/v1/repositories/:id/needs/:needId/fix', {
      outcome: 'fixed',
      variable: 'CI_RUNS_ON',
      value: '["self-hosted","linux","crsp-home"]',
      needs: needsOf([fixed], 'ready'),
    });
}

async function afterFix(api: MockApi) {
  renderApp(api, '/pool/repositories/octo/app?tab=runners');
  const table = await screen.findByRole('table', { name: 'What octo/app needs' });
  // Before the fix nothing about runs is read or said.
  expect(api.count('GET', '/api/v1/repositories/7/stuck-runs')).toBe(0);
  fireEvent.click(within(table).getByRole('button', { name: 'Set CI_RUNS_ON' }));
  await screen.findByText('2 runs were waiting for these labels.');
}

describe('Run them again', () => {
  it('offers the runs of the fixed repository and starts none without the press', async () => {
    const api = world();
    await afterFix(api);
    expect(screen.getByRole('button', { name: 'Run them again' })).toBeTruthy();
    expect(api.count('GET', '/api/v1/repositories/7/stuck-runs')).toBe(1);
    expect(api.count('POST', '/api/v1/repositories/7/stuck-runs/rerun')).toBe(0);
    // The runs sit behind a details control: repository, workflow, branch, age.
    const runsTable = screen.getByRole('table', {
      name: 'Runs that were waiting for these labels',
    });
    expect(
      within(runsTable)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(expect.arrayContaining(['Repository', 'Workflow', 'Branch', 'Age']));
    expect(within(runsTable).getAllByText('octo/app')).toHaveLength(2);
    expect(within(runsTable).getByText('Docs')).toBeTruthy();
    // While runs are offered and not started, the page does not call the repository done.
    // The page learns how many runs are offered one render after the offer shows, so the check waits for it.
    await waitFor(() =>
      expect(screen.queryByText(/Every job of this repository has a runner/)).toBeNull(),
    );
  });

  it('is disabled and says so while it works, then shows a result per run', async () => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((r) => (release = r));
    const api = world().on(
      'POST',
      '/api/v1/repositories/:id/stuck-runs/rerun',
      async () => {
        await held;
        return {
          runs: [
            { run_id: 11, result: 'started' },
            { run_id: 12, result: 'refused' },
          ],
        };
      },
    );
    await afterFix(api);
    fireEvent.click(screen.getByRole('button', { name: 'Run them again' }));
    const busy = await screen.findByRole('button', { name: /Starting the runs/ });
    expect(busy.getAttribute('aria-busy')).toBe('true');
    fireEvent.click(busy); // a second press does nothing
    release();
    await screen.findByText(
      '1 of 2 runs could not be run again. Run them on GitHub, or press Run them again to try once more.',
    );
    expect(api.count('POST', '/api/v1/repositories/7/stuck-runs/rerun')).toBe(1);
    const runsTable = screen.getByRole('table', {
      name: 'Runs that were waiting for these labels',
    });
    expect(within(runsTable).getByText('Started')).toBeTruthy();
    expect(within(runsTable).getByText(/GitHub did not accept the re-run/)).toBeTruthy();
    // A failure never leaves the green sentence.
    expect(screen.queryByText('Every job of this repository has a runner.')).toBeNull();
    expect(screen.queryByText(/runs started again/)).toBeNull();
    // The press names the runs it offered.
    expect(api.calls.find((c) => c.path.endsWith('/stuck-runs/rerun'))?.body).toEqual({
      run_ids: [11, 12],
    });
    // The button stays for another try, and names only the run that did not start.
    fireEvent.click(screen.getByRole('button', { name: 'Run it again' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/repositories/7/stuck-runs/rerun')).toBe(2),
    );
    expect(
      api.calls.filter((c) => c.path.endsWith('/stuck-runs/rerun'))[1]?.body,
    ).toEqual({ run_ids: [12] });
  });

  it('says all started and keeps the green sentence', async () => {
    const api = world().on('POST', '/api/v1/repositories/:id/stuck-runs/rerun', {
      runs: [
        { run_id: 11, result: 'started' },
        { run_id: 12, result: 'started' },
      ],
    });
    await afterFix(api);
    fireEvent.click(screen.getByRole('button', { name: 'Run them again' }));
    expect(await screen.findByText('All 2 runs started again.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Run them again' })).toBeNull();
    await waitFor(() =>
      expect(screen.getByText('Every job of this repository has a runner.')).toBeTruthy(),
    );
  });

  it('without the Actions permission says what to grant, with the grant steps', async () => {
    const api = world()
      .on('POST', '/api/v1/repositories/:id/stuck-runs/rerun', {
        runs: [
          { run_id: 11, result: 'needs_permission' },
          { run_id: 12, result: 'needs_permission' },
        ],
        permission: 'actions',
      })
      .on('GET', '/api/v1/github/grant', {
        ready: false,
        next: 'ask',
        missing: ['actions'],
        steps: [
          { id: 'install', done: true, permissions: [] },
          {
            id: 'ask',
            done: false,
            permissions: ['actions'],
            url: 'https://github.com/settings/apps/crsp/permissions',
          },
          { id: 'accept', done: false, permissions: ['actions'] },
        ],
      });
    await afterFix(api);
    fireEvent.click(screen.getByRole('button', { name: 'Run them again' }));
    expect(
      await screen.findByText(/Give the GitHub App the Actions permission/),
    ).toBeTruthy();
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/github/grant')).toBeGreaterThan(0),
    );
  });

  it('shows nothing when no run was waiting', async () => {
    const api = world().on('GET', '/api/v1/repositories/:id/stuck-runs', {
      repository: 'octo/app',
      runs: [],
      limit_hours: 24,
    });
    renderApp(api, '/pool/repositories/octo/app?tab=runners');
    const table = await screen.findByRole('table', { name: 'What octo/app needs' });
    fireEvent.click(within(table).getByRole('button', { name: 'Set CI_RUNS_ON' }));
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/repositories/7/stuck-runs')).toBe(1),
    );
    expect(screen.queryByText(/were waiting for these labels/)).toBeNull();
    expect(screen.queryByRole('button', { name: /Run (them|it) again/ })).toBeNull();
  });
});
