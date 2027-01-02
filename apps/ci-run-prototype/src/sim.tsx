// The simulated clock of the prototype. One tick a second stands for the live stream: in the target design the
// runner pushes job start, step and end to the controller and the console hears it in about a second.
// `?t=75` opens the screen at that second of the recording; `?pause=1` holds the clock (for screenshots);
// `?preset=burst` opens a named moment (see PRESETS) and, with `?pause=1`, holds it.
// The clock runs from t = -25 to END (960 s, about 16 minutes) and then starts over.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { END } from './data';
import { DEMO_T } from './demo';

/** Named moments of the timeline; `jump(t)` or `?preset=<id>` goes there. Documented for the other pages. */
export const PRESETS = [
  {
    id: 'firstrun',
    label: 'First run',
    t: 255,
    note: 'A fresh install (LOOK416): no GitHub App, no machine, every repository off. The checklist leads to a full pool',
  },
  {
    id: 'running',
    label: 'Running',
    t: 40,
    note: 'Three runs, jobs running, one waiting for memory on GameRoomPC',
  },
  {
    id: 'failure',
    label: 'Failure',
    t: 95,
    note: 'web E2E failed at step 14 (E2E gating specs); the runner is the likely cause',
  },
  {
    id: 'idle',
    label: 'Idle',
    t: 255,
    note: 'Nothing runs or waits; eight machines ready',
  },
  {
    id: 'quiet',
    label: 'Quiet',
    t: 330,
    note: 'One run alone: home-automation on the Raspberry Pi',
  },
  {
    id: 'burst',
    label: 'Burst',
    t: 520,
    note: 'Seven runs from six repos at once: 16 jobs run, 3 wait',
  },
  {
    id: 'matrix',
    label: 'Matrix',
    t: 545,
    note: 'moobable release: build fans out to Linux, Windows and macOS',
  },
  {
    id: 'macqueue',
    label: 'Mac queue',
    t: 560,
    note: 'Four macOS jobs for the one Mac mini; two wait in line',
  },
  {
    id: 'cancel',
    label: 'Cancel',
    t: 575,
    note: 'A newer push cancelled the shared-product-framework run',
  },
  {
    id: 'flaky',
    label: 'Flaky fail',
    t: 610,
    note: 'personal-finances-management fails a time zone test',
  },
  {
    id: 'draining',
    label: 'Draining',
    t: 690,
    note: 'Windows build box drains for a restart; a Windows job waits',
  },
  {
    id: 'retry',
    label: 'Retry',
    t: 700,
    note: 'The finance run, attempt 2, re-run after the flaky failure',
  },
  {
    id: 'docker',
    label: 'Docker down',
    t: 270,
    note: 'Docker is not running on GameRoomPC (Doctor shows the fix)',
  },
  {
    id: 'disk',
    label: 'Disk full',
    t: 305,
    note: 'The Linux server disk is 94% full (Doctor shows the fix)',
  },
  {
    id: 'runners',
    label: 'Runner trouble',
    t: 255,
    problem: 'runners',
    note: 'Four runners need a fix in Setup: failed, not managed, offline, wrong labels; a CPU cap failed',
  },
  {
    id: 'imagefail',
    label: 'Image failed',
    t: 255,
    problem: 'image',
    note: 'The macOS image build failed (Setup > Images and caches)',
  },
  {
    id: 'repooff',
    label: 'Repo off',
    t: 255,
    problem: 'repooff',
    note: 'lan-link is off the pool (Setup > lan-link)',
  },
  {
    id: 'offline',
    label: 'Offline',
    t: 755,
    note: 'Windows box restarting and the Raspberry Pi offline; jobs wait for them',
  },
] as const;

export type PresetId = (typeof PRESETS)[number]['id'];

interface Sim {
  t: number;
  paused: boolean;
  restart: () => void;
  /** LOOK272: hold or release the clock (the Review bar's Pause / Play). */
  setPaused: (paused: boolean) => void;
  /** Go to a second of the recording. */
  jump: (t: number) => void;
}

const SimContext = createContext<Sim>({
  t: 0,
  paused: false,
  restart: () => undefined,
  setPaused: () => undefined,
  jump: () => undefined,
});

function initial(): { t: number; paused: boolean } {
  const q = new URLSearchParams(window.location.search);
  const preset = PRESETS.find((p) => p.id === q.get('preset'));
  const problem = (preset as { problem?: string } | undefined)?.problem;
  if (problem && !q.has('problem')) {
    q.set('problem', problem);
    window.history.replaceState(null, '', `${window.location.pathname}?${q.toString()}`);
  }
  const t = preset ? preset.t : (DEMO_T ?? Number(q.get('t') ?? '30'));
  return { t: Number.isFinite(t) ? t : 30, paused: q.get('pause') === '1' };
}

export function SimProvider({ children }: { children: ReactNode }) {
  const [{ t: start, paused: startPaused }] = useState(initial);
  const [t, setT] = useState(start);
  const [paused, setPaused] = useState(startPaused);
  useEffect(() => {
    if (paused) return undefined;
    const id = window.setInterval(() => setT((x) => (x >= END ? -25 : x + 1)), 1000);
    return () => window.clearInterval(id);
  }, [paused]);
  return (
    <SimContext.Provider
      value={{ t, paused, restart: () => setT(-25), setPaused, jump: (to) => setT(to) }}
    >
      {children}
    </SimContext.Provider>
  );
}

export function useSim() {
  return useContext(SimContext);
}
