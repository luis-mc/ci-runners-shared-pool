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

/** Next of the Needs step turns on once every repository's needs are read (CRSP512 B). */
async function pressNext() {
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(
      false,
    ),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
}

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
  (
    await screen.findByRole('heading', { level: 2, name: 'What this repository needs' })
  ).closest('.ds-pane') as HTMLElement;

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
    ).toBe('/setup/runners/add?os=windows&machine=m1&count=1&labels=a%2Cb');
    expect(repairPath(7, 'octo/app')).toBe(
      '/setup/pool/change?to=repair&repo=7&return=%2Fsetup%2Fpool%2Focto%2Fapp%23needs',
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
      '/setup/pool/octo/app',
    );
    const p = await pane();
    expect(await within(p).findByText(/^Scanned /)).toBeTruthy();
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
    // The ready row has no button of its own: one next step for the row that needs it.
    expect(within(p).getAllByRole('button', { name: 'Add this runner' })).toHaveLength(1);
  });

  it('add_runner opens the Add runners wizard prefilled', async () => {
    renderApp(world(needs()), '/setup/pool/octo/app');
    const p = await pane();
    const a = await within(p).findByRole('button', { name: 'Add this runner' });
    expect(a.getAttribute('href')).toBe(
      '/setup/runners/add?os=windows&machine=m1&count=1&labels=self-hosted%2Cwindows&return=%2Fsetup%2Fpool%2Focto%2Fapp%23needs',
    );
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
      '/setup/pool/octo/app',
    );
    const p = await pane();
    expect(
      (await within(p).findByRole('button', { name: 'Add a machine' })).getAttribute(
        'href',
      ),
    ).toBe('/setup/machines/add');
    expect(
      within(p).getByRole('button', { name: 'Open Runners' }).getAttribute('href'),
    ).toBe('/setup/runners');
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
      .on('GET', '/api/v1/repository-plans/:id', plan('done', 'done'));
    renderApp(api, '/setup/pool/octo/app#needs');
    const p = await pane();
    fireEvent.click(
      await within(p).findByRole('button', { name: 'Fix the labels and variables' }),
    );
    expect(await screen.findByText('These will be repaired')).toBeTruthy();
    expect(bodies[0]).toEqual({ changes: [{ repository_id: 7, pool: 'repair' }] });
    // Nothing has been applied while the plan is only shown.
    expect(api.count('POST', '/api/v1/repository-plans/:id/apply')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: /^Repair 1 repository/ }));
    // The shared Needs step reads the needs again before Done (CRSP512 B).
    expect(
      await screen.findByText('Every job of this repository has a runner.'),
    ).toBeTruthy();
    await pressNext();
    expect(await screen.findByText('1 repository repaired.')).toBeTruthy();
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
      '/setup/pool/octo/app',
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
    expect(within(p).getByRole('button', { name: 'Open Hosted fallback' })).toBeTruthy();
    expect(document.getElementById('hosted-fallback')).toBeTruthy();
    expect(document.getElementById('runs-on-pr')).toBeTruthy();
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
      '/setup/pool/octo/app',
    );
    const p = await pane();
    await within(p).findByText(/^Scanned /);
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
    renderApp(api, '/setup/pool/octo/app');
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
    renderApp(api, '/setup/pool/octo/app');
    const p = await pane();
    fireEvent.click(await within(p).findByRole('button', { name: 'Scan again' }));
    expect(await within(p).findByText(/^Could not scan\./)).toBeTruthy();
    expect(within(p).getByText('Nobody')).toBeTruthy();
  });

  it('a viewer cannot scan again, and the button says why', async () => {
    renderApp(world(needs(), repo, signedIn(viewer)), '/setup/pool/octo/app');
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
      '/setup/pool/octo/app',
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
      '/setup/pool/octo/app',
    );
    const p = await pane();
    expect(await within(p).findByText('Not scanned yet.')).toBeTruthy();
    expect(within(p).getByText(/has not been scanned yet/)).toBeTruthy();
    expect(within(p).getByRole('button', { name: 'Scan again' })).toBeTruthy();
    expect(within(p).queryByRole('table')).toBeNull();
  });
});

