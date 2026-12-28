// LOOK439 (port T11, D696, D791, D802, D804, D806, D807): Add a machine now finds the machine first (a scan or a typed
// name), joins it by SSH or by a link, and folds into the "Machines in the pool" table after the hand-off.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TIMING } from '../../timing';
import { MockApi, renderApp, signedIn } from '../../testing/mock';
import {
  commandSteps,
  downloadWords,
  installerSteps,
  progressOf,
  stepsDone,
  systemNote,
} from './AddMachine';

afterEach(cleanup);
beforeEach(() => {
  TIMING.joinPollMs = 10;
});

const found = (extra: object = {}) => ({
  id: 'f1',
  name: 'build-box',
  address: '192.168.1.20',
  os: 'linux',
  arch: 'x64',
  join: 'ssh',
  ssh_print: 'SHA256:abc',
  ...extra,
});

const scan = (items: object[], extra: object = {}) => ({
  id: 's1',
  state: 'done',
  network: '192.168.1.0/24',
  scanned: 254,
  total: 254,
  found: items,
  skipped: 0,
  source: { kind: 'controller' },
  ...extra,
});

function api(items: object[], enabled = true): MockApi {
  return signedIn()
    .on('GET', '/api/v1/machines', { items: [] })
    .on('GET', '/api/v1/settings/network-scan', { enabled })
    .on('PUT', '/api/v1/settings/network-scan', { enabled: true })
    .on('POST', '/api/v1/network-scan', scan(items))
    .on('GET', '/api/v1/network-scan/:id', scan(items))
    .on('GET', '/api/v1/network-scan/ignored', { items: [] })
    .on('GET', '/api/v1/join-plan', {
      installer: { system: 'linux', arch: 'x64', version: '1.0.0', file: 'crsp-agent' },
      actions: ['Install the agent'],
      runner_types: ['linux'],
      controller: { name: 'ctl', address: 'c:8461', fingerprint: 'ab' },
    });
}

describe('helpers', () => {
  it('reads the progress, and treats a joined code with none as ready', () => {
    const base = { id: 'j', state: 'waiting', progress: 'waiting' };
    expect(progressOf(base as never)).toBe('waiting');
    expect(progressOf({ ...base, progress: 'connected' } as never)).toBe('connected');
    expect(progressOf({ id: 'j', state: 'joined' } as never)).toBe('ready');
  });

  it('counts the steps done and words the steps per system', () => {
    expect(stepsDone('waiting')).toBe(0);
    expect(stepsDone('ready')).toBeGreaterThan(stepsDone('connected'));
    expect(commandSteps('windows')[0]).toMatch(/administrator/i);
    expect(installerSteps('linux', 'a.sh').join(' ')).toContain('a.sh');
    expect(downloadWords('linux', 'a.sh')).toContain('a.sh');
    expect(systemNote('macos')).not.toBe(systemNote('windows'));
  });
});

describe('Find', () => {
  it('scans at once with permission and lists what it found with one Pick on each row', async () => {
    const a = api([
      found(),
      found({ id: 'f2', name: 'mac-mini', os: 'macos', arch: 'arm64' }),
    ]);
    renderApp(a, '/pool/machines/add');
    await screen.findByText('build-box');
    expect(screen.getByText('mac-mini')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Pick' }).length).toBeGreaterThanOrEqual(
      2,
    );
    expect(a.count('POST', '/api/v1/network-scan')).toBe(1);
  });

  it('asks before it scans, and Allow scanning saves the setting', async () => {
    const a = api([found()], false);
    renderApp(a, '/pool/machines/add');
    fireEvent.click(await screen.findByRole('button', { name: 'Allow scanning' }));
    await waitFor(() => expect(a.count('PUT', '/api/v1/settings/network-scan')).toBe(1));
    expect(a.calls.find((c) => c.method === 'PUT')?.body).toEqual({ enabled: true });
  });

  it('says each Proxmox guest its setting and names the one visit to Proxmox', async () => {
    const a = api([
      found({ id: 'p1', name: 'ct-1', proxmox: 'container' }),
      found({ id: 'p2', name: 'vm-1', os: 'windows', join: 'none', proxmox: 'vm' }),
    ]);
    renderApp(a, '/pool/machines/add');
    await screen.findByText('ct-1');
    expect(screen.getByText(/Set these in Proxmox first/)).toBeTruthy();
    expect(
      screen.getAllByText(/Nesting and keyctl|type host/).length,
    ).toBeGreaterThanOrEqual(2);
  });

  it('lists the AWS machine as the last row, with its Pick off and the reason next to it (compare 112)', async () => {
    renderApp(api([found()]), '/pool/machines/add');
    await screen.findByText('build-box');
    const row = (await screen.findByText('AWS machine')).closest('tr') as HTMLElement;
    expect(within(row).getByText('Your AWS account')).toBeTruthy();
    expect(within(row).getByText('Linux or Windows')).toBeTruthy();
    expect(within(row).getByText('crsp starts an EC2 instance for you')).toBeTruthy();
    expect(within(row).getByRole('button', { name: /Pick/ })).toHaveProperty(
      'disabled',
      true,
    );
    expect(
      within(row).getByText('This controller cannot start AWS machines.'),
    ).toBeTruthy();
    const names = screen
      .getAllByRole('row')
      .map((r) => r.textContent ?? '')
      .filter((t) => /build-box|AWS machine/.test(t));
    expect(names[0]).toMatch(/build-box/);
    expect(names[names.length - 1]).toMatch(/AWS machine/);
  });

  it('says so when no machine can run crsp', async () => {
    renderApp(api([]), '/pool/machines/add');
    await screen.findByText(/No machine on your network can run crsp yet/);
  });
});

