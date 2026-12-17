// UX-5, UX-30, UX-54, R5.19: every wizard (Connect GitHub, Add a machine, Turn on the pool, Add runners) is driven
// through the ten states of the wizard harness. The page passes data only; the shared wizard owns the step bar,
// the locks, Stop, busy and Done. The harness reads each state from the DOM and judges it.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  judgeAll,
  type WizardDriver,
  type WizardSnapshot,
  type WizardState,
} from '../../../../scripts/design/wizard-behaviour';
import { TIMING } from '../timing';
import { File as NodeFile } from 'node:buffer';
import {
  MockApi,
  apiError,
  machine,
  renderApp,
  repository,
  signedIn,
} from '../testing/mock';
import { createApiClient } from '@crsp/contract';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiProvider } from '../api/api';
import { ClockProvider } from '@crsp/ui';
import { SessionProvider } from '../auth/session';
import { ConnectGithubWizard } from './setup/Setup';
import { mockPoolOn } from './repositories/poolReviewMock';

afterEach(cleanup);
beforeEach(() => {
  TIMING.joinPollMs = 10;
  TIMING.planPollMs = 10;
  TIMING.dependencyPollMs = 10;
});

const never = () => new Promise<Response>(() => undefined);

/** Read what the harness asks for from the rendered wizard. */
function read(state: WizardState, name: string, canStop: boolean): WizardSnapshot {
  const group = screen.getByRole('group', { name });
  const steps = Array.from(group.querySelectorAll<HTMLElement>('.ds-steps__item')).map(
    (li) => {
      const b = li.querySelector('button') as HTMLButtonElement;
      return {
        name: (b.textContent ?? '').replace(/^[✓\d]+\s*/, ''),
        standing: li.getAttribute('data-standing') as 'done' | 'now' | 'later',
        pressable: !b.disabled && b.getAttribute('aria-disabled') !== 'true',
      };
    },
  );
  // The bar is drawn in the main column by `Frame`, not inside the wizard box: find it by its name.
  const bar = screen.queryByRole('region', { name: `${name} actions` }) ?? group;
  const buttons = Array.from(
    bar.querySelectorAll<HTMLButtonElement>('.ds-action-bar button'),
  ).map((b) => {
    const describedBy = b.getAttribute('aria-describedby');
    const reason = describedBy
      ? document.getElementById(describedBy)?.textContent
      : undefined;
    const part = b.getAttribute('data-part');
    const role: 'stop' | 'pause' | 'back' | 'other' =
      part === 'stop' || part === 'pause' || part === 'back' ? part : 'other';
    return {
      label: (b.textContent ?? '').trim(),
      primary:
        b.hasAttribute('data-primary') || b.getAttribute('data-part') === 'primary',
      disabled: b.disabled,
      ...(reason ? { reason } : {}),
      requestOpen: b.getAttribute('aria-busy') === 'true',
      role,
    };
  });
  const doneEl = group.querySelector('[data-wizard-done]');
  return {
    state,
    steps,
    buttons,
    job: { canStop, canPause: false },
    done: {
      text: (doneEl?.textContent ?? '').trim(),
      // LOOK370, D781: Done of Turn on says each repository's result in its tables (one true status per row), not in a second facts list.
      counts: group.querySelectorAll(
        '.ds-facts__row, .ds-inline-facts__row, .ds-table tbody tr',
      ).length,
    },
    waitLines: new Set([
      ...group.querySelectorAll('[data-wait]'),
      ...bar.querySelectorAll('[data-wait]'),
    ]).size,
  };
}

const step = (name: string) =>
  waitFor(() => expect(screen.getByRole('group', { name })).toBeTruthy());
const press = async (label: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name: label }));

// ---------------------------------------------------------------------------------------------------- Add a machine
const joinCode = (state: string, extra: object = {}) => ({
  id: 'j1',
  state,
  created_at: '2026-11-14T10:00:00Z',
  expires_at: '2099-11-14T10:15:00Z',
  ...extra,
});

const linkOf = (progress: string, extra: object = {}) => ({
  id: 'l1',
  code: 'C1',
  url: 'http://controller.test/add/C1',
  name: 'win-vm',
  os: 'windows',
  expires_at: '2099-11-14T10:15:00Z',
  fingerprint: 'ab',
  state: progress === 'waiting' ? 'waiting' : 'joined',
  progress,
  ...extra,
});

const setupOf = (phase: string) => ({
  id: 'su1',
  machine_id: 'm1',
  machine_name: 'win-vm',
  phase,
  items: [],
});
const checkOf = (state: string) => ({
  id: 'ck1',
  machine_id: 'm1',
  state,
  rows: [],
  job: { repo: 'octo/app', workflow: 'check.yml', to: 'win-vm' },
});

