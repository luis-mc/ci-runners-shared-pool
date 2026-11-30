// The shared live clock of the parts. A layout passes its props (`PartEnv`); the first part on a page starts the
// clock if none is running, and every part inside shares it, so a PoolTree and a StepBoard on one page show the same
// moment. Words: none.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import type { LayoutProps } from '../screens.ts';
import type { GraphClock, GraphLive, PoolGraph } from '../screens.ts';

/** What a part needs from the layout: pass the layout's own props, `<PoolTree env={props} />`. */
export type PartEnv = Pick<
  LayoutProps,
  'data' | 'ui' | 'graph' | 'useGraphClock' | 'href'
>;

export interface LiveValue {
  graph: PoolGraph;
  live: GraphLive;
  /** Seconds in the loop that the picture shows. */
  t: number;
  fresh: GraphClock['fresh'];
  paused: boolean;
  held: number;
  reduced: boolean;
  toggle: () => void;
}

const LiveContext = createContext<LiveValue | null>(null);

export function useLive(): LiveValue {
  const v = useContext(LiveContext);
  if (!v) throw new Error('no live clock');
  return v;
}

/** Holds the clock. The page below is passed as children, so a tick re-renders only the consumers. */
export function LiveRoot({
  graph,
  useClock,
  children,
}: {
  graph: PoolGraph;
  useClock: (g: PoolGraph) => GraphClock;
  children: ReactNode;
}) {
  const c = useClock(graph);
  const value = useMemo<LiveValue>(
    () => ({
      graph,
      live: c.live,
      t: c.t,
      fresh: c.fresh,
      paused: c.paused,
      held: c.held,
      reduced: c.reduced,
      toggle: c.toggle,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [graph, c.live, c.t, c.fresh, c.paused, c.held, c.reduced],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

/** Make a part that reads the clock: it joins the running clock, or starts one. */
export function withLive<P extends { env: PartEnv }>(
  Inner: ComponentType<P>,
): ComponentType<P> {
  return function WithLive(props: P) {
    const ctx = useContext(LiveContext);
    if (ctx) return <Inner {...props} />;
    return (
      <LiveRoot graph={props.env.graph} useClock={props.env.useGraphClock}>
        <Inner {...props} />
      </LiveRoot>
    );
  };
}

/** Put several parts on one clock: `<PartsLive env={props}>...</PartsLive>`. Optional; a lone part starts its own. */
export function PartsLive({ env, children }: { env: PartEnv; children: ReactNode }) {
  return (
    <LiveRoot graph={env.graph} useClock={env.useGraphClock}>
      {children}
    </LiveRoot>
  );
}

export function useMedia(query: string): boolean {
  const get = () =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(query).matches;
  const [on, setOn] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const q = window.matchMedia(query);
    const fn = () => setOn(q.matches);
    fn();
    q.addEventListener('change', fn);
    return () => q.removeEventListener('change', fn);
  }, [query]);
  return on;
}

export function remember(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function keep(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* private window: the page works without it */
  }
}
