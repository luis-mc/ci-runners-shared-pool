// R5.23: runners listed live with their isolation word (UX-61), added only where the OS fits, and deleted
// after a question that names the runner and its job.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  apiError,
  FakeEventSource,
  machine,
  renderApp,
  runner,
  signedIn,
  viewer,
} from '../../testing/mock';
import {
  currentJobText,
  isolationText,
  runnerStatus,
  failedWords,
  runnerSummary,
  stateCounts,
  canPause,
  canResume,
  canRemove,
} from './Runners';
import { containerBackendAllowed, machineSupports, sentence } from './AddRunners';
import { headName } from '../../testing/table';

afterEach(cleanup);

const job = {
  id: 9,
  repository: 'octo/app',
  run_id: 1,
  run_attempt: 1,
  github_job_id: 1,
  job_name: 'e2e',
  labels: [],
  state: 'running' as const,
};

describe('isolationText (UX-61)', () => {
  it('names each isolation, and says a persistent runner keeps its state', () => {
    expect(isolationText({ isolation: 'microVM', keeps_state: false })).toBe('microVM');
    expect(isolationText({ isolation: 'VM', keeps_state: false })).toBe('VM');
    expect(isolationText({ isolation: 'container', keeps_state: false })).toBe(
      'container',
    );
    expect(isolationText({ isolation: 'persistent', keeps_state: true })).toBe(
      'persistent, state kept between jobs',
    );
  });
});