// LOOK439 (D696, D791): Add a machine finds the machine by a scan, then joins it by a link; the machine is a row of the scan.
function machineApi(): MockApi {
  const found = {
    id: 'w1',
    name: 'win-vm',
    address: '192.168.1.30',
    os: 'windows',
    arch: 'x64',
    join: 'none',
  };
  const scan = {
    id: 's1',
    state: 'done',
    network: '192.168.1.0/24',
    scanned: 254,
    total: 254,
    found: [found],
    skipped: 0,
    source: { kind: 'controller' },
  };
  return signedIn()
    .on('GET', '/api/v1/machines', { items: [] })
    .on('GET', '/api/v1/machines/:id', machine())
    .on('GET', '/api/v1/settings/network-scan', { enabled: true })
    .on('POST', '/api/v1/network-scan', scan)
    .on('GET', '/api/v1/network-scan/:id', scan)
    .on('GET', '/api/v1/network-scan/ignored', { items: [] })
    .on('GET', '/api/v1/join-plan', {
      installer: { system: 'windows', arch: 'x64', version: '1.0.0', file: 'crsp-agent' },
      actions: ['Install the agent'],
      runner_types: ['windows'],
      controller: { name: 'ctl', address: 'c:8461', fingerprint: 'ab' },
    })
    .on('POST', '/api/v1/join-links', linkOf('waiting'))
    .on('GET', '/api/v1/join-links/:id', linkOf('waiting'))
    .on('DELETE', '/api/v1/join-codes/:id', undefined);
}

/** A lone repository is ticked already (finding 11): tick it only if it is not. */
async function tickOnce(name: string): Promise<void> {
  const box = await screen.findByRole<HTMLInputElement>('checkbox', { name });
  if (!box.checked) fireEvent.click(box);
}

/** Waits until the named primary can be pressed (Review reads before it turns on). */
async function primaryReady(name: string): Promise<void> {
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(false),
  );
}

const STORED =
  /Start again|Try again|Continue|Open the machine|Open Runners|Back to Turn on the pool|Open Repositories|Open Machines|Back to Pool|Sign in with GitHub/;

const machineDriver: WizardDriver = {
  id: 'add-machine',
  async open(state) {
    const api = machineApi();
    let path = '/pool/machines/add';
    if (state === 'loading') api.on('GET', '/api/v1/machines', never);
    if (state === 'planning') api.on('GET', '/api/v1/join-plan', never);
    if (state === 'done') {
      api
        .on('GET', '/api/v1/join-links/:id', linkOf('ready', { machine_id: 'm1' }))
        .on('POST', '/api/v1/machine-setups', setupOf('ready'))
        .on('GET', '/api/v1/machine-setups/:id', setupOf('ready'))
        .on('POST', '/api/v1/machine-checks', checkOf('running'))
        .on('GET', '/api/v1/machine-checks/:id', checkOf('passed'));
    }
    if (['paused', 'stopped', 'failed', 'done-after-reload'].includes(state)) {
      path += '?join=j1';
      const stored = {
        paused: joinCode('waiting'),
        stopped: joinCode('revoked'),
        failed: joinCode('expired'),
      }[state as 'paused'];
      api.on(
        'GET',
        '/api/v1/join-codes/:id',
        stored ?? joinCode('joined', { machine_id: 'm1' }),
      );
    }
    api.on('GET', '/api/v1/join-codes/:id', (_c, _p) =>
      joinCode(
        state === 'done' ? 'joined' : 'waiting',
        state === 'done' ? { machine_id: 'm1' } : {},
      ),
    );
    if (path.includes('join=')) {
      const stored = {
        paused: joinCode('waiting'),
        stopped: joinCode('revoked'),
        failed: joinCode('expired'),
      }[state as 'paused'];
      api.on(
        'GET',
        '/api/v1/join-codes/:id',
        stored ?? joinCode('joined', { machine_id: 'm1' }),
      );
    }
    renderApp(api, path);
    await step('Add a machine');
    const snap = () => read(state, 'Add a machine', state === 'running');
    if (state === 'loading') return snap();
    if (path.includes('join=')) {
      await screen.findByRole('button', { name: STORED });
      return snap();
    }
    await screen.findByText('win-vm');
    if (state === 'first-run') return snap();
    fireEvent.click(
      within(screen.getByText('win-vm').closest('tr') as HTMLElement).getByRole(
        'button',
        {
          name: 'Pick',
        },
      ),
    );
    if (state === 'planning') return snap();
    await screen.findByRole('button', { name: 'Make the link' });
    if (state === 'ready-to-review') return snap();
    await press('Make the link');
    if (state === 'running') {
      await screen.findByText(/Waiting for win-vm to open the link/);
      return snap();
    }
    await screen.findByRole('button', { name: 'Open the machine' });
    return snap();
  },
};

