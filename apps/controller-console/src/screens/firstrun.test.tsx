// CRSP124: the first run in the console. Each test names the finding it covers.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultLabels } from './runners/AddRunners';
import { firstOpenStep } from '../shell/Shell';
import {
  apiError,
  machine,
  renderApp,
  repository,
  runner,
  signedIn,
} from '../testing/mock';

afterEach(cleanup);

const page = (items: unknown[]) => ({ items, stale: { stale: false } });
const org = {
  id: 2,
  account_login: 'acme',
  account_type: 'Organization',
  suspended: false,
  repository_selection: 'all',
};

describe('default labels (finding 12)', () => {
  const repo = repository({
    variables: [
      {
        name: 'CRSP_RUNS_ON_LINUX',
        status: 'ok',
        value: '["self-hosted","linux","crsp-home"]',
      },
    ],
  });
  it('follow the repository variable of the system, pool label included', () => {
    expect(defaultLabels(repo, 'linux')).toBe('self-hosted, linux, crsp-home');
  });
  it('fall back to the policy labels, then to self-hosted', () => {
    expect(defaultLabels(repo, 'windows')).toBe('self-hosted');
    expect(defaultLabels(undefined, 'linux')).toBe('self-hosted');
  });
});

describe('the banner names the next step (finding 3)', () => {
  it('says which step is open, and none when all are done', () => {
    const base = {
      has_app: true,
      has_owner: true,
      setup_link_redeemed: true,
    };
    expect(
      firstOpenStep({
        ...base,
        steps: {
          connect_github: 'done',
          first_machine: 'done',
          first_repository: 'todo',
        },
      }),
    ).toBe(3);
    // LOOK446 (D812): the step is its number, 1 to 3; the guide bar says the words.
    expect(
      firstOpenStep({
        ...base,
        steps: {
          connect_github: 'todo',
          first_machine: 'todo',
          first_repository: 'todo',
        },
      }),
    ).toBe(1);
    expect(
      firstOpenStep({
        ...base,
        steps: {
          connect_github: 'done',
          first_machine: 'todo',
          first_repository: 'todo',
        },
      }),
    ).toBe(2);
    expect(
      firstOpenStep({
        ...base,
        steps: {
          connect_github: 'done',
          first_machine: 'done',
          first_repository: 'done',
        },
      }),
    ).toBeUndefined();
  });
});

// CRSP738: Setup moved under /pool (OLD_TO_NEW), so every address below starts with /pool.
describe('Add runners (findings 10, 11, 12)', () => {
  const api = (installs: unknown[], repos: unknown[]) =>
    signedIn()
      .on('GET', '/api/v1/github/installations', page(installs))
      .on('GET', '/api/v1/github/repositories', page(repos));

  it('asks System, Machine, Number and Labels, and no repository (D31)', async () => {
    renderApp(api([org], [repository({ pool_on: true })]), '/pool/runners/add');
    await screen.findByRole('group', { name: 'Add runners' });
    await screen.findByRole('textbox', { name: /Labels/ });
    expect(screen.getByText('System')).toBeTruthy();
    // The step's section is titled the same, so the label is the second match.
    expect(screen.getAllByText('Runners to add')).toHaveLength(2);
    for (const name of ['Repository', 'Organization', 'Scope'])
      expect(screen.queryByText(name)).toBeNull();
    expect(screen.queryByRole('radio', { name: 'octo/app' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'An organization' })).toBeNull();
    expect(
      screen.getByText('Runners serve every repository that uses the pool.'),
    ).toBeTruthy();
  });

  it('plans the runners with no scope', async () => {
    const plan = {
      id: 'rp1',
      area: 'runners',
      state: 'planned',
      steps: [],
      created_at: '2026-11-18T00:00:00Z',
    };
    const a = api([], [repository({ pool_on: true })]).on(
      'POST',
      '/api/v1/runner-plans',
      plan,
    );
    renderApp(a, '/pool/runners/add');
    await screen.findByRole('textbox', { name: /Labels/ });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/runner-plans')).toBe(1));
    const body = a.calls.find(
      (c) => c.method === 'POST' && c.path === '/api/v1/runner-plans',
    )?.body as Record<string, unknown>;
    expect(body).toBeDefined();
    expect('scope' in body).toBe(false);
    expect(body.count).toBe(1);
  });

  it('fills the labels the first pool repository asks for', async () => {
    const repo = repository({
      pool_on: true,
      variables: [
        {
          name: 'CRSP_RUNS_ON_LINUX',
          status: 'ok',
          value: '["self-hosted","crsp-home"]',
        },
      ],
    });
    renderApp(api([], [repo]), '/pool/runners/add');
    await waitFor(() =>
      expect(
        screen.getByRole<HTMLInputElement>('textbox', { name: /Labels/ }).value,
      ).toBe('self-hosted, crsp-home'),
    );
  });

  it('keeps labels the user wrote', async () => {
    renderApp(api([], [repository({ pool_on: true })]), '/pool/runners/add');
    const labels = await screen.findByRole<HTMLInputElement>('textbox', {
      name: /Labels/,
    });
    fireEvent.change(labels, { target: { value: 'mine' } });
    await waitFor(() => expect(labels.value).toBe('mine'));
  });
});