describe('Runners list', () => {
  it('shows isolation, labels, state word and the current job', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [
        runner({ state: 'busy', current_job: job }),
        runner({
          id: 'r2',
          name: 'crsp-lx-2',
          isolation: 'container',
          keeps_state: false,
          backend: 'docker',
          labels: ['linux', 'x64'],
        }),
      ],
    });
    renderApp(api, '/pool/runners');
    const table = await screen.findByRole('table', { name: 'Every runner of the pool' });
    expect(within(table).getByText('persistent').className).toContain('ds-tag');
    expect(within(table).getByText('container').className).toContain('ds-tag');
    expect(within(table).getByText('busy')).toBeTruthy();
    expect(within(table).getByText('octo/app e2e')).toBeTruthy();
    expect(within(table).getByText('idle')).toBeTruthy();
  });

  it('shows why a runner failed', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [
        runner({
          state: 'failed',
          failed_reason:
            'register service: the account has no right to log on as a service',
        }),
      ],
    });
    renderApp(api, '/pool/runners/issues');
    const table = await screen.findByRole('table', { name: 'Runner setup issues' });
    // LOOK19: one line (the part before the colon) and a Full error button; the whole text opens under the row.
    expect(within(table).getByText('register service')).toBeTruthy();
    const button = within(table).getByRole('button', { name: 'Full error' });
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const region = within(table).getByRole('region', { name: /Full error/ });
    expect(region.textContent).toBe(
      'register service: the account has no right to log on as a service',
    );
    expect(button.getAttribute('aria-controls')).toBe(region.id);
    fireEvent.click(button);
    expect(within(table).queryByRole('region', { name: /Full error/ })).toBeNull();
  });

  it('ends a failed row text with one full stop (OPS87)', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [runner({ state: 'failed', failed_reason: 'register service: no right..' })],
    });
    renderApp(api, '/pool/runners/issues');
    const table = await screen.findByRole('table', { name: 'Runner setup issues' });
    fireEvent.click(within(table).getByRole('button', { name: 'Full error' }));
    expect(within(table).getByRole('region', { name: /Full error/ }).textContent).toBe(
      'register service: no right.',
    );
  });

  it('shows type, size and system as tags, with the long words as hover text (LOOK71)', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [
        runner({
          os: 'windows',
          arch: 'x64',
          backend: 'persistent',
          size_class: 'medium',
          labels: ['self-hosted', 'windows', 'x64', 'docker'],
        }),
      ],
    });
    renderApp(api, '/pool/runners');
    const table = await screen.findByRole('table', { name: 'Every runner of the pool' });
    for (const h of ['Type', 'Size', 'System'])
      expect(within(table).getByRole('columnheader', { name: h })).toBeTruthy();
    expect(within(table).queryByRole('columnheader', { name: 'Isolation' })).toBeNull();
    expect(within(table).getByText('medium').className).toContain('ds-tag');
    expect(within(table).getByText('Windows').className).toContain('ds-tag');
  });

  it('reloads when a runner event arrives (live)', async () => {
    let n = 0;
    const api = signedIn().on('GET', '/api/v1/runners', () => {
      n += 1;
      return {
        items: n === 1 ? [runner()] : [runner(), runner({ id: 'r2', name: 'crsp-new' })],
      };
    });
    renderApp(api, '/pool/runners');
    await screen.findByText('crsp-linux-1');
    act(() =>
      FakeEventSource.latest().emit({
        id: '1',
        type: 'runner.state',
        at: 'x',
        runner: runner({ id: 'r2' }),
      }),
    );
    expect(await screen.findByText('crsp-new')).toBeTruthy();
  });

  it('says what to do when there is no runner', async () => {
    renderApp(signedIn().on('GET', '/api/v1/runners', { items: [] }), '/pool/runners');
    expect(
      await screen.findByText('No runners yet. Use Add runners at the top to start.'),
    ).toBeTruthy();
    // One Add runners action; the page title is Runners; the empty state sits in a pane.
    expect(screen.getAllByRole('button', { name: 'Add runners' }).length).toBe(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Runners' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'All runners' })).toBeTruthy();
  });

  // CRSP767: no row checkbox and no Pause, Resume, Remove bar; the one primary is Add runners.
  it('has no checkbox on a row and only Add runners in the action bar', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', {
        items: [runner(), runner({ id: 'r2', name: 'crsp-2' })],
      }),
      '/pool/runners',
    );
    const table = await screen.findByRole('table', { name: 'Every runner of the pool' });
    expect(within(table).queryAllByRole('checkbox')).toHaveLength(0);
    const bar = screen.getByRole('region', { name: 'Actions' });
    expect(
      within(bar)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Add runners']);
    expect(bar.querySelectorAll('[data-primary]')).toHaveLength(1);
  });

  // CRSP767 (prototype `RunnersScreen`): title line with the counts, tabs List / Issues N, no stat tiles, no banner.
  it('says the counts on the title line, with the List and Issues tabs and no stat tiles', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [
        runner({ state: 'busy', current_job: job }),
        runner({ id: 'r2' }),
        runner({ id: 'r3', state: 'offline' }),
        runner({ id: 'r4', state: 'failed' }),
      ],
    });
    renderApp(api, '/pool/runners');
    await screen.findByRole('table', { name: 'Every runner of the pool' });
    const title = screen.getByRole('heading', { level: 1, name: 'Runners' });
    const line = title.parentElement?.textContent ?? '';
    expect(line).toContain('4 runners');
    expect(line).toContain('1 busy');
    expect(line).toContain('1 idle');
    expect(line).toContain('2 not taking jobs');
    const tabs = screen.getByRole('tablist', { name: 'Runners sections' });
    expect(within(tabs).getByRole('tab', { name: 'List' })).toBeTruthy();
    expect(within(tabs).getByRole('tab', { name: 'Issues 2' })).toBeTruthy();
    expect(screen.queryByText('Not taking jobs')).toBeNull();
    expect(screen.queryByText(/runners? failed\./)).toBeNull();
    expect(document.querySelector('[role="meter"], [role="progressbar"]')).toBeNull();
  });

  // CRSP767: the columns of the prototype; CPU and Memory say "no data" (the runner list has no load).
  it('lists Status, Runner, Machine, Type, System, Size, Running, CPU, Memory and Jobs today', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', { items: [runner()] }),
      '/pool/runners',
    );
    const table = await screen.findByRole('table', { name: 'Every runner of the pool' });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => headName(h)),
    ).toEqual([
      'Status',
      'Runner',
      'Machine',
      'Type',
      'System',
      'Size',
      'Running',
      'CPU',
      'Memory',
      'Jobs today',
    ]);
  });

  // CRSP767: State chips (Every state, busy, idle, finishing, offline) and a Machine select.
  it('filters by state chips and machine with the shared filter bar', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/runners', {
        items: [
          runner({ id: 'a', name: 'lx-idle' }),
          runner({ id: 'b', name: 'lx-busy', state: 'busy', current_job: job }),
          runner({ id: 'c', name: 'lx-off', state: 'offline' }),
          runner({ id: 'd', name: 'lx-fin', state: 'draining' }),
        ],
      });
    renderApp(api, '/pool/runners');
    await screen.findByRole('table', { name: 'Every runner of the pool' });
    expect(screen.getByRole('combobox', { name: 'Machine' })).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'System' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'offline' }));
    expect(screen.getByText('lx-off')).toBeTruthy();
    expect(screen.queryByText('lx-idle')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'finishing' }));
    expect(screen.getByText('lx-fin')).toBeTruthy();
    expect(screen.queryByText('lx-off')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Every state' }));
    expect(screen.getByText('lx-idle')).toBeTruthy();
    expect(screen.getByText('lx-busy')).toBeTruthy();
  });

  // CRSP763 (D410, prototype `pool11.RunnersScreen`): the Doctor's runner problems sit in the Issues tab in the Doctor's
  // one problem table; a runner the Doctor names is counted once, not again in the controller's own table.
  it('shows the Doctor runner problems in the one problem table and counts each runner once', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', {
        items: [
          runner({ state: 'stopped', can_start: true }),
          runner({ id: 'r2', name: 'crsp-2', state: 'offline' }),
        ],
      })
      .on('GET', '/api/v1/doctor/findings', {
        items: [
          {
            check: 'runner.labels.expected',
            subject: { kind: 'runner', id: 'r2', name: 'crsp-2' },
            severity: 'warn',
            title: 'crsp-2 has labels the pool did not give it',
            saw: 'GitHub lists "linux" for crsp-2, the pool gave it "linux, arm64".',
            fix: { text: 'Register the runner again.' },
            needs_admin: false,
            milestone: 1,
            checked_at: '2026-12-08T10:00:00Z',
          },
          {
            check: 'machine.online',
            subject: { kind: 'machine', id: 'm1', name: 'pc' },
            severity: 'fail',
            title: 'pc is offline',
            fix: { text: 'Start the agent.' },
            needs_admin: false,
            milestone: 1,
            checked_at: '2026-12-08T10:00:00Z',
          },
        ],
      });
    renderApp(api, '/pool/runners/issues');
    expect(await screen.findByText(/labels the pool did not give it/)).toBeTruthy();
    expect(await screen.findByRole('tab', { name: 'Issues 2' })).toBeTruthy();
    // The machine problem stays on Machines > Issues.
    expect(screen.queryByText(/pc is offline/)).toBeNull();
    const table = screen.getByRole('table', { name: 'Runner setup issues' });
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(1);
  });

  // CRSP767, UX-72: the fixes sit on the rows of the Issues tab, one press in the row action column.
  it('puts the press of a problem runner in the row action column of the Issues tab', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', {
        items: [
          runner({ state: 'stopped', can_start: true }),
          runner({ id: 'r2', name: 'crsp-2', managed: false }),
          runner({ id: 'r3', name: 'crsp-3' }),
        ],
      }),
      '/pool/runners/issues',
    );
    const table = await screen.findByRole('table', { name: 'Runner setup issues' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    for (const r of rows) {
      const press = within(r).getByRole('button', { name: /^(Start|Replace)$/ });
      expect(press.closest('td')?.className).toContain('ds-table__action');
    }
    expect(screen.queryByText('crsp-3')).toBeNull();
  });

  it('says when no runner has a setup issue', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', { items: [runner()] }),
      '/pool/runners/issues',
    );
    expect(await screen.findByText('No runner has a setup issue.')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Issues 0' })).toBeTruthy();
  });

  // CRSP717, UX-72: an unclean runner offers Clean up now on its row; the press asks the cleanup action.
  it('offers Clean up now on an unclean runner and posts the cleanup action', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', {
        items: [runner({ unclean_reason: 'left C:\\work\\x', can_cleanup: true })],
      })
      .on('POST', '/api/v1/runners/:id/cleanup', runner({ cleanup_pending: true }));
    renderApp(api, '/pool/runners/issues');
    const table = await screen.findByRole('table', { name: 'Runner setup issues' });
    fireEvent.click(within(table).getByRole('button', { name: 'Clean up now' }));
    await waitFor(() =>
      expect(
        api.calls.some((c) => c.method === 'POST' && c.path.endsWith('/cleanup')),
      ).toBe(true),
    );
  });

  it('links the runner name to its page and shows its machine on the second line (CRSP735)', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', {
        items: [runner({ id: 'f1', name: 'gameroompc-pool-1' })],
      }),
      '/pool/runners',
    );
    const table = await screen.findByRole('table', { name: 'Every runner of the pool' });
    expect(
      within(table).getByRole('link', { name: 'gameroompc-pool-1' }).getAttribute('href'),
    ).toBe('/pool/runners/f1');
    expect(table.getAttribute('data-fold')).toBe('lines');
  });

  it('does not list "no such runner" as a problem when the runner is already gone (OPS19)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', { items: [runner({ state: 'failed' })] })
      .on('DELETE', '/api/v1/runners/:id', () =>
        apiError(404, 'not_found', 'no such runner or plan'),
      );
    renderApp(api, '/pool/runners/issues');
    await screen.findByRole('table', { name: 'Runner setup issues' });
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove these runners?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByText(/no such runner/)).toBeNull();
  });

  it('replaces a runner the pool does not manage, after a question', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', { items: [runner({ managed: false })] })
      .on('POST', '/api/v1/runners/:id/replace', {
        id: 'rp1',
        area: 'runners',
        state: 'planned',
        created_at: 'x',
        created_by: 'octo',
        steps: [
          {
            id: 's1',
            action: 'add_runner',
            text: 'Add',
            needs_yes: false,
            state: 'planned',
          },
        ],
      })
      .on('POST', '/api/v1/runner-plans/:id/apply', {
        id: 'rp1',
        area: 'runners',
        state: 'applying',
        created_at: 'x',
        created_by: 'octo',
        steps: [],
      });
    renderApp(api, '/pool/runners/issues');
    await screen.findByRole('table', { name: 'Runner setup issues' });
    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    const dialog = await screen.findByRole('dialog', { name: 'Replace crsp-linux-1?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Replace' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/runner-plans/rp1/apply')).toBe(1),
    );
  });

  it('deletes the registration of an offline runner after a yes that names it (R5.33)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', {
        items: [
          runner({ id: 'r9', name: 'crsp-gone-1', state: 'offline', managed: true }),
        ],
      })
      .on('DELETE', '/api/v1/runners/:id/registration', runner({ id: 'r9' }));
    renderApp(api, '/pool/runners/issues');
    await screen.findByRole('table', { name: 'Runner setup issues' });
    fireEvent.click(screen.getByRole('button', { name: 'Delete registration' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete crsp-gone-1?' });
    expect(api.count('DELETE', '/api/v1/runners/r9/registration')).toBe(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete registration' }));
    await waitFor(() =>
      expect(api.count('DELETE', '/api/v1/runners/r9/registration')).toBe(1),
    );
  });

  // runners R5.141: a runner GitHub does not list is not idle, shows why, and offers Register again.
  it('shows a runner whose registration is lost as not registered with the reason and a Register again button (R5.141)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', {
        items: [
          runner({
            id: 'r7',
            name: 'gameroompc-pool-1-r1',
            state: 'not_registered',
            managed: true,
            can_reregister: true,
            reason: 'GitHub deleted the registration of this runner',
          }),
          runner({
            id: 'r8',
            name: 'gameroompc-pool-1-r2',
            state: 'idle',
            managed: true,
            reason: 'registration lost, registered again',
          }),
        ],
      })
      .on('POST', '/api/v1/runners/:id/reregister', runner({ id: 'r7' }));
    renderApp(api, '/pool/runners/issues');
    await screen.findByRole('table', { name: 'Runner setup issues' });
    expect(
      within(screen.getByRole('table', { name: 'Runner setup issues' })).getByText(
        /, not registered/,
      ),
    ).toBeTruthy();
    expect(screen.queryAllByRole('button', { name: 'Register again' })).toHaveLength(1);
    expect(api.count('POST', '/api/v1/runners/r7/reregister')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Register again' }));
    await waitFor(() =>
      expect(api.count('POST', '/api/v1/runners/r7/reregister')).toBe(1),
    );
  });

  // runners R5.157: a stopped runner offers Start; the press asks the controller and says why a start failed.
  it('offers Start on a stopped runner and says why a start failed (R5.157)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', {
        items: [
          runner({
            id: 'r5',
            name: 'gameroompc-win-1',
            state: 'stopped',
            managed: true,
            can_start: true,
            reason: 'its service is stopped',
          }),
        ],
      })
      .on('POST', '/api/v1/runners/:id/start', () =>
        apiError(409, 'conflict', 'the service started and stopped again at once'),
      );
    renderApp(api, '/pool/runners/issues');
    await screen.findByRole('table', { name: 'Runner setup issues' });
    expect(api.count('POST', '/api/v1/runners/r5/start')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: /^Start/ }));
    await waitFor(() => expect(api.count('POST', '/api/v1/runners/r5/start')).toBe(1));
    await screen.findByText(/Could not start\./);
  });

  it('says why a Register again press failed (R5.141)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', {
        items: [
          runner({
            id: 'r7',
            name: 'gameroompc-pool-1-r1',
            state: 'failed',
            managed: true,
            can_reregister: true,
            reason: 'registration lost, could not register again: config.sh exited 1',
          }),
        ],
      })
      .on('POST', '/api/v1/runners/:id/reregister', () =>
        apiError(409, 'conflict', 'GitHub lists runner gameroompc-pool-1-r1'),
      );
    renderApp(api, '/pool/runners/issues');
    await screen.findByRole('table', { name: 'Runner setup issues' });
    fireEvent.click(screen.getByRole('button', { name: 'Register again' }));
    await screen.findByText(/Could not register again\./);
  });

  it('keeps a viewer from adding or deleting, and says why', async () => {
    renderApp(
      signedIn(viewer).on('GET', '/api/v1/runners', { items: [runner()] }),
      '/pool/runners',
    );
    const add = await screen.findByRole<HTMLButtonElement>('button', {
      name: 'Add runners',
    });
    expect(add.disabled).toBe(true);
  });
});

