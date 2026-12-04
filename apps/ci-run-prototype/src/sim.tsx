// The simulated clock of the prototype. One tick a second stands for the live stream: in the target design the
// runner pushes job start, step and end to the controller and the console hears it in about a second.
// `?t=75` opens the screen at that second of the recording; `?pause=1` holds the clock (for screenshots).
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const SimContext = createContext<{ t: number; paused: boolean; restart: () => void }>({
  t: 0,
  paused: false,
  restart: () => undefined,
});

function initial(): { t: number; paused: boolean } {
  const q = new URLSearchParams(window.location.search);
  const t = Number(q.get('t') ?? '30');
  return { t: Number.isFinite(t) ? t : 30, paused: q.get('pause') === '1' };
}

export function SimProvider({ children }: { children: ReactNode }) {
  const [{ t: start, paused }] = useState(initial);
  const [t, setT] = useState(start);
  useEffect(() => {
    if (paused) return undefined;
    const id = window.setInterval(() => setT((x) => (x >= 420 ? -25 : x + 1)), 1000);
    return () => window.clearInterval(id);
  }, [paused]);
  return (
    <SimContext.Provider value={{ t, paused, restart: () => setT(-25) }}>
      {children}
    </SimContext.Provider>
  );
}

export function useSim() {
  return useContext(SimContext);
}
