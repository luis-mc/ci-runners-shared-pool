// CRSP498 (github-integration R5.131): what a repository needs. The pane of a repository's page, the statuses of
// Pool setup and the Summary count, the Add runners prefill, and the result at Done of Turn on the pool.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TIMING } from '../../timing';
import {
  machine,
  renderApp,
  repository,
  signedIn,
  viewer,
  type MockApi,
} from '../../testing/mock';
import type { Schemas } from '../../api/api';
import { addRunnerPath, needText, needsWord, repairPath } from './needs';

afterEach(cleanup);

TIMING.planPollMs = 5;

type Need = Schemas['RepositoryNeed'];
type Needs = Schemas['RepositoryNeeds'];

type Loose<T> = { [K in keyof T]?: T[K] | undefined };
const need = (over: Loose<Need> = {}): Need =>
  ({
    id: 'n1',
    status: 'needs_runner',
    os: 'windows',
    arch: 'x64',
    size: 'medium',
    container: false,
    hosted: false,
    labels: ['self-hosted', 'windows'],
    served_by: [],
    problem: 'No runner takes Windows jobs.',
    action: 'add_runner',
    add_runner: {
      os: 'windows',
      machine_id: 'm1',
      count: 1,
      labels: ['self-hosted', 'windows'],
    },
    jobs: [{ workflow: '.github/workflows/ci.yml', job: 'build', line: 12 }],
    ...over,
  }) as Need;
const needs = (over: Loose<Needs> = {}): Needs =>
  ({
    repository_id: 7,
    full_name: 'octo/app',
    status: 'needs_runner',
    scanned_at: '2026-11-14T09:00:00Z',
    items: [need()],
    ...over,
  }) as Needs;
const repo = repository({ pool_on: true, needs_status: 'needs_runner' });
const list = (...items: unknown[]) => ({ items, stale: { stale: false } });

function world(n: Needs, r = repo, api: MockApi = signedIn()): MockApi {
  return api
    .on('GET', '/api/v1/github/repositories', list(r))
    .on('GET', '/api/v1/repositories/:id', r)
    .on('GET', '/api/v1/repositories/:id/needs', n);
}
const pane = async () =>
  (await screen.findByRole('heading', { level: 2, name: 'What the jobs need' })).closest(
    '.ds-pane',
  ) as HTMLElement;

describe('the words', () => {
  it('says each status in plain words, and a server that sends none has not scanned', () => {
    expect(needsWord('ready').word).toBe('ready');
    expect(needsWord('needs_runner').word).toBe('needs a runner');
    expect(needsWord('needs_fix').word).toBe('needs a fix');
    expect(needsWord('not_served').word).toBe('runs on GitHub only');
    expect(needsWord('not_scanned').word).toBe('not scanned');
    expect(needsWord(undefined).word).toBe('not scanned');
  });

  it('says what a need asks for in one line', () => {
    expect(needText(need({ container: true, size: 'large', arch: 'arm64' }))).toBe(
      'Windows, arm64, large, container backend, labels self-hosted, windows',
    );
    expect(needText(need({ unresolved: '${{ matrix.os }}' }))).toBe(
      'Could not tell: ${{ matrix.os }}',
    );
  });

  it('opens Add runners with the system, machine, count and labels', () => {
    expect(
      addRunnerPath({ os: 'windows', machine_id: 'm1', count: 1, labels: ['a', 'b'] }),
    ).toBe('/pool/machines/m1?tab=runners&add=1&count=1&labels=a%2Cb');
    expect(repairPath(7, 'octo/app')).toBe(
      '/pool/repositories/change?to=repair&repo=7&return=%2Fpool%2Frepositories%2Focto%2Fapp%23needs',
    );
  });
});

