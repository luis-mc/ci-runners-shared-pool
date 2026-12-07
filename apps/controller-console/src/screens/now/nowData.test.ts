import { describe, expect, it } from 'vitest';
import { createApiClient } from '@crsp/contract';
import { job } from '../../testing/jobsData';
import { apiError, machine, overview, signedIn, type MockApi } from '../../testing/mock';
import { buildNow, jobState, readFinishedJobs } from './nowData';

const NOW = Date.parse('2026-11-18T09:10:00Z');
const ended = (minAgo: number) => new Date(NOW - minAgo * 60000).toISOString();

describe('buildNow', () => {
  it('says why a waiting job cannot be placed when no runner has its label (CRSP704)', () => {
    const queued = job({
      id: 9,
      state: 'queued',
      result: undefined,
      run_id: 30,
      wait_reason: 'no_runner_with_labels',
      wait_text: 'pool-main',
    });
    const d = buildNow(
      overview({ queued: [queued], queued_count: 1 }),
      [],
      NOW,
      NOW,
      undefined,
    );
    expect(d.open[0]!.jobs[0]!.line).toContain('No runner has the label pool-main');
  });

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

describe('readFinishedJobs (CRSP704)', () => {
  const asClient = (api: MockApi) =>
    createApiClient('http://controller.test', api.fetch as typeof fetch);

  it('asks for at most 100 a page (the API refuses more) and follows the cursor', async () => {
    const all = Array.from({ length: 130 }, (_, i) =>
      job({ id: i + 1, result: 'failure' }),
    );
    const api = signedIn().on('GET', '/api/v1/jobs', (c) => {
      const limit = Number(c.query.get('limit'));
      if (!(limit >= 1 && limit <= 100))
        return apiError(400, 'bad_request', 'limit must be 1 to 100');
      const start = Number(c.query.get('cursor') ?? 0);
      const items = all.slice(start, start + limit);
      return {
        items,
        total: all.length,
        ...(start + limit < all.length ? { next_cursor: String(start + limit) } : {}),
        stale: {},
      };
    });
    const got = await readFinishedJobs(asClient(api), new Date(NOW).toISOString());
    expect(got).toHaveLength(130);
    const calls = api.calls.filter((c) => c.path === '/api/v1/jobs');
    expect(calls.map((c) => c.query.get('limit'))).toEqual(['100', '100']);
    expect(calls[1]!.query.get('cursor')).toBe('100');
  });
});
