// LOOK167: the pool facts of the visual page, from the live console data.
import { describe, expect, it } from 'vitest';
import { job } from '../../testing/jobsData';
import { machine, overview } from '../../testing/mock';
import {
  FINISHED_WINDOW_MS,
  clockText,
  visualJobs,
  visualMachines,
  visualPool,
} from './visualData';

const NOW = Date.parse('2026-11-18T09:10:00Z');
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();

describe('visualJobs', () => {
  it('gives running jobs of a machine its slots in start order', () => {
    const jobs = visualJobs(
      [
        job({ id: 2, state: 'running', result: undefined, started_at: ago(1) }),
        job({ id: 1, state: 'running', result: undefined, started_at: ago(5) }),
      ],
      [],
      [],
      NOW,
    );
    expect(jobs.find((j) => j.id === 1)?.slot).toBe(1);
    expect(jobs.find((j) => j.id === 2)?.slot).toBe(2);
  });
  it('words a step, a wait and a failure', () => {
    const jobs = visualJobs(
      [
        job({
          id: 1,
          state: 'running',
          result: undefined,
          started_at: ago(1),
          step_current: { number: 3, name: 'Build' },
          steps_total: 8,
        }),
      ],
      [job({ id: 2, state: 'queued', result: undefined, wait_text: 'waits for a slot' })],
      [
        job({
          id: 3,
          result: 'failure',
          completed_at: ago(2),
          failed_step: { number: 5, name: 'E2E' },
        }),
      ],
      NOW,
    );
    expect(jobs.map((j) => j.line)).toEqual([
      'Step 3 of 8: Build',
      'waits for a slot',
      'Failed at step 5: E2E',
    ]);
    expect(jobs.map((j) => j.state)).toEqual(['running', 'waiting', 'failed']);
    expect(jobs[2]?.progress).toBe(100);
  });
  it('drops jobs finished before the window', () => {
    const old = new Date(NOW - FINISHED_WINDOW_MS - 1000).toISOString();
    const jobs = visualJobs(
      [],
      [],
      [job({ id: 1, completed_at: old }), job({ id: 2, completed_at: ago(3) })],
      NOW,
    );
    expect(jobs.map((j) => j.id)).toEqual([2]);
  });
});

describe('visualMachines and visualPool', () => {
  it('lists every slot and marks the busy ones', () => {
    const pool = visualPool(
      overview({
        machines: [machine({ slots_used: 1 })],
        running: [
          job({ id: 1, state: 'running', result: undefined, started_at: ago(1) }),
        ],
      }),
      [machine({ slots_used: 1 })],
      [],
      NOW,
      NOW,
    );
    const m = pool.machines[0];
    expect(m?.slots).toHaveLength(4);
    expect(m?.slots[0]?.jobId).toBe(1);
    expect(m?.slots[1]?.jobId).toBeUndefined();
    expect(pool.history).toEqual([]);
  });
  it('keeps an offline machine offline', () => {
    const [m] = visualMachines([machine({ online: false })], []);
    expect(m?.online).toBe(false);
  });
  it('writes the clock as HH:MM:SS', () => {
    expect(clockText(new Date(2026, 10, 18, 8, 5, 9).getTime())).toBe('08:05:09');
  });
});