describe('the needs pane of a repository', () => {
  it('shows when it was scanned, the needs, who serves them, the status and the problem', async () => {
    renderApp(
      world(
        needs({
          items: [
            need(),
            need({
              id: 'n2',
              status: 'ready',
              os: 'linux',
              labels: ['self-hosted', 'linux'],
              served_by: ['build-1-r1', 'build-1-r2'],
              problem: undefined,
              action: 'none',
              add_runner: undefined,
              jobs: [{ workflow: '.github/workflows/ci.yml', job: 'lint', line: 30 }],
            }),
          ],
        }),
      ),
      '/pool/repositories/octo/app?tab=jobs',
    );
    const p = await pane();
    expect(await within(p).findByText(/^Checked /)).toBeTruthy();
    expect(
      within(p).getByText('Windows, x64, medium, labels self-hosted, windows'),
    ).toBeTruthy();
    expect(within(p).getAllByText(/ci\.yml:12 build/).length).toBeGreaterThan(0);
    expect(within(p).getByText('Nobody')).toBeTruthy();
    expect(within(p).getByText('build-1-r1, build-1-r2')).toBeTruthy();
    // The pane's status in Pool setup words; each row in the words of the shared Needs part (CRSP512 A).
    expect(within(p).getAllByText('needs a runner').length).toBeGreaterThan(0);
    expect(within(p).getAllByText('Missing a runner').length).toBeGreaterThan(0);
    expect(within(p).getAllByText('Ready').length).toBeGreaterThan(0);
    expect(within(p).getByText('No runner takes Windows jobs.')).toBeTruthy();
    // D781: crsp places the runner itself, so the row that needs one has no Add link, only a sentence.
    expect(within(p).queryByRole('button', { name: 'Add this runner' })).toBeNull();
    expect(
      within(p).getAllByText(/crsp places a runner for this job itself/),
    ).toHaveLength(1);
  });

  it('add_runner says crsp places the runner itself and has no Add link (D781)', async () => {
    renderApp(world(needs()), '/pool/repositories/octo/app?tab=jobs');
    const p = await pane();
    expect(
      await within(p).findByText(/crsp places a runner for this job itself/),
    ).toBeTruthy();
    expect(within(p).queryByRole('button', { name: 'Add this runner' })).toBeNull();
    expect(within(p).queryByRole('link', { name: 'Add this runner' })).toBeNull();
  });

  it('add_machine opens Add a machine; fix_runner opens Runners', async () => {
    renderApp(
      world(
        needs({
          items: [
            need({ id: 'a', action: 'add_machine', add_runner: undefined }),
            need({
              id: 'b',
              status: 'needs_fix',
              action: 'fix_runner',
              add_runner: undefined,
            }),
          ],
        }),
      ),
      '/pool/repositories/octo/app?tab=jobs',
    );
    const p = await pane();
    expect(
      (await within(p).findByRole('button', { name: 'Add a machine' })).getAttribute(
        'href',
      ),
    ).toBe('/pool/machines/add');
    expect(
      within(p).getByRole('button', { name: 'Open Runners' }).getAttribute('href'),
    ).toBe('/pool/runners');
  });

  it('fix_variables opens the repair wizard with the review first, then the work, then Done and the needs', async () => {
    const bodies: unknown[] = [];
    const step = (state: string) => ({
      id: 's1',
      action: 'write_variable',
      text: 'Write variable CRSP_RUNS_ON_LINUX of octo/app',
      target: 'CRSP_RUNS_ON_LINUX',
      repository_id: 7,
      needs_yes: false,
      state,
    });
    const plan = (state: string, s: string) => ({
      id: 'p1',
      area: 'repositories',
      state,
      created_at: 'x',
      created_by: 'octo',
      steps: [step(s)],
    });
    let applied = false;
    const api = world(
      needs({
        status: 'needs_fix',
        items: [
          need({ status: 'needs_fix', action: 'fix_variables', add_runner: undefined }),
        ],
      }),
    )
      .on('GET', '/api/v1/repositories/:id/needs', () =>
        applied
          ? needs({
              status: 'ready',
              items: [need({ status: 'ready', action: 'none', add_runner: undefined })],
            })
          : needs({
              status: 'needs_fix',
              items: [
                need({
                  status: 'needs_fix',
                  action: 'fix_variables',
                  add_runner: undefined,
                }),
              ],
            }),
      )
      .on('POST', '/api/v1/repository-plans', (c: { body?: unknown }) => {
        bodies.push(c.body);
        return plan('planned', 'planned');
      })
      .on('POST', '/api/v1/repository-plans/:id/apply', () => {
        applied = true;
        return plan('applying', 'running');
      })
      .on('GET', '/api/v1/repository-plans/:id', plan('done', 'done'))
      .on('GET', '/api/v1/runners', { items: [] });
    renderApp(api, '/pool/repositories/octo/app?tab=jobs');
    const p = await pane();
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Fix the labels and variables' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'What the pool will do' }),
    ).toBeTruthy();
    expect(bodies[0]).toEqual({ changes: [{ repository_id: 7, pool: 'repair' }] });
    // Nothing has been applied while the plan is only shown.
    expect(api.count('POST', '/api/v1/repository-plans/:id/apply')).toBe(0);
    const go = screen.getByRole<HTMLButtonElement>('button', {
      name: /^Repair 1 repository/,
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    // Done says in one sentence whether the jobs run now (CRSP514), from the needs read again.
    expect(
      await screen.findByText('The jobs of octo/app run on the pool now.'),
    ).toBeTruthy();
    // Done goes back to the repository's needs pane.
    fireEvent.click(screen.getByRole('button', { name: 'Back to the repository' }));
    await pane();
    await waitFor(() =>
      expect(api.count('GET', '/api/v1/repositories/7/needs')).toBeGreaterThanOrEqual(2),
    );
  });

  it('change_workflow and hosted_fallback show the problem and open the controls on the page', async () => {
    renderApp(
      world(
        needs({
          items: [
            need({
              id: 'a',
              status: 'not_served',
              action: 'change_workflow',
              hosted: true,
              problem: 'The jobs ask for ubuntu-latest, a GitHub-hosted runner.',
              add_runner: undefined,
            }),
            need({
              id: 'b',
              status: 'not_served',
              action: 'hosted_fallback',
              problem: 'Hosted fallback would run these jobs on GitHub.',
              add_runner: undefined,
            }),
          ],
        }),
      ),
      '/pool/repositories/octo/app?tab=jobs',
    );
    const p = await pane();
    expect(
      await within(p).findByText(
        'The jobs ask for ubuntu-latest, a GitHub-hosted runner.',
      ),
    ).toBeTruthy();
    expect(
      within(p).getByText('Hosted fallback would run these jobs on GitHub.'),
    ).toBeTruthy();
    expect(
      within(p).getByRole('button', { name: 'Open Switch to crsp runners' }),
    ).toBeTruthy();
    // D781: the hosted fallback is set once for every repository, so its row links to Where jobs run.
    expect(
      within(p).getByRole('button', { name: 'Open Where jobs run' }).getAttribute('href'),
    ).toBe('/pool/configuration/where');
    expect(within(p).queryByRole('button', { name: 'Open Hosted fallback' })).toBeNull();
  });

  // D726/D759: the Switch pane is the third Setup step, so the button of its row has to bring the person to it.
  it('Open Switch to crsp runners on the Jobs tab brings the person to the Switch pane', async () => {
    renderApp(
      world(
        needs({
          items: [
            need({
              id: 'a',
              status: 'not_served',
              action: 'change_workflow',
              hosted: true,
              problem: 'The jobs ask for ubuntu-latest, a GitHub-hosted runner.',
              add_runner: undefined,
            }),
          ],
        }),
      ),
      '/pool/repositories/octo/app?tab=jobs',
    );
    const p = await pane();
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Open Switch to crsp runners' }),
    );
    await waitFor(() => expect(document.getElementById('runs-on-pr')).toBeTruthy());
  });

  it('the Switch pane says what the next pull request does and what is fixed in crsp (CRSP709)', async () => {
    renderApp(
      world(
        needs({
          items: [
            need({
              id: 'db',
              status: 'needs_fix',
              action: 'change_workflow',
              labels: ['self-hosted', 'linux'],
              problem:
                "These jobs read the old pool's db.env file. The switch pull request adds the postgres service to the profile.",
              add_runner: undefined,
            }),
            need({ id: 'r' }),
          ],
        }),
      ),
      '/pool/repositories/octo/app?tab=steps',
    );
    const sw = (
      await screen.findByRole('heading', { name: 'Switch to crsp runners' })
    ).closest('.ds-pane') as HTMLElement;
    expect(within(sw).getByText('The next pull request changes:')).toBeTruthy();
    expect(
      within(sw).getAllByText(/adds the postgres service to the profile/).length,
    ).toBeGreaterThan(0);
    expect(
      within(sw).getByText(/You fix them in crsp, not in the repository/),
    ).toBeTruthy();
    expect(
      within(sw).getAllByText(/crsp places this runner itself/).length,
    ).toBeGreaterThan(0);
  });

  it('reads the needs again by itself, so a rescan the server did shows without a press (CRSP709)', async () => {
    const saved = TIMING.needsReadMs;
    TIMING.needsReadMs = 5;
    try {
      const api = world(needs());
      renderApp(api, '/pool/repositories/octo/app?tab=jobs');
      const p = await pane();
      await within(p).findByText('No runner takes Windows jobs.');
      api.on(
        'GET',
        '/api/v1/repositories/:id/needs',
        needs({
          status: 'ready',
          scanned_at: '2026-11-14T09:05:00Z',
          items: [
            need({
              status: 'ready',
              action: 'none',
              problem: undefined,
              add_runner: undefined,
            }),
          ],
        }),
      );
      await waitFor(() =>
        expect(within(p).queryByText('No runner takes Windows jobs.')).toBeNull(),
      );
      expect(within(p).getAllByText('Ready').length).toBeGreaterThan(0);
    } finally {
      TIMING.needsReadMs = saved;
    }
  });

  it('none has no button', async () => {
    renderApp(
      world(
        needs({
          status: 'ready',
          items: [
            need({
              status: 'ready',
              action: 'none',
              add_runner: undefined,
              problem: undefined,
            }),
          ],
        }),
      ),
      '/pool/repositories/octo/app?tab=jobs',
    );
    const p = await pane();
    await within(p).findByText(/^Checked /);
    expect(
      within(p).queryByRole('button', { name: /runner|machine|Runners/ }),
    ).toBeNull();
    // Only Scan again.
    expect(
      within(p)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toContain('Scan again');
  });

  it('Scan again is busy while it runs, says so, and shows the new result', async () => {
    let release: (v: unknown) => void = () => undefined;
    const api = world(needs()).on(
      'POST',
      '/api/v1/repositories/:id/needs/scan',
      () => new Promise((r) => (release = r)),
    );
    renderApp(api, '/pool/repositories/octo/app?tab=jobs');
    const p = await pane();
    fireEvent.click(await within(p).findByRole('button', { name: 'Scan again' }));
    const busy = await within(p).findByRole<HTMLButtonElement>('button', {
      name: 'Scanning',
    });
    expect(busy.disabled).toBe(true);
    release(
      needs({
        status: 'ready',
        items: [
          need({
            status: 'ready',
            action: 'none',
            add_runner: undefined,
            problem: undefined,
            served_by: ['r1'],
          }),
        ],
      }),
    );
    await waitFor(() => expect(within(p).getByText('r1')).toBeTruthy());
    expect(within(p).queryByRole('button', { name: 'Scanning' })).toBeNull();
    expect(api.count('POST', '/api/v1/repositories/7/needs/scan')).toBe(1);
  });

  it('a scan that fails says why and the old needs stay', async () => {
    const api = world(needs()).on('POST', '/api/v1/repositories/:id/needs/scan', () => {
      throw new Error('GitHub did not answer.');
    });
    renderApp(api, '/pool/repositories/octo/app?tab=jobs');
    const p = await pane();
    fireEvent.click(await within(p).findByRole('button', { name: 'Scan again' }));
    expect(await within(p).findByText(/^Could not scan\./)).toBeTruthy();
    expect(within(p).getByText('Nobody')).toBeTruthy();
  });

  it('a viewer cannot scan again, and the button says why', async () => {
    renderApp(
      world(needs(), repo, signedIn(viewer)),
      '/pool/repositories/octo/app?tab=jobs',
    );
    const p = await pane();
    const b = await within(p).findByRole<HTMLButtonElement>('button', {
      name: 'Scan again',
    });
    expect(b.disabled).toBe(true);
  });

  it('shows the error text of a scan that could not read the files', async () => {
    renderApp(
      world(
        needs({
          status: 'not_scanned',
          items: [],
          error: 'The App cannot read contents. Grant it Contents: read.',
        }),
      ),
      '/pool/repositories/octo/app?tab=jobs',
    );
    const p = await pane();
    expect(
      await within(p).findByText(
        'The last scan could not read the workflow files. The App cannot read contents. Grant it Contents: read.',
      ),
    ).toBeTruthy();
  });

  it('not scanned shows an empty state with Scan again as the next step', async () => {
    renderApp(
      world(needs({ status: 'not_scanned', items: [], scanned_at: undefined })),
      '/pool/repositories/octo/app?tab=jobs',
    );
    const p = await pane();
    expect(await within(p).findByText('Not checked yet.')).toBeTruthy();
    expect(within(p).getByText(/has not been scanned yet/)).toBeTruthy();
    expect(within(p).getByRole('button', { name: 'Scan again' })).toBeTruthy();
    expect(within(p).queryByRole('table')).toBeNull();
  });
});

describe('Add runners opens with the need filled in', () => {
  it('takes the system, machine, count and labels from the address, and the user may change them', async () => {
    const win = machine({ id: 'w1', name: 'win-1', os: 'windows' });
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine(), win] })
      .on('GET', '/api/v1/github/repositories', list(repository({ pool_on: true })));
    renderApp(
      api,
      '/pool/runners/add?os=windows&machine=w1&count=1&labels=self-hosted%2Cwindows%2Cgpu',
    );
    const labels = await screen.findByRole<HTMLInputElement>('textbox', {
      name: /^Labels/,
    });
    expect(labels.value).toBe('self-hosted,windows,gpu');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Windows' }).checked).toBe(
      true,
    );
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'win-1' }).checked).toBe(
      true,
    );
    fireEvent.change(labels, { target: { value: 'self-hosted' } });
    expect(labels.value).toBe('self-hosted');
  });

  it('without a machine takes the first machine that runs the system', async () => {
    const win = machine({ id: 'w1', name: 'win-1', os: 'windows' });
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine(), win] })
      .on('GET', '/api/v1/github/repositories', list());
    renderApp(api, '/pool/runners/add?os=windows&count=1');
    await screen.findByRole('textbox', { name: /^Labels/ });
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Windows' }).checked).toBe(
      true,
    );
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'win-1' }).checked).toBe(
      true,
    );
  });
});

