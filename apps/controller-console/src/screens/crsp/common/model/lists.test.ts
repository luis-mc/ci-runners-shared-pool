import { describe, expect, it } from 'vitest';
import { apiResult, listFilterOf, passRate, plural } from './lists';

describe('list helpers', () => {
  it('passRate is the rounded share of passed runs', () => {
    expect(passRate([])).toBe(0);
    expect(passRate(['passed', 'failed', 'passed'])).toBe(67);
  });
  it('plural picks the word', () => {
    expect(plural(1, 'run', 'runs')).toBe('1 run');
    expect(plural(2, 'run', 'runs')).toBe('2 runs');
  });
  it('apiResult maps result words', () => {
    expect(apiResult('passed')).toBe('success');
    expect(apiResult('failed')).toBe('failure');
    expect(apiResult('timed out')).toBe('timed_out');
    expect(apiResult('cancelled')).toBe('cancelled');
  });
  it('listFilterOf keeps only set address values', () => {
    expect(listFilterOf({ repo: 'a/b', result: 'failed', machine: '' })).toEqual({
      repo: 'a/b',
      result: 'failure',
    });
    expect(listFilterOf({ q: 'x' }, { state: 'done' } as never)).toEqual({
      q: 'x',
      state: 'done',
    });
  });
});
