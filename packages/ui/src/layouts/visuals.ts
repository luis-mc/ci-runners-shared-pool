// LOOK154 (port round 1, P4): the visual page of each layout, by slug: `{ name, path, lead, Visual }`. The page is Pool >
// <name> at `/pool/<path>`. A visual takes pool facts only (`VisualProps`: machines, slots, running and waiting jobs,
// the last minute, the clock and the console-shaped `data` a layout's own parts read); it fetches nothing and holds no
// demo data. `Visual` is lazy per layout, so a layout loads only its own visual. Subpath export `@crsp/ui/visuals`.
import { lazy, type ComponentType } from 'react';
import type { OverviewScreenData } from './registry';

/**
 * LOOK260 (D458): the 11 pictures every layout offers as a view of Pool > Runs and Jobs, after List and Timeline, in
 * the fixed order of the tab row (web-console 4.6). `VISUALS` below is keyed by picture id (LOOK264): a picture is
 * drawn the same in every layout; each layout's CSS only restyles it.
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
  /** LOOK276: the title of its run, when the controller sends it (a card names its run). */
  runTitle?: string | undefined;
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
  /** LOOK315: the kinds of motion the page switched on (the Radar's three switches); a visual with no motion ignores it. */
  motion?:
    | {
        readonly trails: boolean;
        readonly progress: boolean;
        readonly sweep: boolean;
        readonly pulse?: boolean | undefined;
      }
    | undefined;
  /** CRSP770 (prototype LOOK227): which of the visual's `views` the page picked (its value). */
  view?: string | undefined;
}

export interface LayoutVisual {
  /** The tab name of the picture on Runs and Jobs, and its title: "Radar", "Pool map", "Gates". */
  name: string;
  /** The last part of the address: `/pool/<path>`. */
  path: string;
  /** One line: what the picture shows. */
  lead: string;
  /** The `view` the visual is handed when it draws more than one picture (Radar: `visual`, `tree`, `table`). */
  inner?: string | undefined;
  Visual: ComponentType<VisualProps>;
}

type Loader = () => Promise<{ Visual: ComponentType<VisualProps> }>;
const lz = (load: Loader) => lazy(() => load().then((m) => ({ default: m.Visual })));
type BoardLoader = () => Promise<{ BoardVisual: ComponentType<VisualProps> }>;
const lzBoard = (load: BoardLoader) =>
  lazy(() => load().then((m) => ({ default: m.BoardVisual })));

const radar = lz(() => import('./radar/visual'));
const RADAR_LEAD =
  'The pool as a radar: machines and their slots on the inner ring, repositories on the rim, a waiting job on the ring of the gate that stops it. Pick a node, then Open.';

/** The pictures, by id (LOOK264, D458). Each `Visual` is lazy, so a page loads only the picture it draws. */
export const VISUALS: Readonly<Record<PictureId, LayoutVisual>> = {
  steps: {
    name: 'Steps',
    path: 'steps',
    lead: 'Each machine’s slots, then every job by the step it is in. Open a job for its screen.',
    Visual: lz(() => import('./current/visual')),
  },
  board: {
    name: 'Board',
    path: 'board',
    lead: 'Each repository as a lane, its jobs as chips in the step they are in.',
    Visual: lzBoard(() => import('./bulletin/visual')),
  },
  radar: {
    name: 'Radar',
    path: 'radar',
    lead: RADAR_LEAD,
    inner: 'visual',
    Visual: radar,
  },
  tree: { name: 'Tree', path: 'tree', lead: RADAR_LEAD, inner: 'tree', Visual: radar },
  table: {
    name: 'Table',
    path: 'table',
    lead: RADAR_LEAD,
    inner: 'table',
    Visual: radar,
  },
  map: {
    name: 'Pool map',
    path: 'map',
    lead: 'The seven gates a job passes, the jobs on one side and the machine slots on the other, a wire from each running job to its slot.',
    Visual: lz(() => import('./bulletin/visual')),
  },
  gates: {
    name: 'Gates',
    path: 'gates',
    lead: 'Each job in the column of the gate it is at, the machine rack beside it. Press a job to light its route to its slot.',
    Visual: lz(() => import('./gates/visual')),
  },
  telemetry: {
    name: 'Telemetry',
    path: 'telemetry',
    lead: 'The counts as big numerals, then every slot’s jobs over time in one view. Open a bar for its job.',
    Visual: lz(() => import('./mission/visual')),
  },
  yard: {
    name: 'Yard',
    path: 'yard',
    lead: 'Each machine as a yard row: sprite, block meters and one bay per slot with a bot in the busy ones. Below, every job in the step it is in.',
    Visual: lz(() => import('./pixel/visual')),
  },
  session: {
    name: 'Session',
    path: 'session',
    lead: 'The pool as shell output: the counts, then one command block per machine with its jobs as lines. Open a line for its job.',
    Visual: lz(() => import('./prompt/visual')),
  },
  worksheet: {
    name: 'Worksheet',
    path: 'worksheet',
    lead: 'The pool as worksheet rows: a band per machine, a row per slot with its job, then the jobs that wait.',
    Visual: lz(() => import('./sheet/visual')),
  },
};
