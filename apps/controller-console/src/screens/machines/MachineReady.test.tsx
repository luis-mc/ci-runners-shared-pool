// CRSP711: the machine page opens "Get this machine ready" when a backend is missing.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, runner, signedIn } from '../../testing/mock';
import { readyNeed } from './MachineReady';

afterEach(cleanup);

const missing = machine({
  name: 'GameRoomPC',
  os: 'windows',
  backends: [
    { name: 'wsl2', present: false, usable: false, allowed: false },
    { name: 'docker', present: true, usable: false, allowed: false },
  ],
});

describe('readyNeed', () => {
  it('names each backend that is missing or not running', () => {
    expect(readyNeed(missing, [])?.words).toBe(
      'GameRoomPC is not ready to run its runners: WSL2 is missing, Docker is not running.',
    );
  });
  it('says nothing when the machine is offline or every backend works', () => {
    expect(readyNeed({ ...missing, online: false }, [])).toBeUndefined();
    expect(readyNeed(machine(), [])).toBeUndefined();
  });
  it('takes the system and kind of the runner that needs the backend', () => {
    const r = runner({ backend: 'docker', os: 'linux', kind: 'persistent' });
    expect(readyNeed(missing, [r])).toMatchObject({ os: 'linux', kind: 'persistent' });
  });
  it('names no engine for a machine whose runners are all Windows runners on the machine itself (LOOK498)', () => {
    const win = runner({ backend: 'persistent', os: 'windows', kind: 'persistent' });
    expect(readyNeed(missing, [win, win])).toBeUndefined();
    const lin = runner({ backend: 'docker', os: 'linux', kind: 'ephemeral' });
    expect(readyNeed(missing, [win, lin])?.words).toContain('Docker is not running');
  });
  it('asks for a container engine when none is listed at all', () => {
    expect(readyNeed(machine({ name: 'box', backends: [] }), [])?.words).toBe(
      'No container engine answers on box. Linux runners need one.',
    );
  });
});

describe('Machine page', () => {
  it('shows the note and a link with the right address when a backend is missing', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', missing)
      .on('GET', '/api/v1/runners', {
        items: [
          runner({ machine_id: 'm1', backend: 'docker', os: 'linux', kind: 'ephemeral' }),
        ],
      });
    renderApp(api, '/pool/machines/m1');
    expect(
      await screen.findByText(/WSL2 is missing, Docker is not running/),
    ).toBeTruthy();
    const link = screen.getByText('Get this machine ready').closest('a')!;
    expect(link.getAttribute('href')).toBe(
      '/pool/machines/m1/ready?os=linux&kind=ephemeral&return=%2Fpool%2Fmachines%2Fm1',
    );
  });

  it('shows nothing when every backend is usable', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/machines/:id', machine())
      .on('GET', '/api/v1/runners', { items: [] });
    renderApp(api, '/pool/machines/m1');
    await screen.findByRole('heading', { level: 1, name: 'build-1' });
    expect(screen.queryByText('Get this machine ready')).toBeNull();
  });
});
