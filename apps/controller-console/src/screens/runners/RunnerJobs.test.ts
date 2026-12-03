import { describe, expect, it } from 'vitest';
import { stepOf } from './RunnerJobs';

describe('stepOf', () => {
  it('puts a job in the step of its state and wait reason', () => {
    expect(stepOf({ state: 'done' })).toBe('finished');
    expect(stepOf({ state: 'running' })).toBe('running');
    expect(stepOf({ state: 'queued', wait_reason: 'free_slot' })).toBe('room');
    expect(stepOf({ state: 'queued', wait_reason: 'no_runner_with_labels' })).toBe(
      'finding',
    );
    expect(stepOf({ state: 'queued', wait_reason: 'paused' })).toBe('queued');
  });
});
