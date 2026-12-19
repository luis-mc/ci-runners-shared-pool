// D681, D682 (LOOK386): the controller's own PC is paused and removed like any other machine and comes back with Add
// this PC to the pool; the agent installers show only as a notice when one is missing.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, machine, renderApp, signedIn } from '../../testing/mock';
import { installerLine } from '../settings/installerStatus';

afterEach(cleanup);

const installer = (os: 'linux' | 'windows' | 'macos', stored: boolean) => ({
  name: `CrspAgent-1.4.0-${os}-amd64`,
  os,
  arch: 'amd64' as const,
  format: 'tar.gz' as const,
  sha256: 'a'.repeat(64),
  stored,
});
const installers = (...list: ReturnType<typeof installer>[]) => ({
  version: '1.4.0',
  have_sums: true,
  from_release: false,
  installers: list,
});

describe('The controller PC (D681)', () => {
  const hub = () => machine({ id: 'm1', name: 'hub', is_controller: true });

  it('offers Restart the agent and Remove from pool in the Actions menu on its own page (D771)', async () => {
    const api = signedIn().on('GET', '/api/v1/machines/:id', hub());
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('button', { name: 'Restart the agent' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remove from pool' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    expect(screen.queryByText(/stays in the pool/)).toBeNull();
  });

  const removeApi = () =>
    signedIn()
      .on('GET', '/api/v1/machines/:id', hub())
      .on('GET', '/api/v1/machines', { items: [hub()] })
      .on('GET', '/api/v1/runners', { items: [] })
      .on('DELETE', '/api/v1/machines/:id', (c) =>
        c.query.get('confirm')
          ? {
              id: 'c1',
              machine_id: 'm1',
              kind: 'remove',
              state: 'done',
              started_at: 'x',
              waiting_for: [],
            }
          : apiError(409, 'needs_confirmation', 'removing hub drains it first'),
      );

  it('asks what goes and removes on yes', async () => {
    const api = removeApi();
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove from pool' }));
    expect(await screen.findByText('Remove hub?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(api.count('DELETE', '/api/v1/machines/m1')).toBe(2));
  });

  it('says the controller keeps running in the Remove question of its own PC (D681)', async () => {
    renderApp(removeApi(), '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Actions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove from pool' }));
    expect(await screen.findByText('Remove hub?')).toBeTruthy();
    expect(screen.getByText(/The controller keeps running on this PC/)).toBeTruthy();
  });
});

describe('Setup > Machines (D681, D682)', () => {
  const page = (
    pc: Record<string, unknown> | undefined,
    inst: Record<string, unknown>,
  ) => {
    const api = signedIn()
      .on('GET', '/api/v1/machines', { items: [machine()] })
      .on('GET', '/api/v1/runners', { items: [] })
      .on('GET', '/api/v1/doctor/findings', { items: [] })
      .on('GET', '/api/v1/agent-installers', inst);
    return pc ? api.on('GET', '/api/v1/this-pc', pc) : api;
  };

  it('offers Add this PC to the pool when the controller PC is out of the pool', async () => {
    renderApp(
      page({ in_pool: false, can_add: true, adding: false }, installers()),
      '/pool/machines',
    );
    expect(
      await screen.findByRole('button', { name: 'Add this PC to the pool' }),
    ).toBeTruthy();
  });

  it('has no Add this PC button while it is in the pool, and never an Agent installers button', async () => {
    renderApp(
      page(
        { in_pool: true, can_add: false, adding: false, machine_id: 'm1' },
        installers(installer('linux', true)),
      ),
      '/pool/machines',
    );
    await screen.findByRole('table', { name: /Every machine/ });
    expect(screen.queryByRole('button', { name: 'Add this PC to the pool' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Agent installers' })).toBeNull();
    expect(screen.queryByText(/installers are missing/)).toBeNull();
  });

  it('says which installers are missing, with a link to Import', async () => {
    renderApp(
      page(undefined, installers(installer('linux', true), installer('windows', false))),
      '/pool/machines',
    );
    expect(
      await screen.findByText(/Agent installers are missing for Windows amd64/),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'Import the agent installers' })
        .getAttribute('href'),
    ).toBe('/settings/updates/agent-installers/import');
  });
});

describe('installerLine (D682)', () => {
  it('states stored or missing per system and CPU', () => {
    expect(installerLine([installer('linux', true), installer('windows', false)])).toBe(
      'Linux amd64 stored, Windows amd64 missing',
    );
    expect(installerLine([])).toBe('No installer listed yet');
  });
});
