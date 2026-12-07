// CRSP724 WP0: the one map from the controller's states to the prototype's job, run and step states.
import { describe, expect, it } from 'vitest';
import { jobStateFromApi, runStateFromApi, stepStateFromApi } from './states';

describe('states from the API', () => {
  it('reads a queued job with no wait reason as not queued yet', () => {
    expect(jobStateFromApi({ state: 'queued' })).toBe('upcoming');
    expect(
      jobStateFromApi({ state: 'queued', wait_reason: 'no_runner_with_labels' }),
    ).toBe('waiting');
  });
  it('reads a done job by its result', () => {
    expect(jobStateFromApi({ state: 'done', result: 'success' })).toBe('passed');
    expect(jobStateFromApi({ state: 'done', result: 'timed_out' })).toBe('timed out');
    expect(jobStateFromApi({ state: 'done', result: 'lost' })).toBe('failed');
    expect(jobStateFromApi({ state: 'done', result: 'skipped' })).toBe('skipped');
  });
  it('reads a step', () => {
    expect(stepStateFromApi({ state: 'queued' })).toBe('pending');
    expect(stepStateFromApi({ state: 'done', result: 'failure' })).toBe('failed');
    expect(stepStateFromApi({ state: 'done', result: 'success' })).toBe('passed');
  });
  it('reads a run from its state, result and jobs', () => {
    expect(runStateFromApi({ state: 'queued' }, [])).toBe('waiting');
    expect(runStateFromApi({ state: 'running' }, ['failed', 'running'])).toBe('failing');
    expect(runStateFromApi({ state: 'done', result: 'success' }, [])).toBe('passed');
    expect(runStateFromApi({ state: 'done', result: 'cancelled' }, [])).toBe('cancelled');
    expect(runStateFromApi({ state: 'done', result: 'failure' }, [])).toBe('failed');
  });
});