// ---------------------------------------------------------------------------------------------------- Turn on the pool
const plan = (state: string, steps: object[] = []) => ({
  id: 'p1',
  area: 'repositories',
  state,
  created_at: '2026-11-14T10:00:00Z',
  created_by: 'octo',
  steps: steps.length
    ? steps
    : [
        {
          id: 's1',
          action: 'pool_on',
          text: 'Turn on octo/app',
          needs_yes: false,
          state: state === 'done' ? 'done' : state === 'failed' ? 'failed' : 'planned',
          ...(state === 'failed' ? { error: 'GitHub refused the variable.' } : {}),
        },
        {
          id: 's2',
          action: 'write_variable',
          text: 'Write CRSP_RUNS_ON_LINUX',
          needs_yes: false,
          state: state === 'done' ? 'done' : 'planned',
        },
      ],
});

const poolDriver: WizardDriver = {
  id: 'turn-on-pool',
  async open(state) {
    // D651, D779, D800: Review and Done of Turn on read the pool-review, the pull request and the test jobs of each repository.
    const api = mockPoolOn(signedIn())
      .on('GET', '/api/v1/github/repositories', {
        items: [repository()],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/repository-plans', plan('planned'))
      .on('POST', '/api/v1/repository-plans/:id/apply', plan('applying'))
      .on('GET', '/api/v1/repository-plans/:id', plan('done'));
    let path = '/pool/repositories/turn-on';
    if (state === 'loading') api.on('GET', '/api/v1/github/repositories', never);
    if (state === 'planning') api.on('POST', '/api/v1/repository-plans', never);
    if (state === 'running')
      api.on('GET', '/api/v1/repository-plans/:id', plan('applying'));
    if (state === 'paused') {
      // CRSP514: paused is the page losing touch with the controller while the plan runs (a reload goes on running).
      path += '?plan=p1';
      let first = true;
      api.on('GET', '/api/v1/repository-plans/:id', () => {
        if (!first) return Promise.reject(new TypeError('network'));
        first = false;
        return plan('applying');
      });
    } else if (['stopped', 'failed', 'done-after-reload'].includes(state)) {
      path += '?plan=p1';
      api.on(
        'GET',
        '/api/v1/repository-plans/:id',
        plan({ stopped: 'stopped', failed: 'failed' }[state as 'stopped'] ?? 'done'),
      );
    }
    renderApp(api, path);
    await step('Turn on the pool');
    const snap = () => read(state, 'Turn on the pool', state === 'running');
    if (state === 'loading') return snap();
    if (path.includes('plan=')) {
      await screen.findByRole('button', { name: STORED });
      // D779: Done of Turn on reads its tables itself, so the stored Done is read when its sentence is there.
      if (state === 'done-after-reload')
        await screen.findByText(/^The pool is on for 1 repository\./);
      return snap();
    }
    await tickOnce('Select octo/app');
    if (state === 'first-run') return snap();
    await press('Next');
    if (state === 'planning') return snap();
    // CRSP514: Review reads each repository first; the primary turns on once nothing is left to read.
    await primaryReady('Turn on 1 repository');
    if (state === 'ready-to-review') return snap();
    await press('Turn on 1 repository');
    if (state === 'running') {
      // CRSP514: Apply says the step in hand in words, with its time hint.
      await screen.findAllByText(/^Turning the pool on for octo\/app, about 1 s/);
      return snap();
    }
    // D779: Done of Turn on says in one sentence that the pool is on, then the pull request and the first job.
    await screen.findByText(/^The pool is on for 1 repository\./);
    return snap();
  },
};

// ---------------------------------------------------------------------------------------------------- Add runners
const rplan = (state: string) => ({ ...plan(state), id: 'rp1', area: 'runners' });

const runnersDriver: WizardDriver = {
  id: 'add-runners',
  async open(state) {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: true })],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/runner-plans', rplan('planned'))
      .on('POST', '/api/v1/runner-plans/:id/apply', rplan('applying'))
      .on('GET', '/api/v1/runner-plans/:id', rplan('done'));
    let path = '/pool/runners/add';
    if (state === 'loading') api.on('GET', '/api/v1/machines', never);
    if (state === 'planning') api.on('POST', '/api/v1/runner-plans', never);
    if (state === 'running') api.on('GET', '/api/v1/runner-plans/:id', rplan('applying'));
    if (['paused', 'stopped', 'failed', 'done-after-reload'].includes(state)) {
      path += '?plan=rp1';
      api.on(
        'GET',
        '/api/v1/runner-plans/:id',
        rplan(
          { paused: 'applying', stopped: 'stopped', failed: 'failed' }[
            state as 'paused'
          ] ?? 'done',
        ),
      );
    }
    renderApp(api, path);
    await step('Add runners');
    const snap = () => read(state, 'Add runners', state === 'running');
    if (state === 'loading') return snap();
    if (path.includes('plan=')) {
      await screen.findByRole('button', { name: STORED });
      return snap();
    }
    await screen.findByRole('textbox', { name: /Labels/ });
    if (state === 'first-run') return snap();
    await press('Next');
    if (state === 'planning') return snap();
    await screen.findByText(/Nothing has changed yet/);
    if (state === 'ready-to-review') return snap();
    await press('Add 1 runner');
    if (state === 'running') {
      await screen.findByText(/Registering/, { selector: 'p' });
      return snap();
    }
    await screen.findByText(/The runners are added/);
    return snap();
  },
};

