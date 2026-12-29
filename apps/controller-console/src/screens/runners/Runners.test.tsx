// R5.23: runners listed live with their isolation word (UX-61), added only where the OS fits, and deleted
// after a question that names the runner and its job.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  apiError,
  FakeEventSource,
  machine,
  registration,
  renderApp,
  runner,
  signedIn,
} from '../../testing/mock';
import {
  isolationText,
  runnerStatus,
  failedWords,
  stateChipOf,
  canPause,
  canResume,
  canRemove,
} from './Runners';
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
      'persistent, keeps state between jobs',
    );
  });
});

describe('Runners list', () => {
  // LOOK509 (D693: the list holds every record; Kind and the four state words replace the isolation tags and online-only words).
  it('names the kind of each slot and its state in four words, with the job of a busy slot', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [
        runner({ state: 'busy', current_job: job }),
        runner({ id: 'r2', name: 'crsp-lx-2' }),
      ],
    });
    renderApp(api, '/pool/runners');
    const table = await screen.findByRole('table', {
      name: 'Every runner record of the pool',
    });
    expect(within(table).getAllByText('Pool slot')).toHaveLength(2);
    expect(within(table).getByText('busy')).toBeTruthy();
    expect(within(table).getByText('online')).toBeTruthy();
    expect(within(table).getByText('octo/app e2e, running now')).toBeTruthy();
    // A slot with no job says so.
    expect(within(table).getByText('No job running')).toBeTruthy();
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

  it('shows the system as a tag and the labels without self-hosted (LOOK71, LOOK509)', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [
        runner({
          os: 'windows',
          arch: 'x64',
          labels: ['self-hosted', 'windows', 'x64', 'docker'],
        }),
      ],
    });
    renderApp(api, '/pool/runners');
    const table = await screen.findByRole('table', {
      name: 'Every runner record of the pool',
    });
    for (const h of ['Kind', 'System', 'Labels'])
      expect(within(table).getByRole('columnheader', { name: h })).toBeTruthy();
    expect(within(table).queryByRole('columnheader', { name: 'Largest job' })).toBeNull();
    expect(within(table).getByText('windows, x64, docker')).toBeTruthy();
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
      await screen.findByText(
        'No runners yet. Windows and macOS machines get runners from their machine page. Linux jobs need none.',
      ),
    ).toBeTruthy();
    // LOOK-RUNNERS: no Add runners button; the empty state points to Machines.
    expect(screen.queryByRole('button', { name: 'Add runners' })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Open Machines' }).getAttribute('href'),
    ).toBe('/pool/machines');
    expect(screen.getByRole('heading', { level: 1, name: 'Runners' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'All runners' })).toBeTruthy();
  });

  // CRSP767: no row checkbox and no Pause, Resume, Remove bar; LOOK-RUNNERS: no Add runners either.
  // LOOK393 (D714): rows tick; the foot bar offers Pause and Resume of the ticked ones, and never Add runners.
  it('ticks rows for Pause and Resume, with Select all and Clear, and has no Add runners', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', {
        items: [runner(), runner({ id: 'r2', name: 'crsp-2' })],
      }),
      '/pool/runners',
    );
    const table = await screen.findByRole('table', {
      name: 'Every runner record of the pool',
    });
    expect(within(table).queryAllByRole('checkbox').length).toBe(2);
    expect(screen.getByRole('button', { name: 'Select all 2' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy();
    fireEvent.click(within(table).getByRole('checkbox', { name: 'Tick crsp-2' }));
    expect(await screen.findByRole('button', { name: 'Pause 1 runner' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add runners' })).toBeNull();
  });

  // Port parity (CRSP824): bulk Remove stays off, so the tick line names only Pause and Resume.
  it('says Tick runners to pause or resume them, and has no bulk Remove', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', { items: [runner()] }),
      '/pool/runners',
    );
    await screen.findByRole('table', { name: 'Every runner record of the pool' });
    expect(
      screen.getAllByText('Tick runners to pause or resume them.').length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/pause, resume or remove/)).toBeNull();
    expect(screen.queryByRole('button', { name: /^Remove \d+ runners?$/ })).toBeNull();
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
    await screen.findByRole('table', { name: 'Every runner record of the pool' });
    const title = screen.getByRole('heading', { level: 1, name: 'Runners' });
    const line = title.parentElement?.textContent ?? '';
    expect(line).toContain('4 runners');
    expect(line).not.toContain('idle');
    expect(line).toContain('2 not taking jobs');
    const tabs = screen.getByRole('tablist', { name: 'Runners sections' });
    expect(within(tabs).getByRole('tab', { name: 'List' })).toBeTruthy();
    expect(within(tabs).getByRole('tab', { name: 'Issues 2' })).toBeTruthy();
    expect(screen.queryByText('Not taking jobs')).toBeNull();
    expect(screen.queryByText(/runners? failed\./)).toBeNull();
    expect(document.querySelector('[role="meter"], [role="progressbar"]')).toBeNull();
  });

  // LOOK326: Setup lists management facts only; Running, CPU, Memory and Jobs today are in Pool.
  it('lists State, Name, Kind, Machine, Repo, System, Labels, Last job and Why (LOOK509)', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/runners', { items: [runner()] }),
      '/pool/runners',
    );
    const table = await screen.findByRole('table', {
      name: 'Every runner record of the pool',
    });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => headName(h)),
    ).toEqual([
      '',
      'State',
      'Name',
      'Kind',
      'Machine',
      'Repo',
      'System',
      'Labels',
      'Last job',
      'Why',
      'Remove registration',
    ]);
  });

  // LOOK509: Kind, Machine, Repo and State are boxes in one row with a search.
  it('filters by kind, machine, repo and state, and searches by name', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/runners', {
        items: [
          runner({ id: 'a', name: 'lx-idle' }),
          runner({ id: 'b', name: 'lx-busy', state: 'busy', current_job: job }),
          runner({ id: 'c', name: 'lx-off', state: 'offline' }),
          runner({ id: 'd', name: 'lx-pau', state: 'paused' }),
        ],
      });
    renderApp(api, '/pool/runners');
    await screen.findByRole('table', { name: 'Every runner record of the pool' });
    expect(screen.getByRole('combobox', { name: 'Machine' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Kind' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Repo' })).toBeTruthy();
    const state = screen.getByRole('combobox', { name: 'State' });
    fireEvent.change(state, { target: { value: 'offline' } });
    expect(screen.getByText('lx-off')).toBeTruthy();
    expect(screen.queryByText('lx-idle')).toBeNull();
    fireEvent.change(state, { target: { value: 'paused' } });
    expect(screen.getByText('lx-pau')).toBeTruthy();
    expect(screen.queryByText('lx-off')).toBeNull();
    fireEvent.change(state, { target: { value: 'online' } });
    expect(screen.getByText('lx-idle')).toBeTruthy();
    expect(screen.queryByText('lx-busy')).toBeNull();
    fireEvent.change(state, { target: { value: 'busy' } });
    expect(screen.getByText('lx-busy')).toBeTruthy();
    expect(screen.queryByText('lx-idle')).toBeNull();
    fireEvent.change(state, { target: { value: '' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Search runners' }), {
      target: { value: 'lx-busy' },
    });
    expect(screen.getByText('lx-busy')).toBeTruthy();
    expect(screen.queryByText('lx-idle')).toBeNull();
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
    const table = await screen.findByRole('table', {
      name: 'Every runner record of the pool',
    });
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
});

