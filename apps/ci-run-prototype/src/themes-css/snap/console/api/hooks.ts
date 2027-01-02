// Loading with the states of every list: loading, ready, could not load (R5.31). A reload keeps the data on
// screen (UX-35): it never flips back to loading and never moves focus.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, errorText } from './api';
import { keep, peek } from './cache';
import { usePageBusy } from './pageReady';

export type Loaded<T> =
  | { state: 'loading' }
  | { state: 'ready'; data: T; loadedAt: number }
  | { state: 'failed'; error: ApiError | Error; data?: T; loadedAt?: number };

/** A refresh waits this long for more events of the same burst before it asks (CRSP440). */
export const REFRESH_WAIT_MS = 150;
/** One hook starts at most one request in this time because of refreshes (CRSP440). */
export const REFRESH_GAP_MS = 500;

/** A load that has not answered in this time is aborted and shows the failed state with Try again (CRSP645). */
export const LOAD_DEADLINE_MS = 30_000;
/** A load that ran past the deadline asks again by itself after this long (CRSP907). */
export const TIMEOUT_RETRY_MS = 5_000;
/** What a load that ran past `LOAD_DEADLINE_MS` says (content.md, Load deadline words). */
export const LOAD_TIMEOUT_TEXT = 'The controller did not answer in time.';

/**
 * Runs a load that is not a `useLoad` (a wizard's first read, a refresh a page starts itself) under the same
 * deadline: past `ms` the request is aborted and the promise fails with `LOAD_TIMEOUT_TEXT`, so the page shows its
 * failed state with Try again instead of reading forever (CRSP657). `outer` aborts it early (the page went away).
 */
export function withDeadline<T>(
  load: (signal: AbortSignal) => Promise<T>,
  outer?: AbortSignal,
  ms: number = LOAD_DEADLINE_MS,
): Promise<T> {
  const abort = new AbortController();
  const stop = () => abort.abort();
  outer?.addEventListener('abort', stop);
  return new Promise<T>((resolve, reject) => {
    const deadline = setTimeout(() => {
      abort.abort();
      reject(new Error(LOAD_TIMEOUT_TEXT));
    }, ms);
    load(abort.signal).then(
      (v) => {
        clearTimeout(deadline);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(deadline);
        reject(e instanceof Error ? e : new Error(errorText(e)));
      },
    );
  }).finally(() => outer?.removeEventListener('abort', stop));
}

/**
 * `deps` name the data: when one changes, the old request is aborted, the old answer is dropped and a new request
 * starts at once. `refreshOn` say the same data may have changed (a live event, a poll tick): a burst of them is one
 * request (CRSP290, CRSP440). A refresh while a request is in flight marks the data stale and one more request runs
 * when it ends; a refresh with nothing in flight waits `REFRESH_WAIT_MS` for the rest of the burst. Either way a
 * hook starts at most one refresh request per `REFRESH_GAP_MS` (`options.gapMs` changes it for data that does not need every event). `load` gets an `AbortSignal` that fires when the
 * request is superseded or the screen goes away; pass it on to the fetch.
 */