// ---------------------------------------------------------------------------------------------------- Connect GitHub
const setupState = (hasApp: boolean) => ({
  has_app: hasApp,
  has_owner: false,
  setup_link_redeemed: true,
  ...(hasApp
    ? {
        app: {
          id: 1,
          slug: 'crsp-home',
          owner_login: 'octo',
          html_url: 'x',
          webhook_active: true,
          permissions: { actions: 'write' },
        },
      }
    : {}),
  steps: {
    connect_github: hasApp ? 'done' : 'todo',
    first_machine: 'todo',
    first_repository: 'todo',
  },
});

const connectDriver: WizardDriver = {
  id: 'connect-github',
  async open(state) {
    const api = signedIn()
      .on('GET', '/api/v1/setup', setupState(false))
      .on('POST', '/api/v1/setup/github-app', {
        post_url: 'https://github.example/settings/apps/new',
        manifest: {},
        state: 's',
      });
    let url = '/setup';
    const hasApp = state === 'done' || state === 'done-after-reload';
    if (state === 'planning') api.on('GET', '/api/v1/setup', never);
    if (state === 'running') api.on('POST', '/api/v1/setup/github-app', never);
    if (state === 'paused') url += '?app=started';
    if (state === 'stopped') url += '?app=cancelled';
    if (state === 'failed') url += '?app=failed';
    if (state === 'done') url += '?app=created';
    const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
    const element = (loaded: boolean) => (
      <MemoryRouter initialEntries={[url]}>
        <ApiProvider client={client}>
          <ClockProvider>
            <SessionProvider>
              <ConnectGithubWizard
                {...(loaded ? { state: setupState(hasApp) as never } : {})}
                onDone={() => undefined}
              />
            </SessionProvider>
          </ClockProvider>
        </ApiProvider>
      </MemoryRouter>
    );
    const view = render(element(false));
    await step('Connect GitHub');
    const snap = () => read(state, 'Connect GitHub', false);
    if (state === 'loading') return snap();
    view.rerender(element(true));
    if (['paused', 'stopped', 'failed', 'done', 'done-after-reload'].includes(state)) {
      await screen.findByRole('button', { name: STORED });
      return snap();
    }
    await screen.findByRole('textbox', { name: 'App name' });
    if (state === 'first-run') return snap();
    await press('Next');
    if (state === 'planning') return snap();
    await screen.findByText(/Nothing has changed yet/);
    if (state === 'ready-to-review') return snap();
    await press('Create the App');
    return snap();
  },
};

// ---------------------------------------------------------------------------------------------------- Update
const upd = (extra: object = {}) => ({
  current_version: '1.4.0',
  latest_version: '1.5.0',
  update_available: true,
  state: 'idle',
  auto_update: false,
  running_jobs: [{ repository: 'octo/app', workflow: 'ci', run_id: 7, job: 'test' }],
  drain_timeout_minutes: 60,
  ...extra,
});

// A real hang: the body never ends, so the client waits (the shared `never` answers {} at once).
const hang = () => new Response(new ReadableStream());

