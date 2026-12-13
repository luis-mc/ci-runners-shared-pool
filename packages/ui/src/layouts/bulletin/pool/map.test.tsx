// CRSP511 wave 4: the Bulletin pool map, part 1 (gates, demand tree, supply tree, legend).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { OverviewScreenData, ScreenJob, ScreenMachine } from '../../registry';
import { BulletinPoolMap } from './BulletinPoolMap';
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

describe('BulletinPoolMap', () => {
  const show = () => render(<BulletinPoolMap data={DATA} />);
  it('draws the map: gates, supply tree and demand tree', () => {
    show();
    expect(screen.getByRole('list', { name: /Gates/ }).textContent).toMatch(/Slot 2/);
    expect(screen.getByRole('tree', { name: /Supply tree/ }).textContent).toMatch(
      /slot 1.*job-1.*slot 2.*free/,
    );
    expect(screen.getByRole('tree', { name: /Demand tree/ }).textContent).toMatch(
      /job-3.*1 no runner with its labels/,
    );
  });
  it('draws a wire from the running job to its slot and switches to Table', () => {
    const { container } = show();
    expect(container.querySelectorAll('.ds-pooltree__wires line').length).toBeGreaterThan(
      0,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.getByRole('table').textContent).toMatch(/job-1.*lin-1.*slot 1/);
    expect(screen.getByRole('button', { name: /Pause/ })).toBeTruthy();
  });
  it('shows Details for a picked node', () => {
    show();
    fireEvent.click(screen.getAllByRole('button', { name: /job-1/ })[0] as HTMLElement);
    expect(screen.getByRole('heading', { name: 'job-1' })).toBeTruthy();
  });
});

describe('BulletinPoolMap map lane (LOOK276, LOOK322, D507)', () => {
  const paths = {
    jobPath: (id: number) => `/runs/9/jobs/${id}`,
    machinePath: (id: string) => `/pool/machines/${id}`,
  };
  const draw = (fixedMap: boolean) =>
    render(
      <MemoryRouter>
        <BulletinPoolMap data={DATA} fixedMap={fixedMap} {...paths} />
      </MemoryRouter>,
    );
  it('hides the Map / Tree / Table switch when the page picked the map, and keeps it otherwise', () => {
    draw(true);
    expect(screen.queryByRole('button', { name: 'Table' })).toBeNull();
    cleanup();
    draw(false);
    expect(screen.getByRole('button', { name: 'Table' })).toBeTruthy();
  });
  it('names each gate in its title and its label, and folds the legend under one summary', () => {
    const { container } = draw(true);
    const gate = screen.getByRole('list', { name: /Gates/ }).querySelector('li');
    expect(gate?.getAttribute('title')).toMatch(/^Labels: /);
    expect(gate?.getAttribute('aria-label')).toMatch(/^1 Labels, /);
    expect(gate?.getAttribute('tabindex')).toBe('0');
    const how = container.querySelector('details.bulletin-map__how');
    expect(how?.querySelector('summary')?.textContent).toBe('How a job finds a runner');
    expect(how?.querySelector('.bulletin-map__legend')).toBeTruthy();
  });
  it('opens a job in place with its facts and a link to its page', () => {
    draw(true);
    fireEvent.click(screen.getAllByRole('button', { name: /job-1/ })[0] as HTMLElement);
    const facts = document.querySelector('.bulletin-map__facts');
    expect(facts?.textContent).toMatch(/Run octo\/api/);
    expect(facts?.textContent).toMatch(/State running/);
    expect(facts?.textContent).toMatch(/Runner lin-1/);
    expect(
      screen.getByRole('button', { name: 'Open job page' }).getAttribute('href'),
    ).toBe('/runs/9/jobs/1');
  });
  it('draws no box of its own: the shared view frame is the only border (LOOK322)', () => {
    const css = readFileSync(join(import.meta.dirname, 'pool.css'), 'utf8');
    const rule = /:root \.bulletin-map \{[^}]*\}/.exec(css)?.[0] ?? '';
    expect(rule).not.toMatch(/border|box-shadow|background|padding/);
    expect(css).not.toMatch(/4px double/);
  });
});
