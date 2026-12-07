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
    .on('GET', '/api/v1/runners', { items: opts.runners ?? [runner()] })
    .on('GET', '/api/v1/jobs', { items: [], total: 0 })
    .on('GET', '/api/v1/timeline', () => {
      const at = (min: number) => new Date(Date.now() + min * 60_000).toISOString();
      return {
        now: at(0),
        from: at(-120),
        to: at(120),
        more_before: false,
        rows: [
          {
            key: 'm1:1',
            machine_id: 'm1',
            machine_name: 'build-1',
            slot: 1,
            label: 'build-1 slot 1',
          },
        ],
        bars: [
          {
            id: 'a',
            job_id: 1,
            row_id: 'm1:1',
            state: 'running',
            label: 'unit tests',
            repository: 'o/r',
            start: at(-20),
          },
          {
            id: 'b',
            job_id: 2,
            row_id: 'm1:1',
            state: 'forecast',
            label: 'lint',
            repository: 'o/r',
            start: at(30),
            end_lo: at(40),
            end_hi: at(50),
          },
        ],
      };
    })
    .on('GET', '/api/v1/machines/:id/uptime', {
      machine_id: 'm1',
      watched: true,
      since: '2026-01-01T00:00:00Z',
      windows: [
        {
          window: '24h',
          covered_seconds: 1,
          online_seconds: 1,
          taking_seconds: 1,
          uptime_pct: 100,
          taking_pct: 100,
        },
        {
          window: '7d',
          covered_seconds: 1,
          online_seconds: 1,
          taking_seconds: 1,
          uptime_pct: 99.4,
          taking_pct: 99,
        },
        {
          window: '30d',
          covered_seconds: 1,
          online_seconds: 1,
          taking_seconds: 1,
          uptime_pct: 99,
          taking_pct: 99,
        },
      ],
      periods: [],
    });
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
    // CRSP738: a Table with detail.rowOpen has role treegrid (CRSP737), not table
    const table = await screen.findByRole('treegrid', {
      name: 'Every machine of the pool, problems first',
    });
    const heads = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    for (const h of [
      'Status',
      'Machine',
      'Slots busy',
      'CPU',
      'Memory',
      'Disk used',
      'Version',
      'Last seen',
    ])
      expect(heads).toContain(h);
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
    await screen.findByRole('treegrid', {
      name: 'Every machine of the pool, problems first',
    });
    expect(screen.queryByRole('table', { name: 'Runners on build-1' })).toBeNull();
    expect(screen.queryByText(/This page shows what runs where/)).toBeNull();
    expect(screen.queryByRole('link', { name: /Open Setup/ })).toBeNull();
  });

  it('says no machine is in the pool yet', async () => {
    renderApp(api({ machines: [] }), '/pool/machines');
    expect(await screen.findByText(/No machines yet/)).toBeTruthy();
  });
});

describe('the machine page (LOOK177)', () => {
  it('draws the prototype panes in order, one page for every layout', async () => {
    renderApp(api(), '/pool/machines/m1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
    // Q-M1: the crumbs read Machines > name.
    const crumbs = screen.getByRole('navigation', { name: 'You are here' });
    expect(within(crumbs).getByText('Machines')).toBeTruthy();
    for (const name of [
      'Needs a look',
      'Running here',
      'Runners',
      'Disks',
      'Job stats',
      'Jobs over time',
      'Machine facts',
    ])
      expect((await screen.findAllByRole('region', { name })).length).toBeGreaterThan(0);
    // The old sections are gone.
    expect(screen.queryByText('Key numbers')).toBeNull();
    expect(screen.queryByText('Memory and swap')).toBeNull();
    // CRSP735: one merged page: the actions and the settings are on it (the settings under More).
    expect(await screen.findByRole('region', { name: 'More' })).toBeTruthy();
    expect(screen.getAllByRole('meter').length).toBeGreaterThanOrEqual(3);
  });

  it('merges the volumes of one drive into one disks row', async () => {
    renderApp(api(), '/pool/machines/m1');
    const disks = await screen.findByRole('table', { name: 'Disks of this machine' });
    expect(within(disks).getByText('Docker in use')).toBeTruthy();
  });

  it('reads * for what a Windows machine does not report, with one footnote', async () => {
    renderApp(
      api({ machines: [machine({ os: 'windows' })], health: unknownHealth() }),
      '/pool/machines/m1',
    );
    const facts = await screen.findByRole('region', { name: 'Machine facts' });
    fireEvent.click(within(facts).getByText(/facts: /));
    await waitFor(() =>
      expect(within(facts).getAllByText('*').length).toBeGreaterThan(10),
    );
    expect(within(facts).getAllByText(/^\* Unknown on Windows/)).toHaveLength(1);
  });

  it('switches the job stats window on the page', async () => {
    const mock = api();
    renderApp(mock, '/pool/machines/m1');
    const section = await screen.findByRole('region', { name: 'Job stats' });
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

  it('shows the busy-slots strip and Show slots draws each slot', async () => {
    renderApp(api(), '/pool/machines/m1');
    const pane = await screen.findByRole('region', { name: 'Jobs over time' });
    const show = within(pane).getByRole('button', { name: 'Show slots' });
    fireEvent.click(show);
    expect(await within(pane).findByRole('button', { name: 'Hide slots' })).toBeTruthy();
    expect(within(pane).getByText(/^Running now:/)).toBeTruthy();
    expect(within(pane).getByText(/^Next:/)).toBeTruthy();
  });
});