describe('Pool setup says what the repositories can run', () => {
  const r = (id: number, name: string, over: Partial<Schemas['Repository']> = {}) =>
    repository({ id, full_name: `octo/${name}`, name, pool_on: true, ...over });
  const setup = (...items: Schemas['Repository'][]) =>
    signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/runners', { items: [] })
      .on('GET', '/api/v1/github/repositories', list(...items));

  it('shows a plain status per repository and drops "all well" while one cannot run jobs', async () => {
    renderApp(
      setup(
        r(1, 'a', { needs_status: 'ready' }),
        r(2, 'b', { needs_status: 'needs_runner' }),
        r(3, 'c', { needs_status: 'needs_fix' }),
        r(4, 'd', { needs_status: 'not_served' }),
        r(5, 'e', { needs_status: 'not_scanned' }),
      ),
      '/setup/pool',
    );
    const using = await screen.findByRole('region', { name: /^Using the pool/ });
    for (const word of [
      'ready',
      'needs a runner',
      'needs a fix',
      'runs on GitHub only',
      'not scanned',
    ])
      expect(within(using).getByText(word)).toBeTruthy();
    expect(await screen.findByText('1 of 5')).toBeTruthy();
    expect(screen.getByText('can run jobs')).toBeTruthy();
    expect(screen.getByText('4 not ready')).toBeTruthy();
    expect(screen.queryByText('all well')).toBeNull();
  });

  it('keeps "all well" when every repository that uses the pool is ready', async () => {
    renderApp(setup(r(1, 'a', { needs_status: 'ready' })), '/setup/pool');
    expect(await screen.findByText('1 of 1')).toBeTruthy();
    expect(screen.getByText('all well')).toBeTruthy();
  });

  it('Setup > Summary counts the repositories that can run jobs', async () => {
    renderApp(
      setup(
        r(1, 'a', { needs_status: 'ready' }),
        r(2, 'b', { needs_status: 'needs_runner' }),
      ),
      '/setup',
    );
    expect(
      await screen.findByText(
        '1 of 2 repositories can run jobs. Open Pool setup to see what the others need.',
      ),
    ).toBeTruthy();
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
      '/setup/runners/add?os=windows&machine=w1&count=1&labels=self-hosted%2Cwindows%2Cgpu',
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
    renderApp(api, '/setup/runners/add?os=windows&count=1');
    await screen.findByRole('textbox', { name: /^Labels/ });
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Windows' }).checked).toBe(
      true,
    );
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'win-1' }).checked).toBe(
      true,
    );
  });
});

describe('Done of Turn on the pool shows what the pool can run now', () => {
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
      .on('GET', '/api/v1/repositories/:id/needs', () => {
        if (n === 'fail') throw new Error('no');
        return n;
      });
  }

  it('does not reach Done while a repository waits for a fix, and says what is left (CRSP512 B)', async () => {
    renderApp(turnOn(needs()), '/setup/pool/turn-on?repo=7');
    await screen.findByRole('table', { name: 'Repositories to turn on' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Turn on 1 repository/ }));
    await screen.findByRole('heading', { name: 'octo/app' });
    expect(
      await screen.findByText(
        '1 fix is left: Add this runner in octo/app. Done comes once the jobs can start.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(
      true,
    );
    expect(screen.queryByText(/The pool is on for /)).toBeNull();
    expect(screen.queryByText('What now?')).toBeNull();
  });

  it('says so when the repository can run its jobs', async () => {
    renderApp(
      turnOn(needs({ status: 'ready', items: [] })),
      '/setup/pool/turn-on?repo=7',
    );
    await screen.findByRole('table', { name: 'Repositories to turn on' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Turn on 1 repository/ }));
    await screen.findByRole('heading', { name: 'octo/app' });
    await screen.findByText('No job in the workflow files asks for a runner.');
    await pressNext();
    expect(await screen.findByText('This repository can run its jobs.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'See what it needs' })).toBeNull();
  });

  it('says it could not read the needs, and the turn on still stands', async () => {
    renderApp(turnOn('fail'), '/setup/pool/turn-on?repo=7');
    await screen.findByRole('table', { name: 'Repositories to turn on' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Turn on 1 repository/ }));
    await screen.findByRole('heading', { name: 'octo/app' });
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled,
      ).toBe(false),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText(/Could not read what one repository needs/),
    ).toBeTruthy();
    expect(screen.getByText(/The pool is on for /)).toBeTruthy();
  });
});
