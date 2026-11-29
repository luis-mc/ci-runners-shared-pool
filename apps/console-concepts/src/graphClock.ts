// The looped clock of the pool graph (LOOK77): a hook a map concept calls to get the time in the 60-second loop,
// the graph state at that time, the events that just happened and a pause control. Under prefers-reduced-motion
// time stands still at a fixed moment. Words: none.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { REDUCED_AT, eventsBetween, eventsBy, liveAfter } from './graph.ts';
import type { GraphClock, GraphEvent, PoolGraph } from './graphTypes.ts';

const TICK_MS = 100;

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return reduced;
}

const NONE: readonly GraphEvent[] = [];

/**
 * The looped time of the graph. `t` is the second in the loop the picture shows; `live` is the graph state then.
 * Pausing freezes `t`; the real clock keeps running and `held` counts the events that wait. Resuming jumps to now.
 * With reduced motion `t` is fixed at `REDUCED_AT` and nothing ticks.
 */
export function useGraphClock(graph: PoolGraph): GraphClock {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const start = useRef<number>(0);
  const [now, setNow] = useState(0); // seconds since mount, all loops
  const [shown, setShown] = useState(0); // the same, as the picture shows it
  const [fresh, setFresh] = useState<readonly GraphEvent[]>(NONE);
  const pausedRef = useRef(false);
  const prev = useRef(0);

  useEffect(() => {
    if (reduced) return;
    start.current = performance.now() - prev.current * 1000;
    const id = window.setInterval(() => {
      const n = (performance.now() - start.current) / 1000;
      setNow(n);
      if (!pausedRef.current) {
        const ev = eventsBetween(graph, prev.current, n).slice(-8);
        setFresh((old) =>
          ev.length === 0 && old.length === 0 ? old : ev.length === 0 ? NONE : ev,
        );
        setShown(n);
      }
      prev.current = n;
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [graph, reduced]);

  const pause = useCallback(() => {
    pausedRef.current = true;
    setPaused(true);
  }, []);
  const resume = useCallback(() => {
    pausedRef.current = false;
    setPaused(false);
    setShown(prev.current);
    setNow(prev.current);
  }, []);
  const toggle = useCallback(
    () => (pausedRef.current ? resume() : pause()),
    [pause, resume],
  );

  const abs = reduced ? REDUCED_AT : shown;
  const t = ((abs % graph.loop) + graph.loop) % graph.loop;
  const n = eventsBy(graph, t);
  const live = useMemo(
    () => ({ ...liveAfter(graph, n), t: n > 0 ? graph.events[n - 1]!.t : 0 }),
    [graph, n],
  );
  const held = !paused || reduced ? 0 : eventsBetween(graph, shown, now).length;
  return {
    t,
    live,
    loop: Math.floor(abs / graph.loop),
    paused,
    reduced,
    held,
    fresh: reduced || paused ? NONE : fresh,
    pause,
    resume,
    toggle,
  };
}
