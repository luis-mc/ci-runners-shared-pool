// RES3 (owner decision D59): the add-machine wizard is copy-and-wait with live progress waiting -> connected
// -> ready, plus an optional "I have SSH" path for Linux and macOS whose key is used once and never kept.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TIMING } from '../../timing';
import { MockApi, apiError, machine, renderApp, signedIn } from '../../testing/mock';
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

const code = (extra: object = {}) => ({
  id: 'j1',
  state: 'waiting',
  progress: 'waiting',
  created_at: '2026-11-14T10:00:00Z',
  expires_at: '2099-11-14T10:15:00Z',
  ...extra,
});

function api(poll: () => object): MockApi {
  return signedIn()
    .on('GET', '/api/v1/machines', { items: [] })
    .on('GET', '/api/v1/machines/:id', machine())
    .on('GET', '/api/v1/install-command', {
      controller_address: 'c',
      agent_port: 8461,
      cert_sha256: 'ab',
      items: [
        { os: 'linux', command: 'sudo crsp agent install --join-code <join code>' },
      ],
    })
    .on('POST', '/api/v1/join-codes', {
      code: 'CODE-1',
      join_code: code(),
      commands: {
        controller_address: 'c',
        agent_port: 8461,
        cert_sha256: 'ab',
        items: [{ os: 'linux', command: 'sudo crsp agent install --join-code CODE-1' }],
      },
    })
    .on('GET', '/api/v1/join-codes/:id', () => poll())
    .on('DELETE', '/api/v1/join-codes/:id', undefined);
}

const press = async (label: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name: label }));

describe('progressOf', () => {
  it('reads the progress, and treats a joined code with none as ready', () => {
    const base = code();
    expect(progressOf({ ...base, state: 'waiting' } as never)).toBe('waiting');
    expect(progressOf({ ...base, progress: 'connected' } as never)).toBe('connected');
    const old = { ...base, state: 'joined' } as Record<string, unknown>;
    delete old['progress'];
    expect(progressOf(old as never)).toBe('ready');
  });
});

describe('Copy and wait', () => {
  it('puts the system and the join method side by side in one field grid (CRSP412, CORE-7)', async () => {
    renderApp(
      api(() => code()),
      '/pool/machines/add',
    );
    const grid = (await screen.findByRole('radio', { name: 'Linux' })).closest(
      '.ds-field-grid',
    );
    expect(grid).toBeTruthy();
    expect(
      screen.getByRole('radio', { name: 'Run a command' }).closest('.ds-field-grid'),
    ).toBe(grid);
  });

  it('shows one Copy button with the join command, then waiting, connected and ready', async () => {
    let n = 0;
    const a = api(() => {
      n += 1;
      if (n < 3) return code();
      if (n < 6)
        return code({ state: 'joined', progress: 'connected', machine_id: 'm1' });
      return code({ state: 'joined', progress: 'ready', machine_id: 'm1' });
    });
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    fireEvent.click(screen.getByRole('radio', { name: 'Run a command' }));
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await screen.findByText(/Nothing has changed yet/);
    expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull();
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    const block = await screen.findByLabelText('Join command');
    expect(block.textContent).toContain('--join-code CODE-1');
    expect(screen.getAllByRole('button', { name: 'Copy' })).toHaveLength(1);
    expect(screen.getByText('Waiting for the agent')).toBeTruthy();
    // LOOK379 (D668): three numbered steps above the command.
    const steps = screen.getByRole('list', { name: 'What to do with the command' });
    expect(within(steps).getAllByRole('listitem')).toHaveLength(3);
    await screen.findByText('The machine joined the pool.');
    // LOOK379 (D668): Done shows the machine first, as plain facts.
    expect(screen.getByText('Backends found')).toBeTruthy();
    expect(screen.getByText('Backends found').closest('.ds-inline-facts')).toBeTruthy();
    expect(a.count('GET', '/api/v1/join-codes/j1')).toBeGreaterThanOrEqual(6);
  });

  it('stays in progress while the agent is connected but not ready', async () => {
    const a = api(() =>
      code({ state: 'joined', progress: 'connected', machine_id: 'm1' }),
    );
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await screen.findByLabelText('Join command');
    await waitFor(() =>
      expect(a.count('GET', '/api/v1/join-codes/j1')).toBeGreaterThan(2),
    );
    expect(screen.queryByText('The machine joined the pool.')).toBeNull();
    const group = screen.getByRole('group', { name: 'Add a machine' });
    expect(within(group).getAllByText('in progress')).toHaveLength(1);
  });

  it('offers the SSH choice for Windows with its note', async () => {
    renderApp(
      api(() => code()),
      '/pool/machines/add',
    );
    await screen.findByRole('radio', { name: 'Windows' });
    fireEvent.click(screen.getByRole('radio', { name: 'Windows' }));
    expect(screen.getByRole('radio', { name: 'Over SSH' })).toBeTruthy();
    expect(screen.getByText(/Run the command in an administrator terminal/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'Over SSH' }));
    expect(screen.getByText(/needs the OpenSSH server/)).toBeTruthy();
  });
});