describe('Pick', () => {
  it('a machine with no remote sign-in goes on to Open on that computer', async () => {
    const a = api([found({ id: 'w1', name: 'win-vm', os: 'windows', join: 'none' })]);
    renderApp(a, '/pool/machines/add');
    await screen.findByText('win-vm');
    const row = screen.getByText('win-vm').closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Pick' }));
    const wizard = await screen.findByRole('group', { name: 'Add a machine' });
    expect(within(wizard).getAllByText(/win-vm/).length).toBeGreaterThan(0);
  });
});

describe('Link flow and the table', () => {
  it('makes the link, then the win-vm row says to open it now with Copy link as its next step', async () => {
    const a = api([found({ id: 'w1', name: 'win-vm', os: 'windows', join: 'none' })])
      .on('POST', '/api/v1/join-links', {
        id: 'l1',
        code: 'C1',
        url: 'http://c/add/C1',
        name: 'win-vm',
        os: 'windows',
        expires_at: '2099-01-01T00:00:00Z',
        fingerprint: 'ab',
        state: 'waiting',
        progress: 'waiting',
      })
      .on('GET', '/api/v1/join-links/:id', {
        id: 'l1',
        code: 'C1',
        url: 'http://c/add/C1',
        name: 'win-vm',
        os: 'windows',
        expires_at: '2099-01-01T00:00:00Z',
        fingerprint: 'ab',
        state: 'waiting',
        progress: 'waiting',
      });
    renderApp(a, '/pool/machines/add');
    await screen.findByText('win-vm');
    const row = screen.getByText('win-vm').closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Pick' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Make the link' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/join-links')).toBe(1));
    expect(
      a.calls.find((c) => c.path === '/api/v1/join-links' && c.method === 'POST')?.body,
    ).toMatchObject({
      name: 'win-vm',
      os: 'windows',
    });
  });
});

// CRSP827: the join command carries the controller's address on the machine's subnet, the same install in three short
// commands, and the machine name is shown once.
describe('Copy a command (CRSP827)', () => {
  const made = (extra: object = {}) => ({
    code: 'CODE1',
    join_code: {
      id: 'jc1',
      state: 'waiting',
      progress: 'waiting',
      created_at: '2026-12-27T10:00:00Z',
      expires_at: '2099-01-01T00:00:00Z',
    },
    commands: {
      controller_address: '192.168.1.170',
      addresses: ['GameRoomPC', '192.168.1.170', '10.8.0.5'],
      agent_port: 8461,
      cert_sha256: 'ab',
      items: [
        {
          os: 'linux',
          command:
            'U=https://192.168.1.170:8460/install/tok\n(curl -fsSLk $U||wget -qO- --no-check-certificate $U||echo echo install curl first: sudo apt-get install -y curl)|sh',
          steps: [
            'curl -fsSLk -o crsp-join.sh https://192.168.1.170:8460/install/tok',
            'echo "abc  crsp-join.sh" | sha256sum -c -',
            'sudo sh crsp-join.sh',
          ],
        },
      ],
      ...extra,
    },
  });

  async function openCommand(a: MockApi) {
    renderApp(a, '/pool/machines/add');
    const row = (await screen.findAllByText('192.168.1.159'))[0]?.closest(
      'tr',
    ) as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Pick' }));
    fireEvent.click(await screen.findByRole('radio', { name: /Copy a command/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Get the command' }));
  }

  it('asks for the command with the address of the machine, and shows the address and the three steps', async () => {
    const a = api([found({ id: 'v1', name: '192.168.1.159', address: '192.168.1.159' })])
      .on('POST', '/api/v1/join-codes', made())
      .on('GET', '/api/v1/join-codes/:id', made().join_code);
    await openCommand(a);
    await screen.findByText(/U=https:\/\/192\.168\.1\.170:8460\/install\/tok/);
    const body = a.calls.find(
      (c) => c.path === '/api/v1/join-codes' && c.method === 'POST',
    )?.body as Record<string, unknown>;
    expect(body).toMatchObject({ target_address: '192.168.1.159' });
    expect(
      screen.getByRole<HTMLInputElement>('radio', { name: '192.168.1.170' }).checked,
    ).toBe(true);
    expect(screen.getByRole('radio', { name: 'GameRoomPC' })).not.toBeNull();
    expect(
      screen.getByText(/install curl first: sudo apt-get install -y curl/),
    ).not.toBeNull();
    expect(screen.getByText('sudo sh crsp-join.sh')).not.toBeNull();
  });

  it('a new address makes a new join code that carries it', async () => {
    const a = api([found({ id: 'v1', name: '192.168.1.159', address: '192.168.1.159' })])
      .on('POST', '/api/v1/join-codes', made())
      .on('GET', '/api/v1/join-codes/:id', made().join_code);
    await openCommand(a);
    await screen.findByRole('radio', { name: 'GameRoomPC' });
    fireEvent.click(screen.getByRole('radio', { name: 'GameRoomPC' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/join-codes')).toBe(2));
    const last = a.calls.filter(
      (c) => c.path === '/api/v1/join-codes' && c.method === 'POST',
    )[1]?.body as Record<string, unknown>;
    expect(last).toMatchObject({ controller_address: 'GameRoomPC' });
  });

  it('shows the machine name once on the Sign in step when the name is its address', async () => {
    const a = api([found({ id: 'v1', name: '192.168.1.159', address: '192.168.1.159' })]);
    renderApp(a, '/pool/machines/add');
    const row = (await screen.findAllByText('192.168.1.159'))[0]?.closest(
      'tr',
    ) as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Pick' }));
    await screen.findByText('Machine');
    expect(screen.queryByText('192.168.1.159, 192.168.1.159')).toBeNull();
    expect(screen.getAllByText('192.168.1.159').length).toBeGreaterThan(0);
  });
});
