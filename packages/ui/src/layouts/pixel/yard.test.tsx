// LOOK264 (D458): the Yard is a picture of Runs and Jobs in every layout, so it is tested once, with no layout class on
// the page: a row per machine, one bay per slot (a bot in a held bay, the free-bay sprite in an empty one), a failed job
// in its bay marks the machine as a problem, an offline machine says so.
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { VisualJob, VisualMachine, VisualPool, VisualProps } from '../visuals';
import { Visual } from './visual';

afterEach(cleanup);

const NOW = Date.parse('2026-12-05T10:00:00Z');
const min = 60_000;

const machine = (over: Partial<VisualMachine> = {}): VisualMachine => ({
  id: 'build-1',
  name: 'build-1',
  online: true,
  slots: [{ n: 1, jobId: 1 }, { n: 2, jobId: 2 }, { n: 3 }],
  used: 2,
  cpu: 20,
  cpuBudget: 80,
  memory: 30,
  memoryBudget: 80,
  ...over,
});

const job = (id: number, over: Partial<VisualJob> = {}): VisualJob => ({
  id,
  name: `job ${id}`,
  state: 'running',
  repo: 'octo/app',
  runNumber: 100 + id,
  line: 'Step 2 of 5: build',
  progress: 40,
  queuedAt: NOW - 5 * min,
  startedAt: NOW - 4 * min,
  ...over,
});

const JOBS: VisualJob[] = [
  job(1, { machineId: 'build-1', slot: 1 }),
  job(2, {
    state: 'failed',
    machineId: 'build-1',
    slot: 2,
    endedAt: NOW - min,
    progress: 100,
  }),
  job(3, { state: 'waiting', startedAt: undefined, line: 'No free slot' }),
];

const props = (m: VisualMachine): VisualProps => {
  const pool: VisualPool = {
    clock: '10:00:00',
    nowMs: NOW,
    machines: [m],
    jobs: JOBS,
    history: [],
  };
  return {
    pool,
    data: { machines: [], running: [], queued: [], queuedCount: 0, asOf: NOW },
    jobPath: (id) => `/runs/9/jobs/${id}`,
    runPath: (id) => `/runs/${id}`,
    machinePath: (id) => `/pool/machines/${id}`,
  };
};

const draw = (m: VisualMachine) =>
  render(
    <MemoryRouter>
      <Visual {...props(m)} />
    </MemoryRouter>,
  );

describe('the Yard picture', () => {
  it('draws a row per machine with one bay per slot and a link to each held job', () => {
    const { container } = draw(machine());
    expect(container.querySelectorAll('.px-yard__row')).toHaveLength(1);
    expect(container.querySelectorAll('.px-bay')).toHaveLength(3);
    expect(container.querySelector('a[href="/runs/9/jobs/1"]')).not.toBeNull();
    expect(container.querySelector('a[href="/runs/9/jobs/2"]')).not.toBeNull();
    expect(screen.getByText('Open build-1').getAttribute('href')).toBe(
      '/pool/machines/build-1',
    );
    expect(screen.getByRole('group', { name: 'build-1: 2 of 3' })).toBeTruthy();
  });
  it('marks a bay with a failed job as a problem and the others as fine or free', () => {
    const { container } = draw(machine());
    const roles = [...container.querySelectorAll('.px-bay')].map((b) =>
      b.getAttribute('data-role'),
    );
    expect(roles).toEqual(['ok', 'problem', 'off']);
    expect(container.querySelector('.px-yard__row')?.getAttribute('data-role')).toBe(
      'problem',
    );
  });
  it('says Offline for a machine that is offline and draws no job link in its bays', () => {
    const { container } = draw(machine({ online: false }));
    expect(screen.getByText('Offline')).toBeTruthy();
    expect(container.querySelector('.px-bay a')).toBeNull();
  });
});
