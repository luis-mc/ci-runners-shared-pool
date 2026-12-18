// Turn on, the one Review and the one Done for every repository (D651, D779, D781, D800, D805, D807, D808): the Review reads
// each repository's pool-review; the Done says in one sentence what runs, merges the pull requests on the person's press and
// runs one test job.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TIMING } from '../../timing';
import { renderApp, repository, signedIn, type MockApi } from '../../testing/mock';
import {
  linuxItem,
  mockPoolOn,
  poolReview,
  type PoolReviewWorld,
  type SwitchPrWorld,
  type TestJobWorld,
} from '../repositories/poolReviewMock';

afterEach(cleanup);
TIMING.planPollMs = 5;

const plan = (
  state: 'planned' | 'done',
  repos: readonly { id: number; full_name: string }[],
) => ({
  id: 'p1',
  area: 'repositories',
  state,
  created_at: new Date().toISOString(),
  created_by: 'octo',
  steps: repos.map((r) => ({
    id: `s${r.id}`,
    action: 'pool_on',
    text: `Turn the pool on for ${r.full_name}`,
    target: r.full_name,
    repository_id: r.id,
    needs_yes: false,
    state: state === 'done' ? 'done' : 'planned',
  })),
});

const TWO = [
  { id: 7, full_name: 'octo/app' },
  { id: 8, full_name: 'octo/two' },
];

/** The wizard of Turn on for `repos`; the pool is off before the plan is applied and on after. */
function world(
  w: SwitchPrWorld & TestJobWorld & PoolReviewWorld = {},
  extra?: (api: MockApi) => void,
): ReturnType<typeof mockPoolOn> {
  const repos = w.repos ?? [{ id: 7, full_name: 'octo/app' }];
  let applied = false;
  const rows = () =>
    repos.map((r) =>
      repository({
        id: r.id,
        full_name: r.full_name,
        name: r.full_name.split('/')[1]!,
        pool_on: applied,
        variables: applied
          ? [{ name: 'CRSP_RUNS_ON_LINUX', value: '[]', status: 'ok' }]
          : [],
      } as never),
    );
  const api = signedIn()
    .on('GET', '/api/v1/github/repositories', () => ({
      items: rows(),
      stale: { stale: false },
    }))
    .on('POST', '/api/v1/repository-plans', () => plan('planned', repos))
    .on('POST', '/api/v1/repository-plans/:id/apply', () => {
      applied = true;
      return plan('done', repos);
    })
    .on('GET', '/api/v1/repository-plans/:id', () => plan('done', repos));
  const m = mockPoolOn(api, { ...w, repos });
  extra?.(api);
  return m;
}

const toDone = async (api: MockApi, repos: readonly { id: number }[], button: RegExp) => {
  renderApp(
    api,
    `/pool/repositories/change?to=on&${repos.map((r) => `repo=${r.id}`).join('&')}`,
  );
  const go = await screen.findByRole<HTMLButtonElement>('button', { name: button });
  await waitFor(() => expect(go.disabled).toBe(false));
  fireEvent.click(go);
};

describe('the Review of Turn on', () => {
  it('is one Review for all repositories: one row each, the pull request fold, and Turn on N repositories', async () => {
    const api = world({ repos: TWO });
    renderApp(api, '/pool/repositories/change?to=on&repo=7&repo=8');
    const table = await screen.findByRole('table', { name: 'Jobs by system' });
    expect(within(table).getAllByRole('row').length).toBe(3); // header + one row each
    expect(within(table).getByText('app')).toBeTruthy();
    expect(within(table).getByText('two')).toBeTruthy();
    expect(
      within(table).getAllByText(
        /^Linux, 3 jobs: a fresh container for each job, on build-1$/,
      ).length,
    ).toBe(2);
    const go = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Turn on 2 repositories',
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    // No Needs table, no fix button, no check of one repository.
    expect(screen.queryByRole('table', { name: /What .* needs/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Set CI_RUNS_ON/ })).toBeNull();
    expect(api.count('GET', '/api/v1/repositories/7/pool-review')).toBeGreaterThan(0);
    expect(api.count('GET', '/api/v1/repositories/8/pool-review')).toBeGreaterThan(0);
    expect(api.count('GET', '/api/v1/repositories/7/needs')).toBe(0);
  });

  it('folds the pull requests: one line says how many, the table opens from it', async () => {
    renderApp(world({ repos: TWO }), '/pool/repositories/change?to=on&repo=7&repo=8');
    const summary = await screen.findByText(
      '2 pull requests change 4 runs-on lines: see each',
    );
    const fold = summary.closest('details') as HTMLDetailsElement;
    expect(fold).toBeTruthy();
    expect(fold.open).toBe(false);
    fireEvent.click(summary);
    expect(fold.open).toBe(true);
    const table = within(fold).getByRole('table', {
      name: 'Pull requests by repository',
    });
    expect(
      within(table).getAllByText("Changes 2 runs-on lines to crsp's labels").length,
    ).toBe(2);
  });

  it('says on which machine the jobs run meanwhile, when the planned machine is still joining (D808)', async () => {
    const api = world({
      review: (id, full) =>
        poolReview(id, full, {
          items: [
            linuxItem({
              machine: { id: 'm2', name: 'docker-lxc' },
              ready: false,
              interim_machine: { id: 'm1', name: 'Mini-PC' },
            }),
          ],
        }),
    });
    renderApp(api, '/pool/repositories/change?to=on&repo=7');
    expect(
      await screen.findByText(
        /Linux, 3 jobs: a fresh container for each job, on docker-lxc \(on Mini-PC until docker-lxc is ready\)/,
      ),
    ).toBeTruthy();
  });
});