describe('Over SSH', () => {
  const fill = () => {
    fireEvent.click(screen.getByRole('radio', { name: 'Over SSH' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Host' }), {
      target: { value: 'build1.lan' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'User' }), {
      target: { value: 'ci' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: 'SSH key file' }), {
      target: { value: '-----BEGIN KEY-----\nabc\n-----END KEY-----' },
    });
  };

  it('asks for what is missing before Review', async () => {
    renderApp(
      api(() => code()),
      '/pool/machines/add',
    );
    await screen.findByRole('radio', { name: 'Linux' });
    fireEvent.click(screen.getByRole('radio', { name: 'Over SSH' }));
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    expect(await screen.findByText('Enter the host name or address.')).toBeTruthy();
    expect(screen.getByText('Paste the SSH key file.')).toBeTruthy();
    expect(screen.queryByText(/Nothing has changed yet/)).toBeNull();
  });

  it('confirms the host key, sends the key once and then waits for the agent', async () => {
    let posts = 0;
    const a = api(() =>
      code({ state: 'joined', progress: 'ready', machine_id: 'm1' }),
    ).on('POST', '/api/v1/join-codes/ssh', (c) => {
      posts += 1;
      const body = c.body as { host_fingerprint?: string };
      if (!body.host_fingerprint)
        return apiError(409, 'needs_confirmation', 'Confirm the host key.', [
          { kind: 'item', text: 'SHA256:hostkey' },
        ]);
      return Response.json(code(), { status: 201 });
    });
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    fill();
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await screen.findByText(/Nothing has changed yet/);
    expect(screen.getByText('Over SSH as ci on build1.lan')).toBeTruthy();
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    const dialog = await screen.findByRole('dialog', { name: 'Is this the host key?' });
    expect(within(dialog).getByText(/SHA256:hostkey/)).toBeTruthy();
    expect(posts).toBe(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, sign in' }));
    await screen.findByText('The machine joined the pool.');
    expect(posts).toBe(2);
    const sent = a.calls.filter((c) => c.path === '/api/v1/join-codes/ssh');
    expect(sent[1]?.body).toMatchObject({
      os: 'linux',
      host: 'build1.lan',
      user: 'ci',
      port: 22,
      host_fingerprint: 'SHA256:hostkey',
    });
    expect(JSON.stringify(sent[1]?.body)).toContain('BEGIN KEY');
    // The key never reaches a URL, and the page does not show it again.
    expect(sent.every((c) => !c.query.toString().includes('KEY'))).toBe(true);
    expect(document.body.textContent).not.toContain('BEGIN KEY');
  });

  it('says why SSH failed and goes back to Review', async () => {
    const a = api(() => code()).on(
      'POST',
      '/api/v1/join-codes/ssh',
      apiError(400, 'bad_request', 'the install command did not finish on build1.lan'),
    );
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    fill();
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    expect(await screen.findByText(/Could not join over SSH/)).toBeTruthy();
    expect(screen.getByText(/did not finish on build1.lan/)).toBeTruthy();
  });

  it('sends os windows over SSH and shows the reason when the user is not an administrator', async () => {
    const a = api(() => code()).on('POST', '/api/v1/join-codes/ssh', (c) => {
      const body = c.body as { host_fingerprint?: string };
      if (!body.host_fingerprint)
        return apiError(409, 'needs_confirmation', 'Confirm the host key.', [
          { kind: 'item', text: 'SHA256:hostkey' },
        ]);
      return apiError(
        400,
        'bad_request',
        'the SSH user is not an administrator on this machine',
      );
    });
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Windows' });
    fireEvent.click(screen.getByRole('radio', { name: 'Windows' }));
    fill();
    expect(screen.getByText(/needs the OpenSSH server/)).toBeTruthy();
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    const dialog = await screen.findByRole('dialog', { name: 'Is this the host key?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, sign in' }));
    expect(await screen.findByText(/not an administrator on this machine/)).toBeTruthy();
    const sent = a.calls.filter((c) => c.path === '/api/v1/join-codes/ssh');
    expect(sent[1]?.body).toMatchObject({
      os: 'windows',
      host_fingerprint: 'SHA256:hostkey',
    });
  });
});

// machines R5.65 (CRSP122): "Download an installer" is one more entry of the join choice. The file is made
// only when Join a machine is pressed; the wizard then waits on the code's progress like a copied command.
// CRSP818: no bare crsp command; the reason shows, the primary is off and the other ways stay.
describe('No command for a system', () => {
  it('shows the reason, disables the primary with it and never shows a command', async () => {
    const reason =
      'The installer for Linux could not be found. Use the installer file or Over SSH.';
    const a = signedIn()
      .on('GET', '/api/v1/machines', { items: [] })
      .on('GET', '/api/v1/install-command', {
        controller_address: 'c',
        agent_port: 8461,
        cert_sha256: 'ab',
        items: [{ os: 'linux', reason }],
      });
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    await press('Next');
    await screen.findByText(/Nothing has changed yet/);
    expect(
      (await screen.findAllByText(/The installer for Linux could not be found/)).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(/pick Installer file or Over SSH/)).toBeTruthy();
    const primary = screen.getByRole('button', { name: /Get the command/ });
    expect(
      (primary as HTMLButtonElement).disabled ||
        primary.getAttribute('aria-disabled') === 'true',
    ).toBe(true);
    expect(document.body.textContent).not.toMatch(/crsp agent install/);
    expect(a.count('POST', '/api/v1/join-codes')).toBe(0);
  });
});

describe('Installer file', () => {
  let saved: { name: string; type: string }[] = [];
  beforeEach(() => {
    saved = [];
    URL.createObjectURL = (b: Blob) => {
      saved.push({ name: '', type: b.type });
      return 'blob:x';
    };
    URL.revokeObjectURL = () => undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      const last = saved[saved.length - 1];
      if (last) last.name = this.download;
    });
  });

  const file = (name = 'crsp-join-linux-until-20991114T1015Z.sh') =>
    new Response('#!/bin/sh\n', {
      status: 201,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${name}"`,
        'X-Join-Code-Id': 'j1',
      },
    });

  it('makes no file before the press, then saves it and waits for the agent', async () => {
    let n = 0;
    const a = api(() => {
      n += 1;
      return n < 3
        ? code()
        : code({ state: 'joined', progress: 'ready', machine_id: 'm1' });
    }).on('POST', '/api/v1/join-files', () => file());
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    fireEvent.click(screen.getByRole('radio', { name: 'Installer file' }));
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await screen.findByText('A downloaded installer');
    expect(a.count('POST', '/api/v1/join-files')).toBe(0);
    expect(a.count('POST', '/api/v1/join-codes')).toBe(0);
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await screen.findByText(/crsp-join-linux-until-20991114T1015Z\.sh/);
    expect(a.count('POST', '/api/v1/join-files')).toBe(1);
    expect(a.count('POST', '/api/v1/join-codes')).toBe(0);
    expect(a.calls.find((c) => c.path === '/api/v1/join-files')?.body).toEqual({
      os: 'linux',
      ttl_minutes: 15,
    });
    expect(saved.map((f) => f.name)).toEqual(['crsp-join-linux-until-20991114T1015Z.sh']);
    expect(screen.queryByLabelText('Join command')).toBeNull();
    await screen.findByText('The machine joined the pool.');
  });

  it('is offered for Windows too, with the words for it', async () => {
    const a = api(() => code()).on('POST', '/api/v1/join-files', () =>
      file('crsp-join-windows-until-20991114T1015Z.cmd'),
    );
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Windows' });
    fireEvent.click(screen.getByRole('radio', { name: 'Windows' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Installer file' }));
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await screen.findByText(/double-click it and accept the administrator prompt/);
    expect(a.calls.find((c) => c.path === '/api/v1/join-files')?.body).toMatchObject({
      os: 'windows',
    });
  });

  it('says why when the controller has no packages, and offers the command instead', async () => {
    const a = api(() => code()).on('POST', '/api/v1/join-files', () =>
      apiError(
        501,
        'not_implemented',
        'This controller has no release packages. Copy the command instead.',
      ),
    );
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    fireEvent.click(screen.getByRole('radio', { name: 'Installer file' }));
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await screen.findByText(/Could not make the installer\./);
    expect(screen.getByText(/Copy the command instead/)).toBeTruthy();
    expect(saved).toHaveLength(0);
  });

  it('numbers the steps of the command and of the installer per system (LOOK379, D668)', () => {
    expect(commandSteps('linux')[0]).toMatch(/terminal as a user that may use sudo/);
    expect(commandSteps('windows')[0]).toMatch(/PowerShell as administrator/);
    expect(commandSteps('windows')[1]).not.toMatch(/sudo/);
    expect(installerSteps('macos', 'f.command')).toHaveLength(4);
    expect(installerSteps('linux', 'f.sh')[0]).toMatch(/Find the file f\.sh/);
    expect(installerSteps('windows', 'f.cmd')[2]).toMatch(/double-click/);
  });

  it('counts the steps done the same for the bar and the list (LOOK379, D668)', () => {
    expect(
      ['waiting', 'connected', 'runners_ready', 'ready'].map((p) =>
        stepsDone(p as never),
      ),
    ).toEqual([0, 2, 3, 4]);
  });

  it('words the steps per system', () => {
    expect(downloadWords('macos', 'f.command')).toMatch(/run it with sh in Terminal/);
    expect(downloadWords('windows', 'f.cmd')).toMatch(
      /one-time join code, valid 15 minutes\. Delete the file after you use it/,
    );
    expect(downloadWords('linux', 'f.sh')).toMatch(/run it with sh\. It asks for sudo/);
  });
});

// CRSP496: when the controller's own PC is not in the pool, step 1 offers Add this PC first. One press, no
// system, method, code or installer question; the built-in agent joins by itself.
describe('Add this PC', () => {
  it('is offered first and adds the PC with one press, without a join code or installer', async () => {
    let inPool = false;
    const a = api(() => code())
      .on('GET', '/api/v1/this-pc', () =>
        inPool
          ? { in_pool: true, machine_id: 'm1', can_add: false, adding: false }
          : { in_pool: false, can_add: true, adding: false },
      )
      .on('POST', '/api/v1/this-pc', () => {
        inPool = true;
        return { in_pool: false, can_add: false, adding: true };
      });
    renderApp(a, '/pool/machines/add');
    await press('Add this PC');
    expect(screen.queryByText('System of the new machine')).toBeNull();
    expect(screen.queryByText('How the machine joins')).toBeNull();
    expect(await screen.findByText('The machine joined the pool.')).toBeTruthy();
    expect(a.count('POST', '/api/v1/this-pc')).toBe(1);
    expect(a.count('POST', '/api/v1/join-codes')).toBe(0);
    expect(a.count('POST', '/api/v1/join-files')).toBe(0);
  });

  it('keeps the system and join method for another machine', async () => {
    const a = api(() => code()).on('GET', '/api/v1/this-pc', {
      in_pool: false,
      can_add: true,
      adding: false,
    });
    renderApp(a, '/pool/machines/add');
    const which = await screen.findByRole('radio', { name: 'Run a command' });
    fireEvent.click(which);
    expect(await screen.findByText('System of the new machine')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Installer file' })).toBeTruthy();
  });

  it('is not offered while the controller PC is in the pool', async () => {
    const a = api(() => code()).on('GET', '/api/v1/this-pc', {
      in_pool: true,
      machine_id: 'm1',
      can_add: false,
      adding: false,
    });
    renderApp(a, '/pool/machines/add');
    expect(await screen.findByText('System of the new machine')).toBeTruthy();
    expect(screen.queryByRole('radio', { name: 'Add this PC' })).toBeNull();
  });
});

describe('Runners step and system notes', () => {
  it('shows Runners created between Agent connected and Machine ready (P11)', async () => {
    const a = api(() =>
      code({ state: 'joined', progress: 'runners_ready', machine_id: 'm1' }),
    );
    renderApp(a, '/pool/machines/add');
    await screen.findByRole('radio', { name: 'Linux' });
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await press(/^(Next|Get the command|Download the installer|Connect and install)$/);
    await screen.findByLabelText('Join command');
    expect(await screen.findByText('Runners created')).toBeTruthy();
    expect(screen.queryByText('The machine joined the pool.')).toBeNull();
  });

  it('says the note for each system', () => {
    expect(systemNote('linux')).toMatch(/Docker/);
    expect(systemNote('macos')).toMatch(/Tart/);
    expect(systemNote('windows')).toMatch(/Administrator PowerShell/);
  });
});