describe('Turn on the pool (findings 11, 14)', () => {
  it('ticks the only repository', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', page([repository()]));
    renderApp(api, '/pool/repositories/turn-on');
    const box = await screen.findByRole<HTMLInputElement>('checkbox', {
      name: 'Select octo/app',
    });
    expect(box.checked).toBe(true);
  });

  it('gives an action when no repository is free: install the App', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', page([]));
    renderApp(api, '/pool/repositories/turn-on');
    expect(await screen.findByRole('button', { name: 'Add a repository' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Repositories' })).toBeTruthy();
  });
});

describe('Repositories after GitHub installed the App (finding 14)', () => {
  it('tells it from setup_action, reads the list and cleans the address', async () => {
    const api = signedIn().on('GET', '/api/v1/github/repositories', page([repository()]));
    renderApp(api, '/pool/repositories?installation_id=1&setup_action=install');
    expect(await screen.findByText(/GitHub saved the App installation/)).toBeTruthy();
    // LOOK357 (D665): the notice is at the top of the Repositories page; the list is its table.
    expect(await screen.findByRole('table', { name: 'Repositories' })).toBeTruthy();
  });
});

describe('Runners explain themselves (findings 5, 6)', () => {
  it('says nothing about light runners, even for an old runner that carries the label (OPS49)', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [runner({ name: 'crsp-light-1', labels: ['self-hosted', 'crsp-light'] })],
    });
    renderApp(api, '/pool/runners');
    // CRSP738: the runner table is captioned "Every runner of the pool" now; "Runners on <machine>" is in a closed More fold
    await screen.findByRole('table', { name: /^Every runner/ });
    expect(screen.queryByText(/light runners/)).toBeNull();
  });

  it('gives the next action for a failed runner', async () => {
    const api = signedIn().on('GET', '/api/v1/runners', {
      items: [runner({ state: 'failed', failed_reason: 'The folder is left behind.' })],
    });
    renderApp(api, '/pool/runners/issues');
    expect(await screen.findByRole('tab', { name: 'Issues 1' })).toBeTruthy();
    expect(screen.getByText('The folder is left behind.')).toBeTruthy();
    expect(
      within(screen.getByRole('table', { name: 'Runner setup issues' })).getByRole(
        'button',
        {
          name: 'Remove',
        },
      ),
    ).toBeTruthy();
  });
});

describe('the machine page (findings 7, 8, 9)', () => {
  const m = machine({
    backends: [
      { name: 'docker', present: true, usable: true, allowed: false, version: '27' },
      {
        name: 'firecracker',
        present: true,
        usable: false,
        allowed: false,
        reason: 'no /dev/kvm',
      },
    ],
    settings: { ...machine().settings, allowed_backends: [] },
  });

  it('writes a backend reason once, in Found on this machine (D771)', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/machines/m1', m),
      '/pool/machines/m1?tab=about',
    );
    await screen.findByRole('heading', { name: 'build-1' });
    expect(await screen.findByText('Found on this machine')).toBeTruthy();
    expect(screen.getAllByText(/no \/dev\/kvm/)).toHaveLength(1);
  });

  it('says an installed backend is not turned on, with no check box to tick it (D771)', async () => {
    renderApp(
      signedIn().on('GET', '/api/v1/machines/m1', m),
      '/pool/machines/m1?tab=about',
    );
    expect(await screen.findByText('Found on this machine')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tick docker' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('keeps Remove from pool in the Actions menu, and never Remove crsp (CRSP496, D771)', async () => {
    renderApp(signedIn().on('GET', '/api/v1/machines/m1', m), '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('button', { name: 'Remove from pool' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Remove crsp' })).toBeNull();
  });
});

