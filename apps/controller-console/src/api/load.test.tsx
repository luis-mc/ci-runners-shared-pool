import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LOAD_DEADLINE_MS,
  LOAD_TIMEOUT_TEXT,
  REFRESH_GAP_MS,
  REFRESH_WAIT_MS,
  TIMEOUT_RETRY_MS,
  useLoad,
  withDeadline,
} from './hooks';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Run a step, then let the promises it settled run their handlers. */
async function settle(step: () => void) {
  await act(async () => {
    step();
    await Promise.resolve();
  });
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe('useLoad refreshes (CRSP290, audit F6)', () => {
  it('runs one request after the one in flight, however many refreshes came meanwhile', async () => {
    const calls: ReturnType<typeof deferred<number>>[] = [];
    const load = () => {
      const d = deferred<number>();
      calls.push(d);
      return d.promise;
    };
    const { result, rerender } = renderHook(
      ({ v }: { v: number }) => useLoad(load, ['key'], [v]),
      { initialProps: { v: 0 } },
    );
    expect(calls).toHaveLength(1);
    // Five events arrive while the first request is out: nothing new starts yet.
    for (let v = 1; v <= 5; v++) rerender({ v });
    expect(calls).toHaveLength(1);
    await settle(() => calls[0]?.resolve(1));
    expect(result.current.result).toMatchObject({ state: 'ready', data: 1 });
    expect(calls).toHaveLength(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REFRESH_GAP_MS);
    });
    expect(calls).toHaveLength(2);
    await settle(() => calls[1]?.resolve(2));
    expect(result.current.result).toMatchObject({ state: 'ready', data: 2 });
    expect(calls).toHaveLength(2);
  });

  it('starts a request after a short wait when nothing is in flight', async () => {
    const calls: ReturnType<typeof deferred<number>>[] = [];
    const load = () => {
      const d = deferred<number>();
      calls.push(d);
      return d.promise;
    };
    const { rerender } = renderHook(({ v }: { v: number }) => useLoad(load, ['k'], [v]), {
      initialProps: { v: 0 },
    });
    await settle(() => calls[0]?.resolve(1));
    rerender({ v: 1 });
    expect(calls).toHaveLength(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(REFRESH_GAP_MS);
    });
    expect(calls).toHaveLength(2);
  });

  it('drops the old request and starts again when the key changes', async () => {
    const calls: ReturnType<typeof deferred<string>>[] = [];
    const load = () => {
      const d = deferred<string>();
      calls.push(d);
      return d.promise;
    };
    const { result, rerender } = renderHook(
      ({ k }: { k: string }) => useLoad(load, [k], []),
      { initialProps: { k: 'a' } },
    );
    rerender({ k: 'b' });
    expect(calls).toHaveLength(2);
    await settle(() => calls[0]?.resolve('old'));
    expect(result.current.result.state).toBe('loading');
    await settle(() => calls[1]?.resolve('new'));
    expect(result.current.result).toMatchObject({ state: 'ready', data: 'new' });
  });
});

describe('useLoad bursts and aborts (CRSP440)', () => {
  function recorder() {
    const calls: { signal: AbortSignal; at: number; resolve: (v: number) => void }[] = [];
    const load = (signal: AbortSignal) =>
      new Promise<number>((resolve) => {
        calls.push({ signal, at: Date.now(), resolve });
      });
    return { calls, load };
  }
  const tick = (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });

  it('100 version bumps in 1 s give at most 3 requests', async () => {
    const { calls, load } = recorder();
    const { rerender } = renderHook(({ v }: { v: number }) => useLoad(load, ['k'], [v]), {
      initialProps: { v: 0 },
    });
    for (let v = 1; v <= 100; v++) {
      rerender({ v });
      await tick(10);
      // Every request ends at once, so the hook is idle when the next event comes.
      calls.forEach((c) => c.resolve(v));
    }
    await tick(REFRESH_GAP_MS);
    expect(calls.length).toBeLessThanOrEqual(3);
    expect(calls.length).toBeGreaterThanOrEqual(2);
    // Two requests are never closer than the gap.
    for (let i = 1; i < calls.length; i++) {
      expect((calls[i]?.at ?? 0) - (calls[i - 1]?.at ?? 0)).toBeGreaterThanOrEqual(
        REFRESH_GAP_MS,
      );
    }
  });

  it('merges a burst into one request after the wait, and the event is seen within the budget', async () => {
    const { calls, load } = recorder();
    const { result, rerender } = renderHook(
      ({ v }: { v: number }) => useLoad(load, ['k'], [v]),
      { initialProps: { v: 0 } },
    );
    await tick(1000);
    calls[0]?.resolve(1);
    await tick(1000);
    for (let v = 1; v <= 20; v++) rerender({ v });
    expect(calls).toHaveLength(1);
    await tick(REFRESH_WAIT_MS - 1);
    expect(calls).toHaveLength(1);
    await tick(1);
    expect(calls).toHaveLength(2);
    calls[1]?.resolve(2);
    await tick(0);
    expect(result.current.result).toMatchObject({ state: 'ready', data: 2 });
  });

  it('unmount aborts the request and cancels a waiting refresh', async () => {
    const { calls, load } = recorder();
    const { rerender, unmount } = renderHook(
      ({ v }: { v: number }) => useLoad(load, ['k'], [v]),
      { initialProps: { v: 0 } },
    );
    calls[0]?.resolve(1);
    await tick(1000);
    rerender({ v: 1 });
    unmount();
    await tick(2000);
    expect(calls).toHaveLength(1);
    const run = recorder();
    const second = renderHook(() => useLoad(run.load, ['k'], []));
    second.unmount();
    expect(run.calls[0]?.signal.aborted).toBe(true);
  });

  it('a key change aborts the old request and starts a new one; the last result wins', async () => {
    const { calls, load } = recorder();
    const { result, rerender } = renderHook(
      ({ k }: { k: string }) => useLoad(load, [k], []),
      { initialProps: { k: 'a' } },
    );
    rerender({ k: 'b' });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.signal.aborted).toBe(true);
    expect(calls[1]?.signal.aborted).toBe(false);
    await settle(() => calls[1]?.resolve(2));
    await settle(() => calls[0]?.resolve(1));
    expect(result.current.result).toMatchObject({ state: 'ready', data: 2 });
  });

  it('gapMs spaces refreshes of slow data', async () => {
    const { calls, load } = recorder();
    const { rerender } = renderHook(
      ({ v }: { v: number }) => useLoad(load, ['k'], [v], { gapMs: 5000 }),
      { initialProps: { v: 0 } },
    );
    calls[0]?.resolve(1);
    await tick(10);
    rerender({ v: 1 });
    await tick(4000);
    expect(calls).toHaveLength(1);
    await tick(1000);
    expect(calls).toHaveLength(2);
  });
});