describe('Done of Turn on says in one sentence whether the jobs run (CRSP514)', () => {
  const step = (state: string) => ({
    id: 's1',
    action: 'pool_on',
    text: 'Turn on octo/app',
    target: 'octo/app',
    repository_id: 7,
    needs_yes: false,
    state,
  });
  const plan = (state: string, s: string) => ({
    id: 'p1',
    area: 'repositories',
    state,
    created_at: 'x',
    created_by: 'octo',
    steps: [step(s)],
  });
  const off = repository({ pool_on: false });

  function turnOn(n: Needs | 'fail'): MockApi {
    return signedIn()
      .on('GET', '/api/v1/github/repositories', list(off))
      .on('POST', '/api/v1/repository-plans', plan('planned', 'planned'))
      .on('POST', '/api/v1/repository-plans/:id/apply', plan('done', 'done'))
      .on('GET', '/api/v1/repository-plans/:id', plan('done', 'done'))
      .on('GET', '/api/v1/runners', { items: [] })
      .on('GET', '/api/v1/repositories/:id/needs', () => {
        if (n === 'fail') throw new Error('no');
        return n;
      });
  }

  async function turnOnFromCheck() {
    await screen.findByRole('table', { name: 'Repositories to turn on' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('heading', { name: 'octo/app' });
    const go = screen.getByRole<HTMLButtonElement>('button', {
      name: /^Turn on 1 repository/,
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
  }

  it('says what is left at Review, and Done is not green while the fix waits', async () => {
    renderApp(turnOn(needs()), '/pool/repositories/turn-on?repo=7');
    await screen.findByRole('table', { name: 'Repositories to turn on' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText(
        /^1 fix is left: crsp places this runner itself in octo\/app\. Fix it here/,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/run on the pool now/)).toBeNull();
    const go = screen.getByRole<HTMLButtonElement>('button', {
      name: /^Turn on 1 repository/,
    });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    const said = await screen.findByText(
      'The pool is on for octo/app, but its jobs cannot run yet. 1 fix is left: press its button below.',
    );
    expect(said.closest('[data-tone]')?.getAttribute('data-tone')).toBe('needs-you');
  });

  it('says so when the repository can run its jobs', async () => {
    renderApp(
      turnOn(needs({ status: 'ready', items: [] })),
      '/pool/repositories/turn-on?repo=7',
    );
    await turnOnFromCheck();
    expect(
      await screen.findByText('The jobs of octo/app run on the pool now.'),
    ).toBeTruthy();
  });

  it('says it could not read the needs, and the turn on still stands', async () => {
    renderApp(turnOn('fail'), '/pool/repositories/turn-on?repo=7');
    await turnOnFromCheck();
    expect(
      await screen.findByText(
        'The pool is on for octo/app. Could not read what its jobs need: open it in Pool setup and scan again.',
      ),
    ).toBeTruthy();
  });
});