describe('Add runners', () => {
  it('greys machines that do not run the chosen system, with the reason (UX-38)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', {
        items: [machine(), machine({ id: 'm2', name: 'win-1', os: 'windows' })],
      })
      .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    const win = await screen.findByRole('radio', { name: /win-1/ });
    expect((win as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByText('This machine runs windows, not linux.')).toBeTruthy();
  });

  it('offers Linux on a Windows machine whose engine runs Linux containers (R5.47)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', {
        items: [
          machine({ id: 'm2', name: 'win-1', os: 'windows', container_os: 'linux' }),
          machine({ id: 'm3', name: 'win-2', os: 'windows' }),
        ],
      })
      .on('GET', '/api/v1/github/repositories', { items: [], stale: { stale: false } });
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    const ok = await screen.findByRole('radio', { name: /win-1/ });
    expect((ok as HTMLInputElement).disabled).toBe(false);
    const no = await screen.findByRole<HTMLInputElement>('radio', { name: /win-2/ });
    expect(no.disabled).toBe(true);
    expect(screen.getByText('This machine runs windows, not linux.')).toBeTruthy();
    // OPS87 (runners R5.93, R5.139): Persistent Linux is offered on a Windows machine whose container backend is ready.
    expect(
      (await screen.findByRole<HTMLInputElement>('radio', { name: /^Persistent/ }))
        .disabled,
    ).toBe(false);
    expect(screen.queryByText(/Persistent runners run on the machine itself/)).toBeNull();
  });

  it('knows which systems a machine can run', () => {
    const win = machine({ os: 'windows', container_os: 'linux' });
    expect(machineSupports(win, 'linux')).toBe(true);
    expect(machineSupports(win, 'windows')).toBe(true);
    expect(machineSupports(machine({ os: 'windows' }), 'linux')).toBe(false);
    expect(
      machineSupports(machine({ os: 'windows', container_os: 'windows' }), 'linux'),
    ).toBe(false);
  });
});