describe('Management states (LOOK327)', () => {
  it('says online for an idle and a busy runner alike', () => {
    expect(runnerStatus(runner({ state: 'idle' }))).toEqual({
      kind: 'ok',
      word: 'online',
    });
    expect(runnerStatus(runner({ state: 'busy' }))).toEqual({
      kind: 'ok',
      word: 'online',
    });
  });

  it('puts a runner in the online, offline or paused chip, and a removing one in none', () => {
    expect(stateChipOf(runner({ state: 'busy' }))).toBe('online');
    expect(stateChipOf(runner({ state: 'idle' }))).toBe('online');
    expect(stateChipOf(runner({ state: 'paused' }))).toBe('paused');
    expect(stateChipOf(runner({ state: 'failed' }))).toBe('offline');
    expect(stateChipOf(runner({ state: 'draining' }))).toBeUndefined();
  });
});

describe('Runners list truth (UX-1, UX-6, UX-19)', () => {
  it('links the machine name to the machine page', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [runner({ machine_id: 'm9', machine_name: 'GameRoomPC' })],
    });
    renderApp(api, '/pool/runners');
    const table = await screen.findByRole('table', {
      name: 'Every runner record of the pool',
    });
    const link = within(table).getByRole('link', { name: 'GameRoomPC' });
    expect(link.getAttribute('href')).toBe('/pool/machines/m9?tab=runners');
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

  it('a runner being removed says so, also while its job finishes (LOOK327)', () => {
    expect(runnerStatus(runner({ state: 'draining' })).word).toBe('removing');
    expect(runnerStatus(runner({ state: 'removing' })).word).toBe('removing');
  });

  it('a paused runner says paused', () => {
    expect(runnerStatus(runner({ state: 'paused' }))).toEqual({
      kind: 'off',
      word: 'paused',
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

// LOOK509 (CRSP837): one list of every runner record: the pool slots and the GitHub registrations.
describe('Runners list: GitHub registrations (LOOK509)', () => {
  const world = () =>
    signedIn()
      .on('GET', '/api/v1/runners', { items: [runner()] })
      .on('GET', '/api/v1/runner-registrations', {
        items: [
          registration(),
          registration({
            id: 'reg-2',
            name: 'org-wide',
            repository: undefined,
            slot_id: undefined,
            made_by_crsp: false,
            last_job: '',
          }),
          registration({
            id: 'reg-3',
            name: 'old-one',
            state: 'offline',
            slot_id: undefined,
            why: 'Its pool slot on box was removed, so nothing runs this registration.',
            fix: 'remove_registration',
          }),
        ],
      });

  it('says the counts and the kind help, and names each registration with its slot or why it has none', async () => {
    renderApp(world(), '/pool/runners');
    const table = await screen.findByRole('table', {
      name: 'Every runner record of the pool',
    });
    expect(screen.getByText('4 runners: 1 pool slot, 3 registrations')).toBeTruthy();
    expect(screen.getByText(/A pool slot is a runner crsp made/)).toBeTruthy();
    expect(within(table).getAllByText('GitHub registration')).toHaveLength(3);
    expect(within(table).getByText('Pool slot:')).toBeTruthy();
    expect(within(table).getByText('Not made by crsp')).toBeTruthy();
    expect(within(table).getByText('Its pool slot is gone')).toBeTruthy();
    expect(within(table).getAllByText('Whole organisation').length).toBeGreaterThan(0);
  });

  it('ticks only pool slots, and offers Remove registration only where the pool slot is gone', async () => {
    renderApp(world(), '/pool/runners');
    const table = await screen.findByRole('table', {
      name: 'Every runner record of the pool',
    });
    await screen.findByText('old-one');
    expect(within(table).getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Select all 1' })).toBeTruthy();
    expect(
      within(table).getAllByRole('button', { name: /^Remove registration/ }),
    ).toHaveLength(1);
    expect(within(table).queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('filters by kind and by repo', async () => {
    renderApp(world(), '/pool/runners');
    await screen.findByText('old-one');
    fireEvent.change(screen.getByRole('combobox', { name: 'Kind' }), {
      target: { value: 'slot' },
    });
    expect(screen.getByText('1 runner: 1 pool slot, 0 registrations')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Kind' }), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Repo' }), {
      target: { value: 'org' },
    });
    expect(screen.getByText('2 runners: 1 pool slot, 1 registration')).toBeTruthy();
  });

  it('removes a registration only after the person confirms, and says Removing while it runs', async () => {
    const posts: string[] = [];
    const api = world().on('POST', '/api/v1/runner-registrations/:id/remove', () => {
      posts.push('x');
      return { id: 'reg-3' };
    });
    renderApp(api, '/pool/runners');
    await screen.findByText('old-one');
    fireEvent.click(screen.getByRole('button', { name: /^Remove registration/ }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Remove the registration old-one?',
    });
    expect(posts).toHaveLength(0);
    expect(within(dialog).getByText('Nothing runs it now. No job is lost.')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove registration' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the dialog and says the removal failed', async () => {
    const api = world().on('POST', '/api/v1/runner-registrations/:id/remove', () =>
      apiError(502, 'github_error', 'GitHub said no'),
    );
    renderApp(api, '/pool/runners');
    await screen.findByText('old-one');
    fireEvent.click(screen.getByRole('button', { name: /^Remove registration/ }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Remove the registration old-one?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove registration' }));
    expect(
      await within(dialog).findByText(/Could not remove the registration\./),
    ).toBeTruthy();
  });
});
