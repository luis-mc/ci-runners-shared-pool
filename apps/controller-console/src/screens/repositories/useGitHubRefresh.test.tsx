// @vitest-environment jsdom
// CRSP497 C: the repository list reads itself again on focus, on visibility, on GitHub's return, and every 5 s
// while GitHub's page is open, until the list changes or 5 minutes pass.
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GITHUB_POLL_LIMIT_MS,
  GITHUB_POLL_MS,
  openedFromGitHub,
  useGitHubRefresh,
} from './useGitHubRefresh';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

/** A read whose answer the test sets: the list signature. */
function reader(first = '1') {
  const state = { sig: first, calls: 0 };
  const read = vi.fn(() => {
    state.calls += 1;
    return Promise.resolve(state.sig);
  });
  return { state, read };
}

const flush = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};

describe('useGitHubRefresh', () => {
  it('reads again when the tab regains focus or becomes visible', async () => {
    const { read } = reader();
    renderHook(() => useGitHubRefresh(read, { current: '1' }));
    expect(read).toHaveBeenCalledTimes(0);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await flush();
    expect(read).toHaveBeenCalledTimes(1);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await flush();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('reads at once when the page opens from GitHub’s return', async () => {
    expect(openedFromGitHub('?setup_action=update&installation_id=9')).toBe(true);
    expect(openedFromGitHub('?tab=pool')).toBe(false);
    window.history.replaceState(null, '', '/setup/repositories?setup_action=update');
    const { read } = reader();
    const { result } = renderHook(() => useGitHubRefresh(read, { current: '1' }));
    await flush();
    expect(read).toHaveBeenCalledTimes(1);
    // The controller may still answer with its last copy: the list is watched until it changes.
    expect(result.current.watching).toBe(true);
    await flush(GITHUB_POLL_MS);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('polls every 5 s while GitHub is open and stops when the list changes', async () => {
    const { state, read } = reader('1');
    const { result } = renderHook(() => useGitHubRefresh(read, { current: '1' }));
    act(() => result.current.watch());
    expect(result.current.watching).toBe(true);
    await flush(GITHUB_POLL_MS);
    await flush(GITHUB_POLL_MS);
    expect(read).toHaveBeenCalledTimes(2);
    state.sig = '1,2';
    await flush(GITHUB_POLL_MS);
    expect(read).toHaveBeenCalledTimes(3);
    expect(result.current.watching).toBe(false);
    await flush(GITHUB_POLL_MS * 3);
    expect(read).toHaveBeenCalledTimes(3);
    expect(result.current.gaveUp).toBe(false);
  });

  it('gives up after 5 minutes and Try again reads once more', async () => {
    const { read } = reader('1');
    const { result } = renderHook(() => useGitHubRefresh(read, { current: '1' }));
    act(() => result.current.watch());
    await flush(GITHUB_POLL_LIMIT_MS + GITHUB_POLL_MS);
    expect(result.current.watching).toBe(false);
    expect(result.current.gaveUp).toBe(true);
    const calls = read.mock.calls.length;
    expect(calls).toBeLessThanOrEqual(GITHUB_POLL_LIMIT_MS / GITHUB_POLL_MS);
    await flush(GITHUB_POLL_MS * 4);
    expect(read).toHaveBeenCalledTimes(calls);
    act(() => result.current.check());
    await flush();
    expect(read).toHaveBeenCalledTimes(calls + 1);
    expect(result.current.gaveUp).toBe(false);
  });

  it('a failed read keeps the watch going', async () => {
    let fail = true;
    const read = vi.fn(() =>
      fail ? Promise.reject(new Error('offline')) : Promise.resolve('2'),
    );
    const { result } = renderHook(() => useGitHubRefresh(read, { current: '1' }));
    act(() => result.current.watch());
    await flush(GITHUB_POLL_MS);
    expect(result.current.watching).toBe(true);
    fail = false;
    await flush(GITHUB_POLL_MS);
    expect(result.current.watching).toBe(false);
  });

  it('does nothing while disabled', async () => {
    const { read } = reader();
    renderHook(() => useGitHubRefresh(read, { enabled: false }));
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await flush();
    expect(read).not.toHaveBeenCalled();
  });
});