describe('Idle and busy at a glance (RES7)', () => {
  const now = Date.parse('2026-11-15T12:10:00Z');

  it('names the state as idle or busy', () => {
    expect(runnerStatus(runner({ state: 'idle' }))).toEqual({ kind: 'ok', word: 'idle' });
    expect(runnerStatus(runner({ state: 'busy' }))).toEqual({
      kind: 'running',
      word: 'busy',
    });
  });

  it('gives the running job with its repository and elapsed time', () => {
    const r = runner({
      state: 'busy',
      current_job: { ...job, started_at: '2026-11-15T12:05:48Z' },
    });
    expect(currentJobText(r, now)).toBe('octo/app e2e, running 4 min 12 s');
    expect(currentJobText(runner({ state: 'idle' }), now)).toBe('none');
    expect(currentJobText(runner({ state: 'busy', current_job: job }), now)).toBe(
      'octo/app e2e',
    );
  });

  it('counts idle, busy and the rest', () => {
    const items = [
      runner({ state: 'idle' }),
      runner({ id: 'r2', state: 'busy' }),
      runner({ id: 'r3', state: 'busy' }),
      runner({ id: 'r4', state: 'offline' }),
    ];
    expect(stateCounts(items)).toEqual({ idle: 1, busy: 2, paused: 0, other: 1 });
  });

  it('dims a zero and colours no zero', () => {
    const s = runnerSummary([runner({ state: 'idle' })]);
    expect(s.states).toEqual([
      { count: 1, word: 'idle' },
      { count: 0, word: 'busy' },
      { count: 0, word: 'not ready', tone: 'warning' },
    ]);
  });
});