export function useLoad<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[],
  refreshOn: readonly unknown[] = [],
  options: {
    gapMs?: number;
    /** CRSP960: keeps the answer under this key; a later visit starts from it instead of loading. */
    cache?: string | undefined;
    /** What to show first when nothing is kept yet (another list already read it). */
    seed?: (() => T | undefined) | undefined;
  } = {},
): { result: Loaded<T>; reload: () => void } {
  const start = (): Loaded<T> => {
    const kept = peek<T>(options.cache);
    if (kept) return { state: 'ready', ...kept };
    const seeded = options.seed?.();
    return seeded === undefined
      ? { state: 'loading' }
      : { state: 'ready', data: seeded, loadedAt: Date.now() };
  };
  const [result, setResult] = useState<Loaded<T>>(start);
  const [tick, setTick] = useState(0);
  usePageBusy(result.state === 'loading'); // OPS131: the page is not ready until its first load has ended
  const last = useRef<{ data: T; loadedAt: number } | undefined>(undefined);
  const loadRef = useRef(load);
  loadRef.current = load;
  const inFlight = useRef(false);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const startedAt = useRef(Number.NEGATIVE_INFINITY);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seen = useRef<readonly unknown[]>(refreshOn);
  const schedule = () => {
    if (timer.current !== undefined) return;
    const wait = Math.max(
      REFRESH_WAIT_MS,
      startedAt.current + (options.gapMs ?? REFRESH_GAP_MS) - Date.now(),
    );
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setTick((t) => t + 1);
    }, wait);
  };
  useEffect(() => {
    const same =
      seen.current.length === refreshOn.length &&
      seen.current.every((v, i) => Object.is(v, refreshOn[i]));
    seen.current = refreshOn;
    if (same) return;
    if (inFlight.current) dirty.current = true;
    else schedule();
  }, [...refreshOn]);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  useEffect(() => {
    let live = true;
    const key = optionsRef.current.cache;
    const kept = peek<T>(key);
    if (kept) setResult({ state: 'ready', ...kept });
    const abort = new AbortController();
    inFlight.current = true;
    dirty.current = false;
    startedAt.current = Date.now();
    if (timer.current !== undefined) {
      clearTimeout(timer.current);
      timer.current = undefined;
    }
    const done = () => {
      if (!live) return;
      inFlight.current = false;
      if (dirty.current) {
        dirty.current = false;
        schedule();
      }
    };
    let timedOut = false;
    const deadline = setTimeout(() => {
      timedOut = true;
      abort.abort();
      if (!live) return;
      setResult({
        state: 'failed',
        error: new Error(LOAD_TIMEOUT_TEXT),
        ...(last.current ?? {}),
      });
      // A request that waited for a free connection is sent again in a moment, not left to the person (CRSP907).
      retryTimer.current = setTimeout(() => {
        retryTimer.current = undefined;
        setTick((t) => t + 1);
      }, TIMEOUT_RETRY_MS);
      done();
    }, LOAD_DEADLINE_MS);
    loadRef
      .current(abort.signal)
      .then((data) => {
        clearTimeout(deadline);
        if (!live || timedOut) return;
        last.current = { data, loadedAt: Date.now() };
        keep(key, data);
        setResult({ state: 'ready', ...last.current });
        done();
      })
      .catch((e: unknown) => {
        clearTimeout(deadline);
        if (!live || timedOut) return;
        const error = e instanceof Error ? e : new Error(errorText(e));
        setResult({ state: 'failed', error, ...(last.current ?? {}) });
        done();
      });
    return () => {
      live = false;
      clearTimeout(deadline);
      if (retryTimer.current !== undefined) clearTimeout(retryTimer.current);
      retryTimer.current = undefined;
      inFlight.current = false;
      abort.abort();
    };
  }, [...deps, tick]);
  useEffect(
    () => () => {
      if (timer.current !== undefined) clearTimeout(timer.current);
    },
    [],
  );
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { result, reload };
}

/** A command: busy until the server answers (UX-13), its result in one line (UX-27). */
export function useCommand<A extends unknown[], R>(
  run: (...args: A) => Promise<R>,
): {
  busy: boolean;
  error: string | undefined;
  run: (...args: A) => Promise<R | undefined>;
  clear: () => void;
} {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const exec = useCallback(
    async (...args: A) => {
      setBusy(true);
      setError(undefined);
      try {
        return await run(...args);
      } catch (e) {
        setError(errorText(e));
        return undefined;
      } finally {
        setBusy(false);
      }
    },
    [run],
  );
  return { busy, error, run: exec, clear: () => setError(undefined) };
}

export interface Question {
  items: readonly string[];
  waitsFor: readonly string[];
}

/**
 * A destructive step asks first (UX-9, UX-62, R5.30): the question card names each item that goes. Nothing changes
 * until the user says yes. If the server still answers `needs_confirmation` (a job started meanwhile) the card
 * stays open with the jobs it waits for.
 */
export function useQuestion(run: () => Promise<unknown>, onDone: () => void) {
  const [question, setQuestion] = useState<Question | undefined>(undefined);
  const cmd = useCommand(async () => {
    try {
      await run();
      setQuestion(undefined);
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'needs_confirmation') {
        setQuestion((prev) => ({
          items: prev?.items ?? [],
          waitsFor: e.details.map((d) => d.text ?? d.id ?? '').filter(Boolean),
        }));
        return;
      }
      throw e;
    }
  });
  return {
    question,
    ask: (items: readonly string[], waitsFor: readonly string[] = []) => {
      cmd.clear();
      setQuestion({ items, waitsFor });
    },
    cancel: () => {
      cmd.clear();
      setQuestion(undefined);
    },
    confirm: cmd.run,
    busy: cmd.busy,
    error: cmd.error,
  };
}