describe('first run on the controller PC without a setup link (CRSP496)', () => {
  const firstRun = (over: object = {}) => ({
    has_app: false,
    has_owner: false,
    setup_link_redeemed: false,
    steps: { connect_github: 'todo', first_machine: 'todo', first_repository: 'todo' },
    ...over,
  });
  const backup = {
    id: 'crsp-backup-2026-11-14-0300',
    file: 'crsp-backup-2026-11-14-0300.tar.gz',
    created_at: '2026-11-14T03:00:00Z',
    state: 'good',
  };
  const TRAY = /choose Open in the tray menu of the controller.s machine/;

  it('goes straight into the wizard when the server reports local first-run access', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/setup', firstRun({ local_setup: true }))
      .on(
        'POST',
        '/api/v1/setup/local',
        firstRun({ local_setup: true, setup_link_redeemed: true }),
      )
      .on('GET', '/api/v1/setup/local/backups', { items: [] });
    renderApp(api, '/setup?wizard=1');
    expect(await screen.findByRole('group', { name: 'Connect GitHub' })).toBeTruthy();
    expect(api.count('POST', '/api/v1/setup/local')).toBe(1);
    expect(screen.queryByText(TRAY)).toBeNull();
    // No backup: nothing to restore is offered.
    await waitFor(() => expect(api.count('GET', '/api/v1/setup/local/backups')).toBe(1));
    expect(screen.queryByRole('button', { name: 'Restore from a backup' })).toBeNull();
  });

  it('still asks for the setup link when the server does not report local access', async () => {
    const api = signedIn().on('GET', '/api/v1/setup', firstRun());
    renderApp(api, '/setup?wizard=1');
    expect(await screen.findByText(TRAY)).toBeTruthy();
    expect(api.count('POST', '/api/v1/setup/local')).toBe(0);
    expect(api.count('GET', '/api/v1/setup/local/backups')).toBe(0);
    expect(screen.queryByRole('group', { name: 'Connect GitHub' })).toBeNull();
  });

  it('asks for the setup link when the server refuses local access', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/setup', firstRun({ local_setup: true }))
      .on('POST', '/api/v1/setup/local', () =>
        apiError(403, 'forbidden', 'open the setup page through a setup link'),
      );
    renderApp(api, '/setup?wizard=1');
    expect(await screen.findByText(TRAY)).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Connect GitHub' })).toBeNull();
  });

  it('offers to restore the newest backup and restores it after the question', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/setup', firstRun({ local_setup: true }))
      .on(
        'POST',
        '/api/v1/setup/local',
        firstRun({ local_setup: true, setup_link_redeemed: true }),
      )
      .on('GET', '/api/v1/setup/local/backups', { items: [backup] })
      .on('POST', '/api/v1/setup/local/backups/:id/restore', backup);
    renderApp(api, '/setup?wizard=1');
    fireEvent.click(await screen.findByRole('button', { name: 'Restore from a backup' }));
    const card = await screen.findByRole('dialog', { name: 'Restore from this backup?' });
    expect(within(card).getByText(/The current state is backed up first\./)).toBeTruthy();
    expect(api.count('POST', `/api/v1/setup/local/backups/${backup.id}/restore`)).toBe(0);
    fireEvent.click(within(card).getByRole('button', { name: 'Restore' }));
    expect(
      await screen.findByText(
        /Restoring crsp-backup-2026-11-14-0300\.tar\.gz\. The controller restarts/,
      ),
    ).toBeTruthy();
    const call = api.calls.find((c) => c.path.endsWith('/restore'));
    expect(call?.path).toBe(`/api/v1/setup/local/backups/${backup.id}/restore`);
    expect(call?.query.get('confirm')).toBe('true');
  });

  it('offers no restore through a setup link from the tray', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/setup', firstRun({ setup_link_redeemed: true }))
      .on('GET', '/api/v1/setup/local/backups', { items: [backup] });
    renderApp(api, '/setup?wizard=1');
    expect(await screen.findByRole('group', { name: 'Connect GitHub' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Restore from a backup' })).toBeNull();
    expect(api.count('GET', '/api/v1/setup/local/backups')).toBe(0);
  });
});