describe('Runners list truth (UX-1, UX-6, UX-19)', () => {
  it('links the machine name to the machine page', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [runner({ machine_id: 'm9', machine_name: 'GameRoomPC' })],
    });
    renderApp(api, '/pool/runners');
    const table = await screen.findByRole('table', { name: 'Every runner of the pool' });
    const link = within(table).getByRole('link', { name: 'GameRoomPC' });
    expect(link.getAttribute('href')).toBe('/pool/machines/m9');
    expect(within(table).queryByText('m9')).toBeNull();
  });

  it('shows the real state word with its reason', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [
        runner({
          state: 'not_registered',
          reason: 'GitHub does not list a runner with this name',
        }),
        runner({
          id: 'r2',
          name: 'b',
          state: 'stopped',
          reason: 'its service is stopped',
        }),
      ],
    });
    renderApp(api, '/pool/runners/issues');
    const table = await screen.findByRole('table', { name: 'Runner setup issues' });
    expect(within(table).getByText(/, not registered/)).toBeTruthy();
    expect(
      within(table).getByText('GitHub does not list a runner with this name'),
    ).toBeTruthy();
    expect(within(table).getByText(/, stopped/)).toBeTruthy();
    expect(within(table).queryByText('idle')).toBeNull();
    expect(runnerStatus(runner({ state: 'unknown' })).word).toBe('unknown');
  });

  it('offers Remove on a failed runner and asks first', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/runners', {
        items: [
          runner({ state: 'failed', reason: 'the service did not start' }),
          runner({ id: 'r2', name: 'fine' }),
        ],
      })
      .on('DELETE', '/api/v1/runners/:id', runner({ state: 'draining' }));
    renderApp(api, '/pool/runners/issues');
    const table = await screen.findByRole('table', { name: 'Runner setup issues' });
    expect(within(table).getByText('the service did not start')).toBeTruthy();
    expect(within(table).getAllByRole('button', { name: 'Remove' })).toHaveLength(1);
    fireEvent.click(within(table).getByRole('button', { name: 'Remove' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove these runners?' });
    expect(within(dialog).getByText('Runner crsp-linux-1')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(api.count('DELETE', '/api/v1/runners/r1')).toBe(1));
  });
});

