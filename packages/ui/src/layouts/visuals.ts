// LOOK154 (port round 1, P4): the visual page of each layout, by slug: `{ name, path, lead, Visual }`. The page is Pool >
// <name> at `/pool/<path>`. A visual takes pool facts only (`VisualProps`: machines, slots, running and waiting jobs,
// the last minute, the clock and the console-shaped `data` a layout's own parts read); it fetches nothing and holds no
// demo data. `Visual` is lazy per layout, so a layout loads only its own visual. Subpath export `@crsp/ui/visuals`.
import { lazy, type ComponentType } from 'react';
import type { LayoutSlug, OverviewScreenData } from './registry';

/**
 * LOOK260 (D458): the 11 pictures every layout offers as a view of Pool > Runs and Jobs, after List and Timeline, in
 * the fixed order of the tab row (web-console 4.6). `VISUALS` below is still keyed by layout slug; group LOOK264 re-keys
 * it by `PictureId` (entries unchanged).
 */
export const PICTURE_IDS = [
  'steps',
  'board',
  'radar',
  'tree',
  'table',
  'map',
  'gates',
  'telemetry',
  'yard',
  'session',
  'worksheet',
] as const;
export type PictureId = (typeof PICTURE_IDS)[number];

export type VisualJobState = 'waiting' | 'running' | 'passed' | 'failed';

/** One job of the pool facts: running, waiting, or finished in the last 15 minutes. Times are epoch milliseconds. */
export interface VisualJob {
  id: number;
  name: string;
  state: VisualJobState;
  repo: string;
  runNumber: number;
  /** The machine and slot that hold it (running or finished); undefined while it waits. */
  machineId?: string | undefined;
  slot?: number | undefined;
  /** One line: the step it is on, the step that failed, or why it waits. */
  line: string;
  /** Why it waits, in words, while it waits. */
  waitWhy?: string | undefined;
  /** 0 to 100 while it runs, 100 when finished. */
  progress: number;
  queuedAt: number;
  startedAt?: number | undefined;
  endedAt?: number | undefined;
}

export interface VisualSlot {
  n: number;
  /** The job that holds the slot, or undefined when free. */
  jobId?: number | undefined;
}

export interface VisualMachine {
  id: string;
  name: string;
  /** False when offline. A draining machine is online. */
  online: boolean;
  slots: readonly VisualSlot[];
  used: number;
  cpu: number;
  cpuBudget: number;
  memory: number;
  memoryBudget: number;
}

/** The pool at one moment. */
export interface VisualPool {
  /** The clock time of the last change, as the Freshness line shows it. */
  clock: string;
  nowMs: number;
  machines: readonly VisualMachine[];
  jobs: readonly VisualJob[];
  /** The pool at each second of the last minute, oldest first; empty when the page has no history yet. */
  history: readonly VisualPool[];
}

export interface VisualProps {
  pool: VisualPool;
  /** The same pool as the console hands a layout's own Overview and Pool templates. */
  data: OverviewScreenData;
  /** Where each node leads: the Job, Run and Machine screens. */
  jobPath: (id: number) => string;
  runPath: (id: number) => string;
  machinePath: (id: string) => string;
  /** CRSP770 (prototype LOOK227): which of the visual's `views` the page picked (its value). */
  view?: string | undefined;
}

export interface LayoutVisual {
  /** The tab name under Pool, and the page title: "Radar", "Pool map", "Gates". */
  name: string;
  /** The last part of the address: `/pool/<path>`. */
  path: string;
  /** One line under the title: what the picture shows. */
  lead: string;
  /** Set when the layout has no visual of its own and this is the plainest fitting form: why. */
  plain?: string | undefined;
  /** CRSP770 (prototype LOOK227, D374): more than one picture; each is its own tab of the page's view row (value,
   * label). The first is the default. Left out: one tab, named `name`, value `visual`. */
  views?: readonly { value: string; label: string }[] | undefined;
  Visual: ComponentType<VisualProps>;
}

type Loader = () => Promise<{ Visual: ComponentType<VisualProps> }>;
const lz = (load: Loader) => lazy(() => load().then((m) => ({ default: m.Visual })));

const PLAIN_LEAD =
  'Each machine’s slots, then every job by the step it is in. Open a job for its screen.';
/** The plainest fitting form (one shared visual) for a layout with no picture of its own: why. */
const plain = (why: string, Visual: LayoutVisual['Visual']): LayoutVisual => ({
  name: 'Steps',
  path: 'steps',
  lead: PLAIN_LEAD,
  plain: why,
  Visual,
});

export const VISUALS: Readonly<Record<LayoutSlug, LayoutVisual>> = {
  bulletin: {
    name: 'Pool map',
    path: 'map',
    lead: 'The seven gates a job passes, the jobs on one side and the machine slots on the other, a wire from each running job to its slot.',
    Visual: lz(() => import('./bulletin/visual')),
  },
  current: plain(
    'Current (Terminal) has no picture of its own: its Overview is the step board, so this page shows the same plain form, each machine’s slots and the jobs by step.',
    lz(() => import('./current/visual')),
  ),
  gates: {
    name: 'Gates',
    path: 'gates',
    lead: 'Each job in the column of the gate it is at, the machine rack beside it. Press a job to light its route to its slot.',
    Visual: lz(() => import('./gates/visual')),
  },
  mission: {
    name: 'Telemetry',
    path: 'telemetry',
    lead: 'The counts as big numerals, then every slot’s jobs over time in one view. Open a bar for its job.',
    Visual: lz(() => import('./mission/visual')),
  },
  neon: plain(
    'Neon has no template of its own, only a frame and a skin: the shared slot rows and step board are what its tubes light.',
    lz(() => import('./neon/visual')),
  ),
  phosphor: plain(
    'Phosphor has no template of its own, only a frame and a skin: the shared slot rows and step board are what its glow paints.',
    lz(() => import('./phosphor/visual')),
  ),
  pixel: {
    name: 'Yard',
    path: 'yard',
    lead: 'Each machine as a yard row: sprite, block meters and one bay per slot with a bot in the busy ones. Below, every job in the step it is in.',
    Visual: lz(() => import('./pixel/visual')),
  },
  prompt: {
    name: 'Session',
    path: 'session',
    lead: 'The pool as shell output: the counts, then one command block per machine with its jobs as lines. Open a line for its job.',
    Visual: lz(() => import('./prompt/visual')),
  },
  radar: {
    name: 'Radar',
    path: 'radar',
    views: [
      { value: 'visual', label: 'Radar' },
      { value: 'tree', label: 'Tree' },
      { value: 'table', label: 'Table' },
    ],
    lead: 'The pool as a radar: machines and their slots on the inner ring, repositories on the rim, a waiting job on the ring of the gate that stops it. Pick a node, then Open.',
    Visual: lz(() => import('./radar/visual')),
  },
  sheet: {
    name: 'Worksheet',
    path: 'worksheet',
    lead: 'The pool as worksheet rows: a band per machine, a row per slot with its job, then the jobs that wait.',
    Visual: lz(() => import('./sheet/visual')),
  },
};
