// LOOK264 (D458): Telemetry is a picture of Runs and Jobs in every layout, so it is tested once, with no layout class on
// the page: the counts as segmented numerals (`Seg`, kept in `mission/parts.tsx`), then the jobs over time.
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

describe('the Telemetry picture', () => {
  it('shows the four counts as panes: running, waiting, failed and the slots busy', () => {
    draw(machine());
    for (const title of ['Running', 'Waiting', 'Failed, 15 min', 'Slots busy, build-1'])
      expect(screen.getByText(title)).toBeTruthy();
    expect(screen.getByText('Jobs over time')).toBeTruthy();
  });
  it('draws the jobs over time as one timeline', () => {
    draw(machine());
    expect(screen.getByLabelText('Jobs of the pool')).toBeTruthy();
  });
  it('leads the busy-slots pane to the machine', () => {
    const { container } = draw(machine());
    expect(container.querySelector('a[href="/pool/machines/build-1"]')).not.toBeNull();
  });
});