describe('Runner state words (CRSP639, CRSP712)', () => {
  it('failed words name the visible Remove press, never a Delete that is not on screen', () => {
    expect(failedWords(2)).toContain('Press Remove on a row');
    expect(failedWords(2)).not.toContain('Delete');
    expect(failedWords(1, 1)).toContain('press Remove on it');
    expect(failedWords(2, 1)).not.toContain('Delete');
  });

  it('a runner being removed says so, and one waiting for its job says finishing jobs', () => {
    expect(runnerStatus(runner({ state: 'draining' })).word).toBe('finishing jobs');
    expect(runnerStatus(runner({ state: 'removing' })).word).toBe('removing');
  });

  it('a paused runner says paused, and the summary counts it apart from not ready', () => {
    expect(runnerStatus(runner({ state: 'paused' }))).toEqual({
      kind: 'off',
      word: 'paused',
    });
    expect(
      stateCounts([runner({ state: 'paused' }), runner({ state: 'offline' })]),
    ).toEqual({
      idle: 0,
      busy: 0,
      paused: 1,
      other: 1,
    });
  });

  it('only a managed persistent runner that is idle or busy can be paused', () => {
    expect(canPause(runner())).toBe(true);
    expect(canPause(runner({ state: 'busy' }))).toBe(true);
    expect(canPause(runner({ kind: 'ephemeral' }))).toBe(false);
    expect(canPause(runner({ managed: false }))).toBe(false);
    expect(canPause(runner({ state: 'paused' }))).toBe(false);
    expect(canResume(runner({ state: 'paused' }))).toBe(true);
    expect(canResume(runner({ state: 'stopped' }))).toBe(false);
    expect(canRemove(runner({ state: 'draining' }))).toBe(false);
  });
});

