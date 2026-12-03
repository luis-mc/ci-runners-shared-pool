// CRSP511 wave 4: the Bulletin pool map, part 1 (gates, demand tree, supply tree, legend).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { OverviewScreenData, ScreenJob, ScreenMachine } from '../../registry';
import { BulletinPool } from './BulletinPool';
import { poolMap } from './mapModel';

afterEach(cleanup);

const machine = (id: string, os: string, online = true, slots = 2): ScreenMachine => ({
  id,
  name: id,
  os,
  arch: 'x64',
  state: 'active',
  online,
  slots_used: 0,
  settings: { job_slots: slots },
});
const job = (id: number, repo: string, extra: Partial<ScreenJob>): ScreenJob => ({
  id,
  repository: repo,
  job_name: `job-${id}`,
  labels: [],
  state: 'queued',
  ...extra,
});
const DATA: OverviewScreenData = {
  machines: [
    machine('lin-1', 'linux'),
    machine('lin-2', 'linux', false),
    machine('mac-1', 'macos'),
  ],
  running: [
    job(1, 'octo/api', { state: 'running', machine_id: 'lin-1', started_at: 't' }),
  ],
  queued: [
    job(2, 'octo/api', { wait_reason: 'free_slot' }),
    job(3, 'octo/web', { wait_reason: 'no_runner_with_labels' }),
    job(4, 'octo/api', { wait_reason: 'free_slot' }),
  ],
  queuedCount: 3,
  asOf: 0,
};

describe('poolMap runner kind', () => {
  it('names the kind of the runner on a busy slot from the job isolation, and none on a free slot', () => {
    const data: OverviewScreenData = {
      ...DATA,
      running: [
        job(1, 'octo/api', {
          state: 'running',
          machine_id: 'lin-1',
          started_at: 't',
          isolation: 'persistent',
        }),
        job(5, 'octo/api', {
          state: 'running',
          machine_id: 'mac-1',
          started_at: 't',
          isolation: 'container',
        }),
      ],
    };
    const slots = poolMap(data).supply.flatMap((s) => s.machines.flatMap((m) => m.slots));
    expect(slots.map((s) => s.kind)).toEqual([
      'persistent',
      undefined,
      'ephemeral',
      undefined,
    ]);
  });
});

describe('poolMap', () => {
  it('counts the waiting jobs at the gate their wait reason stops them', () => {
    const counts = Object.fromEntries(poolMap(DATA).gates.map((g) => [g.key, g.count]));
    expect(counts).toEqual({
      labels: 1,
      machine: 0,
      room: 0,
      reservation: 0,
      queue_order: 0,
      slot: 2,
      runner: 0,
    });
  });
  it('lists repositories by job count and each machine with its slots and their jobs', () => {
    const m = poolMap(DATA);
    expect(m.demand.map((r) => r.name)).toEqual(['octo/api', 'octo/web']);
    expect(m.demand[0]?.jobs.find((j) => j.id === 2)).toMatchObject({
      gate: 6,
      tone: 'warn',
    });
    expect(m.supply.map((s) => s.os)).toEqual(['linux', 'macos']);
    const lin1 = m.supply[0]?.machines[0];
    expect(lin1).toMatchObject({ used: 1, total: 2 });
    expect(lin1?.slots).toEqual([
      { n: 1, job: 'job-1', jobId: 1, kind: undefined },
      { n: 2, job: undefined, jobId: undefined },
    ]);
    expect(m.supply[0]?.machines[1]?.slots).toEqual([]);
  });
});

describe('BulletinPool map', () => {
  const show = (tab: 'overview' | 'jobs') =>
    render(
      <BulletinPool
        title="Pool"
        lead=""
        data={{ tab, cli: undefined, overview: DATA }}
        slots={{ tabs: null, tiles: <p>the counts</p>, outlet: <p>the tab</p> }}
      >
        <p>console page</p>
      </BulletinPool>,
    );
  it('draws the map on the Overview tab, after the counts and before the tab', () => {
    const { container } = show('overview');
    expect(screen.getByRole('region', { name: /The pool as a map/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /The pool as a map/ })).toBeTruthy();
    expect(container.textContent).toMatch(/the counts.*The pool as a map.*the tab/);
    expect(screen.getByRole('list', { name: /Gates/ }).textContent).toMatch(/Slot 2/);
    expect(screen.getByRole('tree', { name: /Supply tree/ }).textContent).toMatch(
      /slot 1.*job-1.*slot 2.*free/,
    );
    expect(screen.getByRole('tree', { name: /Demand tree/ }).textContent).toMatch(
      /job-3.*1 no runner with its labels/,
    );
  });
  it('draws a wire from the running job to its slot and switches to Table', () => {
    const { container } = show('overview');
    expect(container.querySelectorAll('.ds-pooltree__wires line').length).toBeGreaterThan(
      0,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.getByRole('table').textContent).toMatch(/job-1.*lin-1.*slot 1/);
    expect(screen.getByRole('button', { name: /Pause/ })).toBeTruthy();
  });
  it('shows Details for a picked node', () => {
    show('overview');
    fireEvent.click(screen.getAllByRole('button', { name: /job-1/ })[0] as HTMLElement);
    expect(screen.getByRole('heading', { name: 'job-1' })).toBeTruthy();
  });
  it('leaves the map out on the other tabs', () => {
    show('jobs');
    expect(screen.queryByText(/The pool as a map/)).toBeNull();
  });
});
