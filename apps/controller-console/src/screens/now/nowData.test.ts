import { describe, expect, it } from 'vitest';
import { job } from '../../testing/jobsData';
import { machine, overview } from '../../testing/mock';
import { buildNow, jobState } from './nowData';

const NOW = Date.parse('2026-11-18T09:10:00Z');
const ended = (minAgo: number) => new Date(NOW - minAgo * 60000).toISOString();

describe('buildNow', () => {
  it('is idle with nothing open and no recent failure, and counts free slots', () => {
    const d = buildNow(overview(), [], NOW, NOW, undefined);
    expect(d.idle).toBe(true);
    expect(d.slotsAll).toBe(4);
    expect(d.slotsFree).toBe(3);
    expect(d.lastChange).toBeUndefined();
  });

  it('groups open jobs into runs and counts waiting by machine', () => {
    const running = job({
      id: 1,
      state: 'running',
      result: undefined,
      run_id: 10,
      run_title: 'Add dates (#4)',
      step_current: { number: 2, name: 'Build' },
    });
    const queued = job({
      id: 2,
      state: 'queued',
      result: undefined,
      run_id: 10,
      job_name: 'e2e',
      queue_position: 1,
      machine_id: 'm1',
    });
    const o = overview({
      running: [running],
      queued: [queued],
      queued_count: 1,
      machines: [machine({ slots_used: 1 })],
    });
    const d = buildNow(o, [], NOW, NOW, NOW - 1000);
    expect(d.idle).toBe(false);
    expect(d.open).toHaveLength(1);
    expect(d.open[0]!.title).toBe('Add dates (#4)');
    expect(d.open[0]!.jobs.map((j) => j.state)).toEqual(['running', 'waiting']);
    expect(d.open[0]!.jobs[1]!.queue).toContain('1st of 1 in line');
    expect(d.waitingByMachine).toEqual([['build-1', 1]]);
    expect(d.slotsFree).toBe(3);
    expect(d.lastChange?.by).toBe('runner');
  });

  it('keeps failures of the last 15 minutes only, hides skipped, and is not idle after a failure', () => {
    const fresh = job({ id: 3, result: 'failure', completed_at: ended(5), run_id: 20 });
    const old = job({ id: 4, result: 'failure', completed_at: ended(20), run_id: 21 });
    const skipped = job({ id: 5, result: 'skipped', completed_at: ended(2), run_id: 20 });
    const d = buildNow(overview(), [fresh, old, skipped], NOW, NOW, undefined);
    expect(d.failed.map((j) => j.id)).toEqual([3]);
    expect(d.idle).toBe(false);
    expect(d.done).toHaveLength(1);
    expect(d.done[0]!.jobs).toHaveLength(1);
    expect(d.done[0]!.state).toBe('failed');
    expect(jobState(skipped)).toBeUndefined();
  });

  it('shows six finished runs and keeps the rest for "and n more"', () => {
    const jobs = Array.from({ length: 8 }, (_, i) =>
      job({ id: 100 + i, run_id: 200 + i, completed_at: ended(1 + i) }),
    );
    const d = buildNow(overview(), jobs, NOW, NOW, undefined);
    expect(d.done).toHaveLength(8);
    expect(d.shownDone).toHaveLength(6);
    expect(d.recent).toHaveLength(3);
  });
});