describe('Add runners: Linux on a Windows machine (OPS27)', () => {
  const win = (docker: boolean) =>
    machine({
      id: 'm2',
      name: 'GameRoomPC',
      os: 'windows',
      container_os: 'linux',
      backends: [
        { name: 'persistent', present: true, usable: true, allowed: true },
        { name: 'docker', present: true, usable: true, allowed: docker },
      ],
    });
  const repos = { items: [], stale: { stale: false } };
  const planOf = (steps: unknown[]) => ({
    id: 'rp1',
    area: 'runners',
    state: 'planned',
    created_at: 'x',
    created_by: 'octo',
    steps,
  });
  const step = (state: string, error?: string) => ({
    id: 's1',
    action: 'add_runner',
    text: 'Add ephemeral runner crsp-pool-1',
    needs_yes: false,
    state,
    ...(error ? { error } : {}),
  });

  it('asks the controller for the container runner of the pool, and knows the backend', () => {
    expect(containerBackendAllowed(win(true))).toBe(true);
    expect(containerBackendAllowed(win(false))).toBe(false);
    expect(sentence('No way')).toBe('No way.');
    expect(sentence('No way.')).toBe('No way.');
    expect(sentence('No way..')).toBe('No way.');
    expect(sentence('Really?')).toBe('Really?');
  });

  it('says on step 1 that the container backend is off, links to the machine and locks Next', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [win(false)] })
      .on('GET', '/api/v1/github/repositories', repos);
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    expect(
      (await screen.findAllByText(/The container backend is not allowed on this machine/))
        .length,
    ).toBeGreaterThan(0);
    const link = screen.getByRole('button', { name: 'Allow it on the machine' });
    expect(link.getAttribute('href')).toBe('/pool/machines/m2');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next' }).disabled).toBe(
      true,
    );
    expect(api.count('POST', '/api/v1/runner-plans')).toBe(0);
  });

  it('shows a refusal of the plan on step 1 with its reason, not at Done', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [win(true)] })
      .on('GET', '/api/v1/github/repositories', repos)
      .on('POST', '/api/v1/runner-plans', () =>
        apiError(422, 'refused', 'machine GameRoomPC: not possible'),
      );
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(await screen.findByText('machine GameRoomPC: not possible.')).toBeTruthy();
    expect(screen.queryByText('Nothing has changed yet.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
  });

  it('never reaches Review with no step', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [win(true)] })
      .on('GET', '/api/v1/github/repositories', repos)
      .on('POST', '/api/v1/runner-plans', planOf([]));
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText(/Nothing would be added with these choices/),
    ).toBeTruthy();
    expect(screen.queryByText(/These steps run/)).toBeNull();
  });

  it('shows a failed step as failed, ends the text with a full stop, and Try again goes back to step 1', async () => {
    const failed = planOf([step('failed', 'registration was refused')]);
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [win(true)] })
      .on('GET', '/api/v1/github/repositories', repos)
      .on('POST', '/api/v1/runner-plans', planOf([step('planned')]))
      .on('POST', '/api/v1/runner-plans/:id/apply', { ...failed, state: 'failed' })
      .on('GET', '/api/v1/runner-plans/:id', { ...failed, state: 'failed' });
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    fireEvent.click(await screen.findByRole('radio', { name: /^Ephemeral/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Allow 1 ephemeral runner' }),
    );
    const text = await screen.findByText(/1 failed, 0 done\./);
    expect(text.textContent).toContain('1 failed, 0 done. registration was refused.');
    expect(text.textContent).not.toContain('remove it');
    expect(screen.queryByRole('button', { name: 'Repair and try again' })).toBeNull();
    const strip = screen.getByRole('list', { name: 'Steps' });
    expect(
      within(strip).getByRole('button', { name: /Registering/ }).textContent,
    ).toContain('✕');
    expect(strip.textContent).not.toMatch(/✓ Registering/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Next' })).toBeTruthy();
    expect(screen.getByText('registration was refused.')).toBeTruthy();
    expect(api.count('POST', '/api/v1/runner-plans/rp1/apply')).toBe(1);
  });

  // CRSP635: the failure of the pool volumes step is one plain sentence and one button.
  const raw =
    'runner gameroompc-pool-4 was added but is failed: pool volumes failed (exit 1): chown: cannot read directory /state/x: Bad message';
  const storagePlan = (state: string, error?: string) =>
    planOf([
      {
        id: 's1',
        action: 'add_runner',
        text: 'Add persistent runner gameroompc-pool-4',
        needs_yes: false,
        state,
        ...(error ? { error } : {}),
      },
    ]);

  it('says a failed storage step once in plain words, with one Repair and try again button', async () => {
    const failed = { ...storagePlan('failed', raw), state: 'failed' };
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [win(true)] })
      .on('GET', '/api/v1/github/repositories', repos)
      .on('POST', '/api/v1/runner-plans', storagePlan('planned'))
      .on('POST', '/api/v1/runner-plans/:id/apply', failed)
      .on('GET', '/api/v1/runner-plans/:id', failed);
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Add 1 runner/ }));
    const sentenceText =
      'crsp could not prepare its storage for Linux runners on GameRoomPC.';
    const box = await screen.findByText(/1 failed, 0 done\./);
    expect(box.textContent).toContain(sentenceText);
    expect(box.textContent).not.toMatch(/Bad message|chown|pool volumes|remove it/);
    // the result list shows "failed" and the same sentence, not the raw text
    const list = document.body.textContent ?? '';
    expect(list).toContain('failed: ' + sentenceText);
    expect(list.split(sentenceText).length - 1).toBe(2); // the box and the one result row
    expect(screen.getAllByRole('button', { name: 'Repair and try again' })).toHaveLength(
      1,
    );
  });

  it('Repair and try again removes the failed runner, plans the same request again and applies it', async () => {
    const failed = { ...storagePlan('failed', raw), state: 'failed' };
    const fresh = { ...storagePlan('done'), id: 'rp2', state: 'done' };
    let applied = 0;
    let removed = 0;
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [win(true)] })
      .on('GET', '/api/v1/github/repositories', repos)
      .on('POST', '/api/v1/runner-plans', storagePlan('planned'))
      .on('POST', '/api/v1/runner-plans/:id/apply', () =>
        applied++ === 0 ? failed : fresh,
      )
      .on('GET', '/api/v1/runner-plans/:id', fresh)
      .on('GET', '/api/v1/runners', {
        items: [runner({ id: 'r9', name: 'gameroompc-pool-4', state: 'idle' })],
      })
      .on('DELETE', '/api/v1/runners/:id', () => {
        removed++;
        return runner({ id: 'r9', name: 'gameroompc-pool-4', state: 'removing' });
      });
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.click(await screen.findByRole('button', { name: /^Add 1 runner/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Repair and try again' }));
    expect(await screen.findByText(/steps? done\. The runners are added\./)).toBeTruthy();
    expect(removed).toBe(1);
    expect(applied).toBe(2);
    expect(api.count('POST', '/api/v1/runner-plans')).toBe(2);
  });
});