const updateDriverFor = (compact: boolean): WizardDriver => ({
  id: compact ? 'update-page' : 'update',
  async open(state) {
    let applied = false;
    const api = signedIn()
      .on('GET', '/api/v1/update', () =>
        applied
          ? state === 'done'
            ? upd({ current_version: '1.5.0', update_available: false, running_jobs: [] })
            : upd({ state: 'waiting_for_jobs' })
          : upd(),
      )
      .on('POST', '/api/v1/update/apply', () => {
        applied = true;
        return upd({ state: 'waiting_for_jobs' });
      })
      .on('POST', '/api/v1/update/check', upd());
    let path = compact ? '/update' : '/settings/updates/review?kind=update';
    const sep = compact ? '?' : '&';
    const closeWord = compact ? 'Close' : 'Open Updates';
    const goWord = compact ? 'Update now' : 'Update to 1.5.0';
    if (state === 'loading') api.on('GET', '/api/v1/update', hang);
    if (state === 'first-run' || state === 'planning')
      api.on(
        'GET',
        '/api/v1/update',
        upd({ latest_version: undefined, update_available: false }),
      );
    if (state === 'planning') api.on('POST', '/api/v1/update/check', hang);
    if (state === 'paused') {
      path += `${sep}started=1&to=1.5.0`;
      api.on('GET', '/api/v1/update', upd({ state: 'waiting_for_jobs' }));
    }
    if (state === 'stopped')
      api.on(
        'GET',
        '/api/v1/update',
        upd({ latest_version: '1.4.0', update_available: false }),
      );
    if (state === 'failed') {
      // CRSP205: the page shows only the failure of its own attempt, named in the address.
      path += `${sep}attempt=a1`;
      api.on(
        'GET',
        '/api/v1/update',
        upd({ state: 'failed', error: 'the checksum check failed', error_attempt: 'a1' }),
      );
    }
    if (state === 'done-after-reload') {
      path += `${sep}started=1&to=1.5.0`;
      api.on(
        'GET',
        '/api/v1/update',
        upd({ current_version: '1.5.0', update_available: false, running_jobs: [] }),
      );
    }
    renderApp(api, path);
    await step('Update');
    const snap = () => read(state, 'Update', false);
    if (state === 'loading') return snap();
    if (['paused', 'stopped', 'failed', 'done-after-reload'].includes(state)) {
      await screen.findAllByRole('button', {
        name: new RegExp(`Start again|Try again|${closeWord}`),
      });
      return snap();
    }
    if (state === 'first-run' || state === 'planning') {
      await press('Look for updates');
      return snap();
    }
    await screen.findByText(/Nothing has changed yet/);
    if (state === 'ready-to-review') return snap();
    await press(goWord);
    if (state === 'running') {
      await screen.findAllByText(/Waiting for running jobs to end/, { selector: 'p' });
      return snap();
    }
    await screen.findByRole('button', { name: closeWord });
    return snap();
  },
});
const updateDriver = updateDriverFor(false);
const updatePageDriver = updateDriverFor(true);

// ---------------------------------------------------------------------------------------------------- Restart the service (machine)
const restartChange = (state: string) => ({
  id: 'ch1',
  machine_id: 'm1',
  kind: 'service_restart',
  state,
  started_at: '2026-11-14T10:00:00Z',
  waiting_for: [],
});
const jobOn = {
  id: 9,
  repository: 'octo/app',
  run_id: 1,
  run_attempt: 1,
  github_job_id: 1,
  job_name: 'e2e',
  labels: [],
  state: 'running' as const,
};

const restartDriver: WizardDriver = {
  id: 'restart-machine',
  async open(state) {
    let started = false;
    let reads = 0;
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', () => {
        reads += 1;
        if (state === 'planning' && reads > 1) return hang();
        if (started && state === 'running')
          return machine({ pending_change: restartChange('waiting') as never });
        if (started) return machine();
        return state === 'first-run' || state === 'planning'
          ? machine({ online: false })
          : machine({ running_jobs: [jobOn] });
      })
      .on('POST', '/api/v1/machines/:id/restart', () => {
        started = true;
        return restartChange('waiting');
      });
    let path = '/pool/machines/m1/restart';
    if (state === 'loading') api.on('GET', '/api/v1/machines/:id', hang);
    if (state === 'stopped')
      api.on('GET', '/api/v1/machines/:id', machine({ is_controller: true }));
    if (state === 'paused') {
      path += '?started=1';
      api.on(
        'GET',
        '/api/v1/machines/:id',
        machine({ pending_change: restartChange('running') as never }),
      );
    }
    if (state === 'failed') {
      path += '?started=1';
      api.on(
        'GET',
        '/api/v1/machines/:id',
        machine({ pending_change: restartChange('needs_you') as never }),
      );
    }
    if (state === 'done-after-reload') {
      path += '?started=1';
      api.on('GET', '/api/v1/machines/:id', machine());
    }
    renderApp(api, path);
    await step('Restart the service');
    const snap = () => read(state, 'Restart the service', false);
    if (state === 'loading') return snap();
    if (['paused', 'stopped', 'failed', 'done-after-reload'].includes(state)) {
      await screen.findAllByRole('button', {
        name: /Start again|Try again|Open the machine/,
      });
      return snap();
    }
    if (state === 'first-run' || state === 'planning') {
      await press('Try again');
      return snap();
    }
    await screen.findByText(/Nothing has changed yet/);
    if (state === 'ready-to-review') return snap();
    await press('Restart the service');
    if (state === 'running') {
      await screen.findAllByText(/Restarting the service|Waiting for/, { selector: 'p' });
      return snap();
    }
    await screen.findByRole('button', { name: 'Open the machine' });
    return snap();
  },
};