describe('the Done of Turn on', () => {
  it('says in one sentence that the pool is on, and what runs after the merge', async () => {
    const api = world({ repos: TWO });
    await toDone(api, TWO, /^Turn on 2 repositories/);
    const said = await screen.findByText(/^The pool is on for 2 repositories\./);
    expect(said.textContent).toContain(
      '2 pull requests are open. After they are merged, 6 jobs run on the pool.',
    );
    expect(screen.getByRole('heading', { name: /^Pull requests/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'First job' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Where the jobs run' })).toBeTruthy();
    // The wizard keeps no progress list of its own and no needs pane at Done.
    expect(screen.queryByRole('heading', { name: 'What now?' })).toBeNull();
  });

  it('says what a machine runs until the planned one is ready, then that they move there (D808)', async () => {
    const api = world({
      review: (id, full) =>
        poolReview(id, full, {
          items: [
            linuxItem({
              machine: { id: 'm2', name: 'docker-lxc' },
              ready: false,
              interim_machine: { id: 'm1', name: 'Mini-PC' },
            }),
          ],
        }),
    });
    await toDone(api, [{ id: 7 }], /^Turn on 1 repository/);
    expect(
      await screen.findByText(
        /Mini-PC runs 3 jobs until docker-lxc is ready, then they move there\./,
      ),
    ).toBeTruthy();
  });

  it('Merge them for me merges the pull requests of the repositories (D805)', async () => {
    const api = world({ repos: TWO });
    await toDone(api, TWO, /^Turn on 2 repositories/);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge them for me' }));
    await waitFor(() => expect(api.count('POST', '/api/v1/switch-prs/merge')).toBe(1));
    const call = api.calls.find(
      (c) => c.method === 'POST' && c.path === '/api/v1/switch-prs/merge',
    );
    expect(call?.body).toEqual({ repository_ids: [7, 8] });
    expect(await screen.findAllByText('Merged')).toHaveLength(2);
    expect(api.merged()).toEqual([7, 8]);
  });

  it('a repository that asks for a review stays open: Needs a review on GitHub, and Open on GitHub (D805)', async () => {
    const api = world({ needsReview: [7] });
    await toDone(api, [{ id: 7 }], /^Turn on 1 repository/);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge them for me' }));
    expect(await screen.findByText('Needs a review on GitHub')).toBeTruthy();
    const open = screen.getByText('Open on GitHub').closest('a, button') as HTMLElement;
    expect(open.getAttribute('href')).toBe('https://github.com/octo/app/pull/11');
    expect(api.merged()).toEqual([]);
  });

  it('shows Run a test job now exactly once as a button when no pull request is open, and Passed after the press (D800)', async () => {
    const api = world({ state: 'merged' });
    await toDone(api, [{ id: 7 }], /^Turn on 1 repository/);
    const button = await screen.findByRole('button', { name: 'Run a test job now' });
    expect(screen.getAllByRole('button', { name: 'Run a test job now' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Merge them for me' })).toBeNull();
    fireEvent.click(button);
    const table = await screen.findByRole('table', { name: 'Test jobs' });
    expect(await within(table).findByText('Passed')).toBeTruthy();
    expect(within(table).getByText('On build-1')).toBeTruthy();
    expect(api.count('POST', '/api/v1/test-jobs')).toBe(1);
    expect(screen.queryByRole('button', { name: 'Run a test job now' })).toBeNull();
    // Nothing is left to do: the wizard's own way out is the main button again.
    expect(screen.getByRole('button', { name: /^Back to the repositor/ })).toBeTruthy();
  });

  it('Open in Pool opens the run page of the test job (LOOK448)', async () => {
    const api = world({ state: 'merged' });
    await toDone(api, [{ id: 7 }], /^Turn on 1 repository/);
    fireEvent.click(await screen.findByRole('button', { name: 'Run a test job now' }));
    const table = await screen.findByRole('table', { name: 'Test jobs' });
    const open = within(table)
      .getByText('Open in Pool')
      .closest('a, button') as HTMLElement;
    expect(open.getAttribute('href')).toBe('/runs/200/jobs/100');
  });
});
