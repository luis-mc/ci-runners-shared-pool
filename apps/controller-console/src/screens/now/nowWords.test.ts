import { describe, expect, it } from 'vitest';
import { job } from '../../testing/jobsData';
import {
  busyNote,
  idleWords,
  leadWords,
  moreFinishedWords,
  queueWords,
  runMeta,
  stepWords,
  timeWords,
} from './nowWords';

describe('Now words (prototype NowScreen)', () => {
  it('writes the lead for idle, one job and many', () => {
    expect(leadWords({ running: 0, waiting: 0, runs: 0, failed: 2 })).toBe(
      'Nothing is running or waiting.',
    );
    expect(leadWords({ running: 1, waiting: 0, runs: 1, failed: 0 })).toBe(
      '1 job runs, none waits, in 1 run. None failed in the last 15 minutes.',
    );
    expect(leadWords({ running: 3, waiting: 1, runs: 2, failed: 2 })).toBe(
      '3 jobs run, 1 waits, in 2 runs. 2 failed in the last 15 minutes.',
    );
    expect(leadWords({ running: 2, waiting: 4, runs: 2, failed: 0 })).toContain(
      '4 wait,',
    );
  });

  it('says slots, not runners (Q-X5)', () => {
    expect(idleWords(3, 2, ['mac-1'])).toBe(
      'The pool is ready: 3 free slots on 2 machines (mac-1 offline). A new job shows here within about a second.',
    );
    expect(busyNote(1, 4, 1)).toBe('1 of 4 slots busy on 1 machine');
    expect(moreFinishedWords(1)).toBe('and 1 more finished run.');
  });

  it('writes the step line: running, failed, passed', () => {
    const running = job({
      state: 'running',
      step_current: { number: 3, name: 'Build' },
      steps_total: 8,
    });
    expect(stepWords(running)).toBe('Step 3 of 8: Build');
    const failed = job({
      result: 'failure',
      failed_step: { number: 5, name: 'E2E' },
      steps_total: 8,
    });
    expect(stepWords(failed)).toBe('Failed at step 5 of 8: E2E');
    expect(stepWords(job({ result: 'success', steps_total: 8 }))).toBe(
      'All 8 steps passed',
    );
    expect(
      stepWords(job({ result: 'failure', failure_summary: 'The machine went offline' })),
    ).toBe('The machine went offline');
  });

  it('writes the place in the line', () => {
    const j = { queue_position: 2, queue_eta: { p50: 180, lo: 100, hi: 300 } };
    expect(queueWords(j, 3, 'Mac mini', Date.parse('2026-11-18T08:09:00'))).toBe(
      '2nd of 3 in line for Mac mini; expected to start about 08:12, in 3 min',
    );
    expect(queueWords({}, 1, undefined, 0)).toBe('starts as soon as a runner is free');
  });

  it('writes times and the run meta line', () => {
    const now = Date.parse('2026-11-18T09:01:05Z');
    expect(timeWords({ state: 'queued', queued_at: '2026-11-18T09:00:00Z' }, now)).toBe(
      'waiting 1 min 5 s',
    );
    expect(timeWords({ state: 'done', run_seconds: 240 }, now)).toBe('took 4 min');
    expect(runMeta(job({ pull_request: 7, run_attempt: 2 }))).toBe(
      'octo/app · ci.yml · PR #7 · attempt 2',
    );
    expect(runMeta(job({ pull_request: undefined }))).toBe(
      'octo/app · ci.yml · push to OPS34-jobs-section',
    );
  });
});
