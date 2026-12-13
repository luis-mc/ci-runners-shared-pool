// LOOK316/LOOK347: the one filter state of the Pool views, the Board's Failed toggle word list, and the Runs | Jobs address.
import { act, cleanup, render, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { boardStateDef } from './listParts';
import { POOL_HISTORY } from './paths';
import { doneStateOf, liveStateOf, usePoolFilters } from './poolFilters';
import { useShow } from './showSwitch';

afterEach(cleanup);

const at =
  (address: string) =>
  ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>
  );

describe('Pool filters (LOOK316)', () => {
  it('reads the filters from the address; an old ?result= counts as state', () => {
    const { result } = renderHook(() => usePoolFilters(), {
      wrapper: at(`${POOL_HISTORY}?repo=octo/app&result=failed`),
    });
    expect(result.current[0]).toMatchObject({
      repo: 'octo/app',
      state: 'failed',
      machine: '',
    });
  });

  it('a change keeps the other filters and clearing one removes it', () => {
    const { result } = renderHook(() => usePoolFilters(), {
      wrapper: at('/pool/timeline?runner=r1&repo=octo/app'),
    });
    act(() => result.current[1]('machine', 'm2'));
    expect(result.current[0]).toMatchObject({
      machine: 'm2',
      repo: 'octo/app',
      runner: 'r1',
    });
    act(() => result.current[1]('repo', ''));
    expect(result.current[0]).toMatchObject({ machine: 'm2', repo: '' });
  });
  it('a view ignores a State it has no button for', () => {
    expect(liveStateOf('passed')).toBe('');
    expect(liveStateOf('waiting')).toBe('waiting');
    expect(doneStateOf('running', false)).toBe('');
    expect(doneStateOf('timed out', false)).toBe('');
    expect(doneStateOf('timed out', true)).toBe('timed out');
  });
});

describe('Board toggle (LOOK314, D549)', () => {
  it('is one Failed toggle with the count of red cards; any other state is off', () => {
    const on = boardStateDef('failed', 3);
    expect(on).toMatchObject({ kind: 'toggle', value: 'failed' });
    expect(on.options).toEqual([{ value: 'failed', label: 'Failed', count: 3 }]);
    expect(boardStateDef('waiting', 3).value).toBe('');
  });
});

describe('Runs | Jobs address', () => {
  it('Jobs only when the address says so', () => {
    const jobs = renderHook(() => useShow(), { wrapper: at('/pool/board?show=jobs') });
    expect(jobs.result.current).toBe('jobs');
    const runs = renderHook(() => useShow(), { wrapper: at('/pool/board?show=other') });
    expect(runs.result.current).toBe('runs');
    render(<span />);
  });
});