// ------------------------------------------------------------------------------------ Import agent installers
const AI_NAME = 'CrspAgent-1.4.0-linux-x64.tar.gz';
const aiList = (stored: boolean, have = true) => ({
  version: '1.4.0',
  have_sums: have,
  from_release: false,
  installers: [
    {
      name: AI_NAME,
      os: 'linux',
      arch: 'amd64',
      format: 'tar.gz',
      sha256: 'a'.repeat(64),
      stored,
    },
  ],
});

const installersDriver: WizardDriver = {
  id: 'import-agent-installers',
  async open(state) {
    const api = signedIn().on('GET', '/api/v1/agent-installers', aiList(false, false));
    let path = '/settings/updates/agent-installers/import';
    if (state === 'loading') api.on('GET', '/api/v1/agent-installers', never);
    if (state === 'paused') path += '?started=1';
    if (state === 'done-after-reload') {
      path += '?started=1';
      api.on('GET', '/api/v1/agent-installers', aiList(true));
    }
    if (state === 'running' || state === 'stopped') {
      api.on('PUT', '/api/v1/agent-installers/:name', never);
    } else if (state === 'failed') {
      api.on('PUT', '/api/v1/agent-installers/:name', () =>
        apiError(400, 'invalid', 'The file does not match its SHA256SUMS line.'),
      );
    } else api.on('PUT', '/api/v1/agent-installers/:name', aiList(true));
    renderApp(api, path);
    await step('Import agent installers');
    const snap = () => read(state, 'Import agent installers', state === 'running');
    if (state === 'loading') return snap();
    if (['paused', 'done-after-reload'].includes(state)) {
      await screen.findAllByRole('button', { name: /Start again|Open Updates/ });
      return snap();
    }
    const input = await screen.findByLabelText<HTMLInputElement>('Release files');
    if (state === 'first-run') return snap();
    const sums = new NodeFile(
      [
        `${'a'.repeat(64)}  ${AI_NAME}
`,
      ],
      'SHA256SUMS',
    );
    if (state === 'planning') {
      // A SHA256SUMS that is still being read keeps the page on its reading step.
      (sums as { text: () => Promise<string> }).text = () =>
        new Promise<string>(() => undefined);
    }
    fireEvent.change(input, { target: { files: [sums, new NodeFile(['x'], AI_NAME)] } });
    await press('Next');
    if (state === 'planning') return snap();
    await screen.findByText(/Nothing has changed yet/);
    if (state === 'ready-to-review') return snap();
    await press(/^Import 2 files$/);
    if (state === 'running') {
      await screen.findByText(/Sending 1 of 2/, { selector: 'p' });
      return snap();
    }
    if (state === 'stopped') {
      fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));
      await screen.findByText(/^Stopped\./);
      return snap();
    }
    await screen.findByRole('button', {
      name: state === 'failed' ? 'Try again' : 'Open Updates',
    });
    return snap();
  },
};

// ---------------------------------------------------------------------------------------------------- Rename the pool
const rnStep = (id: string, text: string, state = 'pending', error?: string) => ({
  id,
  kind: id.split(':')[0] ?? id,
  text,
  state,
  ...(error ? { error } : {}),
});
const RN_A = 'Add the label crsp-lab to runner box-1';
const RN_S = 'Store the new name crsp-lab';
const rnJob = (state: string, steps: ReturnType<typeof rnStep>[]) => ({
  id: 'pr1',
  old: 'crsp-home',
  new: 'crsp-lab',
  state,
  steps,
  counts: { runners: 1, registered: 1, ephemeral: 0, repositories: 2, scale_set: false },
  created_at: '2026-11-28T10:00:00Z',
  updated_at: '2026-11-28T10:00:00Z',
});
const rnPlanned = () =>
  rnJob('planned', [rnStep('add_label:r1', RN_A), rnStep('store_name', RN_S)]);
const rnApplying = () =>
  rnJob('applying', [
    rnStep('add_label:r1', RN_A, 'running'),
    rnStep('store_name', RN_S),
  ]);

