// LOOK178: the words of the run page, derived from the API's states (Q-R9: no API change).
import { describe, expect, it } from 'vitest';
import { job, runItem } from '../../testing/jobsData';
import {
  annotationSummary,
  countsLine,
  jobKind,
  jobLine,
  runKind,
  statusLine,
  waitBanner,
} from './runWords';

describe('job and run states', () => {
  it('derives the prototype states from state, result and wait reason', () => {
    expect(jobKind({ state: 'queued', wait_reason: 'free_slot' })).toBe('waiting');
    expect(jobKind({ state: 'queued' })).toBe('queued');
    expect(jobKind({ state: 'running' })).toBe('running');
    expect(jobKind({ state: 'done', result: 'success' })).toBe('passed');
    expect(jobKind({ state: 'done', result: 'timed_out' })).toBe('failed');
    expect(jobKind({ state: 'done', result: 'cancelled' })).toBe('cancelled');
    expect(jobKind({ state: 'done', result: 'skipped' })).toBe('skipped');
  });

  it('names the run by its result when it ended and by its jobs while it goes', () => {
    expect(runKind(runItem())).toBe('passed');
    expect(runKind(runItem({ result: 'failure' }))).toBe('failed');
    expect(runKind(runItem({ state: 'running', result: undefined }))).toBe('running');
    expect(runKind(runItem({ state: 'queued', result: undefined }))).toBe('waiting');
  });

  it('counts the kinds that exist, "not queued yet" included', () => {
    const run = runItem({
      jobs: [
        job({ id: 1, result: 'failure' }),
        job({ id: 2, state: 'queued', result: undefined, wait_reason: 'free_slot' }),
        job({ id: 3, state: 'queued', result: undefined }),
        job({ id: 4 }),
      ],
    });
    expect(countsLine(run)).toBe('1 failed, 1 waiting, 1 passed, 1 not queued yet');
  });
});

describe('sentences', () => {
  it('says what a job did in one sentence', () => {
    const run = runItem();
    expect(jobLine(run, job({ run_seconds: 50 }), 0)).toBe('Passed in 50 s');
    expect(
      jobLine(
        run,
        job({
          result: 'failure',
          steps_total: 7,
          failed_step: { number: 3, name: 'Unit tests' },
        }),
        0,
      ),
    ).toBe('Failed at step 3 of 7, Unit tests');
    expect(
      jobLine(
        run,
        job({
          state: 'queued',
          result: undefined,
          wait_reason: 'concurrency',
          wait_detail: { concurrency_group: 'deploy', blocking_run_id: 90 },
        }),
        0,
      ),
    ).toBe('Waits for run #90, group deploy.');
  });

  it('says how many jobs wait and for how many reasons', () => {
    const waits = (reason: 'free_slot' | 'reviewer', id: number) =>
      job({ id, state: 'queued', result: undefined, wait_reason: reason });
    expect(waitBanner(runItem({ jobs: [waits('free_slot', 1)] }))).toBe(
      '1 job waits, for 1 reason. Each job below says why and what to do.',
    );
    expect(
      waitBanner(runItem({ jobs: [waits('free_slot', 1), waits('reviewer', 2)] })),
    ).toBe(
      '2 jobs wait, for 2 different reasons. Each job below says why and what to do.',
    );
    expect(waitBanner(runItem())).toBeUndefined();
  });

  it('says the state of the run under the buttons', () => {
    expect(statusLine(runItem(), false, '')).toBe('Every job passed.');
    expect(statusLine(runItem({ state: 'running' }), true, '')).toBe('Stopping the run.');
    expect(statusLine(runItem(), false, 'Stop asked.')).toBe('Stop asked.');
  });

  it('sums annotations by level and file', () => {
    expect(annotationSummary([])).toBe('None');
    expect(
      annotationSummary([
        { level: 'error', message: 'a', path: 'x.ts' },
        { level: 'notice', message: 'b', path: 'y.ts' },
      ]),
    ).toBe('1 error, 0 warnings, 1 notice in 2 files');
  });
});