describe('useLoad deadline (CRSP645)', () => {
  it('shows the failed state, and Try again loads again, when the request never answers', async () => {
    const signals: AbortSignal[] = [];
    let n = 0;
    const load = (signal: AbortSignal) => {
      signals.push(signal);
      n += 1;
      // The first request hangs; the second answers.
      return n === 1 ? new Promise<number>(() => undefined) : Promise.resolve(7);
    };
    const { result } = renderHook(() => useLoad(load, ['key']));
    expect(result.current.result.state).toBe('loading');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(LOAD_DEADLINE_MS);
    });
    expect(result.current.result).toMatchObject({ state: 'failed' });
    const r = result.current.result;
    expect(r.state === 'failed' && r.error.message).toBe(LOAD_TIMEOUT_TEXT);
    expect(signals[0]?.aborted).toBe(true);
    await settle(() => result.current.reload());
    expect(result.current.result).toMatchObject({ state: 'ready', data: 7 });
  });

  it('asks again by itself after a timeout, without a press on Try again (CRSP907)', async () => {
    let n = 0;
    const load = () => {
      n += 1;
      // The first request waits for a free connection for good; the second is answered.
      return n === 1 ? new Promise<number>(() => undefined) : Promise.resolve(9);
    };
    const { result } = renderHook(() => useLoad(load, ['key']));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(LOAD_DEADLINE_MS);
    });
    expect(result.current.result.state).toBe('failed');
    expect(n).toBe(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(TIMEOUT_RETRY_MS);
    });
    expect(n).toBe(2);
    expect(result.current.result).toMatchObject({ state: 'ready', data: 9 });
  });

  it('keeps the last data on screen when a refresh runs past the deadline', async () => {
    let n = 0;
    const load = () => {
      n += 1;
      return n === 1 ? Promise.resolve(1) : new Promise<number>(() => undefined);
    };
    const { result } = renderHook(() => useLoad(load, ['key']));
    await settle(() => undefined);
    expect(result.current.result).toMatchObject({ state: 'ready', data: 1 });
    await settle(() => result.current.reload());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(LOAD_DEADLINE_MS);
    });
    expect(result.current.result).toMatchObject({ state: 'failed', data: 1 });
  });
});

describe('withDeadline (CRSP657)', () => {
  it('fails with the deadline words and aborts the request when it never answers', async () => {
    let seen: AbortSignal | undefined;
    const p = withDeadline((signal) => {
      seen = signal;
      return new Promise<number>(() => undefined);
    });
    const failed = p.catch((e: Error) => e.message);
    await vi.advanceTimersByTimeAsync(LOAD_DEADLINE_MS);
    expect(await failed).toBe(LOAD_TIMEOUT_TEXT);
    expect(seen?.aborted).toBe(true);
  });

  it('answers what the load answers before the deadline, and the page going away aborts it', async () => {
    expect(await withDeadline(() => Promise.resolve(3))).toBe(3);
    const gone = new AbortController();
    let seen: AbortSignal | undefined;
    void withDeadline((signal) => {
      seen = signal;
      return new Promise<number>(() => undefined);
    }, gone.signal).catch(() => undefined);
    gone.abort();
    expect(seen?.aborted).toBe(true);
  });
});