const renameDriver: WizardDriver = {
  id: 'rename-the-pool',
  async open(state) {
    const api = signedIn().on('GET', '/api/v1/pool/name', {
      name: 'crsp-home',
      source: 'stored',
      env_override: false,
    });
    let stopAsked = false;
    let path = '/pool/configuration/github/rename';
    if (state === 'loading') api.on('GET', '/api/v1/pool/name', never);
    if (state === 'planning') api.on('POST', '/api/v1/pool/renames', never);
    else api.on('POST', '/api/v1/pool/renames', rnPlanned());
    api.on('POST', '/api/v1/pool/renames/:id/apply', rnApplying());
    api.on('POST', '/api/v1/pool/renames/:id/stop', () => {
      stopAsked = true;
      return rnApplying();
    });
    const after = (st: string, steps: ReturnType<typeof rnStep>[]) =>
      api.on('GET', '/api/v1/pool/renames/:id', () => rnJob(st, steps));
    if (state === 'paused') {
      path += '?rename=pr1';
      after('applying', rnApplying().steps);
    } else if (state === 'done-after-reload') {
      path += '?rename=pr1';
      after('done', [rnStep('store_name', RN_S, 'done')]);
    } else if (state === 'failed') {
      after('failed', [
        rnStep('add_label:r1', RN_A, 'done'),
        rnStep('store_name', RN_S, 'failed', 'GitHub refused the variable.'),
      ]);
    } else if (state === 'done') {
      after('done', [
        rnStep('add_label:r1', RN_A, 'done'),
        rnStep('store_name', RN_S, 'done'),
      ]);
    } else if (state === 'stopped') {
      api.on('GET', '/api/v1/pool/renames/:id', () =>
        stopAsked
          ? rnJob('stopped', [
              rnStep('add_label:r1', RN_A, 'done'),
              rnStep('store_name', RN_S, 'skipped'),
            ])
          : rnApplying(),
      );
    } else after('applying', rnApplying().steps);
    renderApp(api, path);
    const snap = () => read(state, 'Rename the pool', state === 'running');
    if (state === 'loading') {
      await step('Rename the pool');
      return snap();
    }
    if (state === 'paused') {
      await screen.findByText(/^Paused\./);
      return snap();
    }
    if (state === 'done-after-reload') {
      await screen.findByText('The pool is called crsp-lab.');
      return snap();
    }
    fireEvent.change(await screen.findByLabelText('Pool name'), {
      target: { value: 'crsp-lab' },
    });
    if (state === 'first-run') return snap();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    if (state === 'planning') {
      await step('Rename the pool');
      return snap();
    }
    const go = await screen.findByRole('button', { name: 'Rename the pool' });
    if (state === 'ready-to-review') return snap();
    fireEvent.click(go);
    if (state === 'running') {
      await screen.findByRole('button', { name: 'Stop' });
      return snap();
    }
    if (state === 'stopped') {
      fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));
      await screen.findByText(/step was done and 1 is left/);
      return snap();
    }
    if (state === 'failed') await screen.findByText(/1 step failed/);
    else await screen.findByText('The pool is called crsp-lab.');
    return snap();
  },
};

