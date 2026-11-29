// CRSP423: the steps of an update as words, from the real data.
import { describe, expect, it } from 'vitest';
import { stepRows, stepSeconds } from './updateSteps';
import type { Schemas } from '../../api/api';

const base = { current_version: '1.4.0', update_available: true, auto_update: false };
const status = (steps: Schemas['UpdateStep'][], server_time?: string) =>
  ({
    ...base,
    state: 'installing',
    running_jobs: [],
    steps,
    ...(server_time ? { server_time } : {}),
  }) as Schemas['UpdateStatus'];

describe('stepRows', () => {
  it('a download shows its bytes and elapsed time', () => {
    const [r] = stepRows(
      status(
        [
          {
            key: 'download',
            state: 'running',
            began_at: '2026-11-21T10:00:00Z',
            bytes_done: 4_000_000,
            bytes_total: 10_000_000,
          },
        ],
        '2026-11-21T10:00:08Z',
      ),
    );
    expect(r?.detail).toBe('4.0 MB of 10.0 MB. Running for 8 s.');
  });

  it('names the other installer, or says another installer', () => {
    const run = (waiting_name?: string) =>
      stepRows(
        status([
          {
            key: 'install',
            state: 'running',
            waiting_on: 'installer',
            ...(waiting_name ? { waiting_name } : {}),
          },
        ]),
      )[0]?.detail;
    expect(run('Visual Studio')).toMatch(/^Waiting for Visual Studio to finish/);
    expect(run()).toMatch(/^Waiting for another installer to finish/);
  });

  it('lists the jobs it waits for', () => {
    const [r] = stepRows(
      status([
        {
          key: 'wait_for_jobs',
          state: 'running',
          waiting_on: 'jobs',
          jobs: [
            { repository: 'octo/app', workflow: 'ci', run_id: 7, job: 'a' },
            { repository: 'octo/lib', run_id: 8, job: 'b' },
          ],
        },
      ]),
    );
    expect(r?.detail).toBe('Waiting for 2 running jobs to end. They are never stopped.');
    expect(r?.jobs).toEqual(['octo/app ci, run 7, job a', 'octo/lib, run 8, job b']);
  });

  it('every step has words: todo, done without times, failed', () => {
    const rows = stepRows(
      status([
        { key: 'verify', state: 'done' },
        { key: 'restart', state: 'todo' },
        {
          key: 'self_test',
          state: 'failed',
          began_at: '2026-11-21T10:00:00Z',
          ended_at: '2026-11-21T10:01:05Z',
        },
      ]),
    );
    expect(rows.map((r) => [r.word, r.detail])).toEqual([
      ['Done', ''],
      ['Not started', ''],
      ['Failed', 'Stopped after 1 min 5 s.'],
    ]);
  });

  it('elapsed uses the end time, never the clock, for a step that ended', () => {
    expect(
      stepSeconds(
        {
          key: 'install',
          state: 'done',
          began_at: '2026-11-21T10:00:00Z',
          ended_at: '2026-11-21T10:00:30Z',
        },
        '2030-01-01T00:00:00Z',
      ),
    ).toBe(30);
  });
});
