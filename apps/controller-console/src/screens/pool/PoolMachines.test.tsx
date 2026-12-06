// LOOK58c: Pool > Machines cards with health and job stats, the 24 h / 7 d switch, the empty states and the machine page.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, runner, signedIn, type MockApi } from '../../testing/mock';
import {
  fullHealth,
  machineStats,
  statsSet,
  unknownHealth,
} from '../../testing/machineHealthData';
import type { Schemas } from '../../api/api';

afterEach(cleanup);

function api(
  opts: {
    machines?: Schemas['Machine'][];
    health?: Schemas['MachineHealth'];
    runners?: Schemas['Runner'][];
  } = {},
): MockApi {
  return signedIn()
    .on('GET', '/api/v1/machines', { items: opts.machines ?? [machine()] })
    .on('GET', '/api/v1/machines/:id', (opts.machines ?? [machine()])[0])
    .on('GET', '/api/v1/machines/:id/health', opts.health ?? fullHealth())
    .on('GET', '/api/v1/machines/:id/job-stats', (c) =>
      c.query.get('window') === '7d'
        ? machineStats('7d', {
            machine: statsSet({
              counts: { ...statsSet().counts, succeeded: 140, total: 150 },
            }),
          })
        : machineStats('24h'),
    )
    .on('GET', '/api/v1/runners', { items: opts.runners ?? [runner()] });
}

describe('Pool > Machines table (LOOK168)', () => {
  const fine = machine({ id: 'm1', name: 'build-1' });
  const offline = machine({
    id: 'm2',
    name: 'Rpi5',
    online: false,
    state_since: '2026-11-14T07:57:00Z',
    state_reason: 'no heartbeat',
    last_seen_at: '2026-11-14T07:57:00Z',
  });
  const sick = machine({
    id: 'm3',
    name: 'GameRoomPC',
    agent_version: '1.4.2',
    worst_disk_used_pct: 93,
    problem: { kind: 'disk', reason: 'The Docker disk is 93% full.' },
  });
  const draining = machine({
    id: 'm4',
    name: 'Mac mini',
    state: 'draining',
    state_reason: 'update waits for its jobs',
  });

  it('is one table with the prototype columns, problems first, and a line for each problem', async () => {
    renderApp(api({ machines: [fine, draining, sick, offline] }), '/pool/machines');
    const table = await screen.findByRole('table', {
      name: 'Every machine of the pool, problems first',
    });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual([
      'Status',
      'Machine',
      'Slots busy',
      'CPU',
      'Memory',
      'Disk used',
      'Version',
      'Last seen',
    ]);
    const names = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((r) => within(r).getByRole('link').textContent);
    expect(names).toEqual(['Rpi5', 'GameRoomPC', 'Mac mini', 'build-1']);
    expect(within(table).getAllByText('1 of 4').length).toBe(4);
    expect(within(table).getByText('93%')).toBeTruthy();
    expect(within(table).getByText('1.4.2')).toBeTruthy();
    // A value the API leaves out reads "unknown" or "no data", never blank or 0.
    expect(within(table).getAllByText('unknown').length).toBe(3);
    expect(within(table).getAllByText('no data').length).toBeGreaterThan(0);
    // The "needs a look" lines above the table.
    expect(screen.getByText(/Offline since .*: no heartbeat\./)).toBeTruthy();
    expect(screen.getByText(/The Docker disk is 93% full\./)).toBeTruthy();
    expect(screen.getByText(/Draining: update waits for its jobs\./)).toBeTruthy();
    expect(screen.getByText(/^4 machines, 3 need a look\./)).toBeTruthy();
  });

  it('says all machines take jobs when none has a problem, and opens a machine from its row', async () => {
    renderApp(api(), '/pool/machines');
    await screen.findByText(/^1 machine, all taking jobs\./);
    expect(screen.queryByText(/needs a look/)).toBeNull();
    fireEvent.click(await screen.findByRole('link', { name: 'build-1' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
  });

  it('keeps no card, no runner table and no Setup note on the page', async () => {
    renderApp(api(), '/pool/machines');
    await screen.findByRole('table', {
      name: 'Every machine of the pool, problems first',
    });
    expect(screen.queryByRole('table', { name: 'Runners on build-1' })).toBeNull();
    expect(screen.queryByText(/This page shows what runs where/)).toBeNull();
    expect(screen.queryByRole('link', { name: /Open Setup/ })).toBeNull();
  });

  it('says no machine is in the pool yet', async () => {
    renderApp(api({ machines: [] }), '/pool/machines');
    expect(await screen.findByText('No machine is in the pool yet.')).toBeTruthy();
  });
});

describe('the machine page', () => {
  it('shows every metric, the disks, the job stats, the runners and the Jobs over time section', async () => {
    renderApp(api(), '/pool/machines/m1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
    const crumbs = screen.getByRole('navigation', { name: 'You are here' });
    expect(within(crumbs).getByText('Machines')).toBeTruthy();
    await screen.findByText('Key numbers');
    for (const name of [
      'Disks',
      'Memory and swap',
      'Network and clock',
      'Restarts, sleep and power',
      'Versions and Docker',
      'Heat and load',
      'Job stats',
      'Jobs over time',
    ])
      expect(screen.getByRole('region', { name })).toBeTruthy();
    const disks = screen.getByRole('table', { name: 'Disks of this machine' });
    expect(within(disks).getByText('Docker disk')).toBeTruthy();
    expect(within(disks).getByText('6.5')).toBeTruthy();
    expect(within(disks).getByText('free space is not falling')).toBeTruthy();
    const runners = await screen.findByRole('table', { name: 'Runners of this machine' });
    expect(within(runners).getByText('crsp-linux-1')).toBeTruthy();
    expect(screen.getByText('Docker 27.1')).toBeTruthy();
  });

  it('reads unknown on Windows with the reason for each value the machine could not give', async () => {
    renderApp(
      api({ machines: [machine({ os: 'windows' })], health: unknownHealth() }),
      '/pool/machines/m1',
    );
    await screen.findByText('Key numbers');
    expect(screen.getAllByText(/^unknown on Windows/).length).toBeGreaterThan(15);
    expect(screen.getAllByText('unknown on Windows: no sensor').length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByText(/^unknown on Linux/)).toBeNull();
  });

  it('switches the job stats window on the page', async () => {
    const mock = api();
    renderApp(mock, '/pool/machines/m1');
    const section = await screen.findByRole('region', {
      name: 'Job stats',
    });
    await within(section).findByText('Jobs that finished in the last 24 hours.');
    fireEvent.click(within(section).getByRole('button', { name: '7 days' }));
    await within(section).findByText('Jobs that finished in the last 7 days.');
    await waitFor(() =>
      expect(
        mock.calls.some(
          (c) => c.path.endsWith('/job-stats') && c.query.get('window') === '7d',
        ),
      ).toBe(true),
    );
  });
});