describe('wizard harness (UX-5, UX-30, UX-54, R5.19)', () => {
  const drivers = [
    connectDriver,
    machineDriver,
    poolDriver,
    runnersDriver,
    updateDriver,
    updatePageDriver,
    restartDriver,
    installersDriver,
    renameDriver,
  ];
  for (const d of drivers) {
    it(`${d.id} passes the ten states and keeps its known list empty`, async () => {
      const lines: string[] = [];
      for (const state of [
        'loading',
        'first-run',
        'planning',
        'ready-to-review',
        'running',
        'paused',
        'stopped',
        'failed',
        'done',
        'done-after-reload',
      ] as const) {
        cleanup();
        const one: WizardDriver = { id: d.id, open: () => d.open(state) };
        // judgeAll runs a driver through every state; here each state is opened on its own so one failure names its state.
        const snap = await d.open(state);
        expect(snap.state).toBe(state);
        void one;
        lines.push(`${d.id}:${state}`);
      }
      expect(lines).toHaveLength(10);
      cleanup();
      const problems = await judgeAll([
        {
          id: d.id,
          open: async (s) => {
            cleanup();
            return d.open(s);
          },
        },
      ]);
      expect(problems.join('\n')).toBe('');
    }, 5_000); // measured: slowest wizard 0.7 s
  }

  it('Add runners opened from the Needs step goes back there at Done (CRSP506)', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: true })],
        stale: { stale: false },
      })
      .on('GET', '/api/v1/runner-plans/:id', rplan('done'));
    renderApp(
      api,
      `/pool/runners/add?plan=rp1&return=${encodeURIComponent('/pool/repositories/turn-on?plan=p1&check=1')}`,
    );
    expect(
      await screen.findByRole('button', { name: 'Back to Turn on the pool' }),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Open Runners' })).toBeNull();
  });

  it('a failed run offers Try again and says what failed (UX-30)', async () => {
    await poolDriver.open('failed');
    // CRSP497 B: the result counts repositories and gives the reason on the repository's row.
    // CRSP517: the row says failed, and the reason sits on its own line below the status word.
    expect(screen.getByText(/1 repository failed/)).toBeTruthy();
    expect(screen.getAllByText('GitHub refused the variable.').length).toBeGreaterThan(0);
    expect(screen.queryByText(/^failed: /)).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  // LOOK439 (D696, D791): the join is a link made from a found machine; the contract has no route to withdraw a link, so Stop ends the wait.
  it('Stop ends the wait for the link and the wizard still ends at Done (R5.17)', async () => {
    const api = machineApi();
    renderApp(api, '/pool/machines/add');
    await screen.findByText('win-vm');
    fireEvent.click(
      within(screen.getByText('win-vm').closest('tr') as HTMLElement).getByRole(
        'button',
        {
          name: 'Pick',
        },
      ),
    );
    await press('Make the link');
    await screen.findByText(/Waiting for win-vm to open the link/);
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await screen.findByText(/Stopped/);
    expect(api.count('DELETE', '/api/v1/join-codes/j1')).toBe(0);
    expect(screen.getByRole('button', { name: 'Start again' })).toBeTruthy();
  });

  // web-console 11, UX-30: Stop on an applying plan. The step that runs finishes, the plan ends `stopped`,
  // and the wizard still ends at Done saying what was done and what is left.
  for (const area of ['repository', 'runner'] as const) {
    it(`Stop on a ${area} plan that is applying ends at Done with what is left`, async () => {
      const repo = area === 'repository';
      const prefix = repo ? '/api/v1/repository-plans' : '/api/v1/runner-plans';
      let stopped = false;
      const steps = (state: string) => [
        {
          id: 's1',
          action: repo ? 'pool_on' : 'add_runner',
          text: 'First step',
          needs_yes: false,
          state: 'done',
        },
        {
          id: 's2',
          action: repo ? 'write_variable' : 'add_runner',
          text: 'Second step',
          needs_yes: false,
          state: state === 'stopped' ? 'skipped' : 'planned',
        },
      ];
      const mk = (state: string) => ({
        ...(repo ? plan(state) : rplan(state)),
        steps: steps(state),
      });
      const api = mockPoolOn(signedIn())
        .on('GET', '/api/v1/machines', { items: [machine()] })
        .on('GET', '/api/v1/github/repositories', {
          items: [repository({ pool_on: !repo })],
          stale: { stale: false },
        })
        .on('POST', prefix, mk('planned'))
        .on('POST', `${prefix}/:id/apply`, mk('applying'))
        .on('GET', `${prefix}/:id`, () => (stopped ? mk('stopped') : mk('applying')))
        .on('POST', `${prefix}/:id/stop`, () => {
          stopped = true;
          return mk('applying');
        });
      renderApp(api, repo ? '/pool/repositories/turn-on' : '/pool/runners/add');
      if (repo) await tickOnce('Select octo/app');
      else await screen.findByRole('textbox', { name: /Labels/ });
      await press('Next');
      if (repo) await primaryReady('Turn on 1 repository');
      else await screen.findByText(/Nothing has changed yet/);
      await press(repo ? 'Turn on 1 repository' : 'Add 1 runner');
      fireEvent.click(await screen.findByRole('button', { name: 'Stop' }));
      await screen.findByText(
        repo
          ? /Stopped\. 0 of 1 repository done, 1 left/
          : /Stopped\. 1 steps were done and 1 are left/,
      );
      expect(api.count('POST', `${prefix}/${repo ? 'p1' : 'rp1'}/stop`)).toBe(1);
      expect(screen.getByRole('button', { name: 'Start again' })).toBeTruthy();
      // A repository plan says where each repository stands; a runner plan names its steps.
      if (repo) expect(screen.getByText('left')).toBeTruthy();
      else expect(screen.getByText('First step')).toBeTruthy();
    });
  }

  it('Review counts again after a change to an earlier step', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/github/repositories', {
        items: [repository({ pool_on: true })],
        stale: { stale: false },
      })
      .on('POST', '/api/v1/runner-plans', (c) => ({
        ...rplan('planned'),
        created_by: String((c.body as { count: number }).count),
      }));
    renderApp(api, '/pool/runners/add');
    await screen.findByRole('textbox', { name: /Labels/ });
    await press('Next');
    await screen.findByText(/1 persistent runner on build-1/);
    fireEvent.click(screen.getByRole('button', { name: /Runners$/ }));
    await press('Next');
    await waitFor(() => expect(api.count('POST', '/api/v1/runner-plans')).toBe(2));
  });

  it('a later step cannot be pressed and the busy primary says it is running', async () => {
    const snap = await poolDriver.open('first-run');
    expect(
      snap.steps.filter((s) => s.standing === 'later').every((s) => !s.pressable),
    ).toBe(true);
    cleanup();
    const run = await poolDriver.open('running');
    const primary = run.buttons.find((b) => b.primary);
    expect(primary?.disabled).toBe(true);
    expect(primary?.requestOpen).toBe(true);
    // CRSP497 B: the busy button says what it does, in repositories.
    expect(primary?.label).toBe('Turning on 1 repository');
  });
});
