// The layout contract (web-console 4.9, CRSP467; design system tokens.md, Theme keys and layouts). A layout is a
// Frame, a root class that scopes its CSS (under `packages/ui/src/layouts/`), a default theme and a Preview. The 16
// slugs live here and nowhere else in the console; the server keeps its own list (`auth/preferences.go`) and a test
// compares the two. At this task only Terminal (`current`, the first and default layout, D150) is registered; the
// later layout tasks add their entry to `LAYOUTS` and take their slug off `PENDING_LAYOUT_SLUGS` by registering it.
import type { ComponentType, ReactNode } from 'react';
import type { FrameProps } from '../components/Shell';
import { THEME_CHOICES, TEXT_SIZE_DEFAULT, TEXT_SIZE_STEPS } from '../themes';
import { lazyLayout } from './lazy';
import { Frame } from './current/Frame';
import { Preview } from './current/Preview';
import { CURRENT_THEME_ID } from './current/themeId';
import {
  CurrentAddMachine,
  CurrentMachine,
  CurrentMachines,
  CurrentRunner,
  CurrentSuggestions,
} from './current/screens';
import { CurrentJobs } from './current/screens/Jobs';
import { CurrentRun } from './current/screens/lazy';
import type { PoolTemplateProps } from './screens/pool';
import type { JobsTemplate } from './screens/jobs';
import type { RunTemplateProps } from './screens/run';
import type { MachinesTemplateProps } from './screens/machines';
import type { MachineTemplateProps } from './screens/machine';
import type { AddMachineTemplateProps } from './screens/addMachine';
import type { RunnerTemplateProps } from './screens/runner';
import type { RepositoriesTemplateProps } from './screens/repositories';
import type { SuggestionsTemplateProps } from './screens/suggestions';
import type { LookTemplateProps } from './screens/look';

/** The 16 console layouts, in the order the picker shows them: Terminal first (D150). */
export const LAYOUT_SLUGS = [
  'current',
  'classic',
  'neon',
  'gates',
  'prompt',
  'tree',
  'bulletin',
  'phosphor',
  'mission',
  'pulse',
  'pixel',
  'sheet',
  'ledger',
  'greenhouse',
  'radar',
  'poolmap',
] as const;
export type LayoutSlug = (typeof LAYOUT_SLUGS)[number];

/** The slug of the default layout: Bulletin (owner decision 2 Dec 2026, CRSP558). A saved choice always wins. */
export const DEFAULT_LAYOUT_SLUG: LayoutSlug = 'bulletin';

/** What a layout's `Preview` takes: the mode to draw its small picture in. */
export interface LayoutPreviewProps {
  mode: 'dark' | 'light';
}

export interface LayoutInfo {
  readonly slug: LayoutSlug;
  /** The class on the page root that scopes the layout's CSS (`layouts/<name>.css`). */
  readonly rootClass: string;
  /** The theme id the layout paints in until the user picks another: a `THEME_CHOICES` id (the data of `<slug>-default`). */
  readonly theme: string;
  /** The window of the layout: header, menu, banner, strip, main column, action bar slot and key hints. */
  readonly Frame: ComponentType<FrameProps>;
  /** A small picture of the layout, for the picker. */
  readonly Preview: ComponentType<LayoutPreviewProps>;
  /** The top menu numbers its areas and the digits 1 to 9 open them (`TopMenu numberKeys`; Bulletin, CRSP511). */
  readonly numberKeys?: boolean;
  /**
   * Screens the layout arranges its own way (CRSP508), by route. Optional and additive: a layout without an entry for
   * a route shows the console's own page there. A template takes the same data the console's screen reads and the
   * console's own parts as slots, and its `children` is the console's own page (drawn while a chunk loads).
   */
  readonly screens?: ScreenTemplates | undefined;
  /**
   * How the shared stat tile draws under this layout (CRSP508 wave 4, component 33): the tone glyph before the label
   * and the tile's link as a visible line under the value. Optional; a layout without it keeps the tile as it is.
   */
  readonly statTile?: StatTileLook | undefined;
  /** The header shows how many doctor findings need the user (CRSP508 wave 4, "Needs you n"). Optional, off by default. */
  readonly headerNeeds?: boolean | undefined;
  /**
   * Pool > Jobs lists one row per job, with a Jobs | Runs choice (LOOK94, Terminal). Optional, off by default: a layout
   * without it keeps the list of runs.
   */
  readonly jobsView?: boolean | undefined;
  /**
   * Pool > Jobs opens on the list of jobs, one row per job, with a Jobs / Runs choice beside the state (LOOK96, Gate
   * Board). Optional, off by default: every other layout keeps the list of runs and no choice.
   */
  readonly jobsFirst?: boolean | undefined;
  /**
   * Pool > Jobs opens on the list of jobs (the prototype's default, LOOK100) with a Jobs / Runs switch, where every
   * other layout opens on runs. Optional, off by default.
   */
  readonly jobsBoard?: boolean | undefined;
}

/** A layout's look of the shared stat tile. */
export interface StatTileLook {
  readonly glyph?: boolean | undefined;
  readonly linkLine?: boolean | undefined;
}

/** A job as a screen template reads it: the fields of the controller's `Job` it may draw (structural, no contract import). */
export interface ScreenJob {
  readonly id: number;
  readonly repository: string;
  readonly job_name: string;
  readonly workflow?: string | undefined;
  readonly labels: readonly string[];
  readonly state: 'queued' | 'running' | 'done';
  readonly wait_reason?: string | undefined;
  readonly wait_text?: string | undefined;
  readonly machine_id?: string | undefined;
  readonly runner_name?: string | undefined;
  /** `persistent`, `container`, `VM` or `microVM`: persistent says the runner keeps its tools between jobs. */
  readonly isolation?: string | undefined;
  readonly queued_at?: string | undefined;
  readonly started_at?: string | undefined;
  /** A finished job's result (`success`, `failure`, `cancelled`, `timed_out`, `lost`). */
  readonly result?: string | undefined;
  readonly completed_at?: string | undefined;
}

/** A machine as a screen template reads it: the fields of the controller's `Machine` it may draw. */
export interface ScreenMachine {
  readonly id: string;
  readonly name: string;
  readonly os: string;
  readonly arch: string;
  readonly state: string;
  readonly online: boolean;
  readonly slots_used: number;
  readonly settings: {
    readonly job_slots: number;
    readonly budget_cpu_pct?: number | undefined;
    readonly budget_memory_pct?: number | undefined;
    /** The CPUs and memory the pool may use on the machine; 0 or absent when not set. */
    readonly pool_cpus?: number | undefined;
    readonly pool_memory_gib?: number | undefined;
  };
  readonly load?: { readonly cpu_pct?: number; readonly memory_pct?: number } | undefined;
}

/** One row of the jobs-over-time chart: a slot of a machine, or the machine's `waiting` row (no `slot`). */
export interface ScreenTimelineRow {
  readonly key: string;
  readonly machine_id: string;
  readonly machine_name: string;
  readonly slot?: number | undefined;
  readonly label: string;
}

/** One bar of the chart: a job on a row, from `start` to `end` (absent while it runs or waits). */
export interface ScreenTimelineBar {
  readonly id: string;
  readonly job_id?: number | undefined;
  readonly row_id: string;
  readonly state: string;
  readonly label: string;
  readonly repository?: string | undefined;
  readonly start: string;
  readonly end?: string | undefined;
  readonly end_lo?: string | undefined;
  readonly end_hi?: string | undefined;
  readonly wait_from?: string | undefined;
  readonly detail?: string | undefined;
}

/** The jobs of the pool over time, as the controller's timeline answers it. */
export interface ScreenTimeline {
  readonly now: string;
  readonly from: string;
  readonly to: string;
  readonly rows: readonly ScreenTimelineRow[];
  readonly bars: readonly ScreenTimelineBar[];
}

/** What the Overview reads (the live overview and the machine list), when it has arrived. */
export interface OverviewScreenData {
  readonly machines: readonly ScreenMachine[];
  readonly running: readonly ScreenJob[];
  readonly queued: readonly ScreenJob[];
  readonly queuedCount: number;
  /** When the data is from, in ms since the epoch. */
  readonly asOf: number;
  /**
   * Read only for a layout that arranges the Overview (CRSP508 wave 3), each undefined until it has loaded: the jobs
   * that finished in the last 24 hours, the full names of the repositories crsp knows in the console's order, and the
   * jobs of the pool over time.
   */
  readonly finished?: readonly ScreenJob[] | undefined;
  readonly repositories?: readonly string[] | undefined;
  readonly timeline?: ScreenTimeline | undefined;
  /** The minutes crsp saved today (CRSP508 wave 4), undefined until loaded. */
  readonly savedMinutes?: number | undefined;
  /** The extra data a layout that draws its own Overview reads (CRSP511, all optional). */
  readonly view?: OverviewView | undefined;
}

export type OverviewTone = 'ok' | 'info' | 'warn' | 'problem' | 'off' | 'time';
export type OverviewStep =
  'queued' | 'finding' | 'room' | 'starting' | 'running' | 'finished';

/** A line of Needs you or Doctor: what is wrong, the one button and where it goes. */
export interface OverviewAlert {
  readonly id: string;
  /** `problem`, `needs-you` or `note`. */
  readonly severity: 'problem' | 'needs-you' | 'note';
  readonly title?: string | undefined;
  readonly text: string;
  readonly action: string;
  readonly to: string;
}

/** A job chip on the board: a job in the step it is in. */
export interface OverviewChip {
  readonly id: number;
  readonly name: string;
  readonly step: OverviewStep;
  readonly tone: OverviewTone;
  readonly title: string;
  readonly to: string;
  /** The one latest update line, for a board that draws cards (the runner and machine boards). */
  readonly update?: string | undefined;
}

/** One repository of the board: its jobs that wait or run, and how many finished. */
export interface OverviewLane {
  readonly name: string;
  readonly chips: readonly OverviewChip[];
  readonly finished: number;
  readonly to?: string | undefined;
}

export interface OverviewMeter {
  readonly text: string;
  /** Percent of the bar; null when it is not known. */
  readonly percent: number | null;
}

export interface OverviewCardData {
  readonly id: string;
  readonly title: string;
  readonly tone: OverviewTone;
  readonly status?: string | undefined;
  readonly cpu: OverviewMeter;
  readonly memory: OverviewMeter;
  /** The CPU is over the budget of the machine. */
  readonly over: boolean;
  readonly running: string;
  readonly to: string;
}

export interface OverviewNextRow {
  readonly id: number;
  readonly job: string;
  readonly status: string;
  readonly tone: OverviewTone;
  readonly when: string;
}

export interface OverviewTimelineRow {
  readonly key: string;
  readonly machine: string;
  readonly label: string;
  readonly waiting: boolean;
}

export interface OverviewTimelineBar {
  readonly id: string;
  readonly rowKey: string;
  /** `running`, `waiting_runner`, `waiting_room`, `reserved`, `forecast`, `no_runner_fits`, `timer_ran_out`, `done`, `failed`. */
  readonly state: string;
  readonly label: string;
  readonly startMs: number;
  readonly endMs?: number | undefined;
  readonly waitFromMs?: number | undefined;
  readonly to?: string | undefined;
}

export interface OverviewTimeline {
  readonly rows: readonly OverviewTimelineRow[];
  readonly bars: readonly OverviewTimelineBar[];
  /** The earliest and latest time the data covers (ms). */
  readonly fromMs: number;
  readonly toMs: number;
  readonly nowMs: number;
}

/** What the Bulletin Overview draws, from the console's own data hooks. */
export interface OverviewView {
  readonly counts?: {
    running: number;
    starting: number;
    queued: number;
    noRunner: number;
  };
  readonly savings?: { minutes: string; money: string; copiedOn: string | undefined };
  readonly needsYou?: readonly OverviewAlert[];
  readonly findings?: readonly OverviewAlert[];
  readonly board?: {
    lanes: readonly OverviewLane[];
    running: number;
    waiting: number;
    finished: number;
  };
  readonly bestNext?:
    { count: number; line: string; saves: string; to: string } | undefined;
  readonly nextRows?: readonly OverviewNextRow[];
  readonly labels?: readonly string[];
  readonly machineCards?: readonly OverviewCardData[];
  readonly timeline?: OverviewTimeline | undefined;
}

/** The console's own Overview parts, drawn by the console with its data; a template places them. */
export interface OverviewSlots {
  readonly notices: ReactNode;
  readonly tiles: ReactNode;
  readonly savings: ReactNode;
  readonly alert: ReactNode;
  readonly bestNext: ReactNode;
  readonly machines: ReactNode;
  readonly nextToStart: ReactNode;
  readonly labels: ReactNode;
  readonly timeline: ReactNode;
}

export interface OverviewTemplateProps {
  readonly title: string;
  readonly lead: string;
  /** Undefined while the overview loads or when it failed; the slots then hold the loading or failed state. */
  readonly data: OverviewScreenData | undefined;
  readonly slots: OverviewSlots;
  /** The console's own Overview page. */
  readonly children: ReactNode;
}

/** The routes a layout may arrange its own way. */
export type { RouteTemplateProps } from './screens/template';
export type * from './screens/pool';
export type * from './screens/jobs';
export type * from './screens/run';
export type * from './screens/machines';
export type * from './screens/machine';
export type * from './screens/addMachine';
export type * from './screens/runner';
export type * from './screens/repositories';
export type * from './screens/suggestions';
export type * from './screens/look';

export interface ScreenTemplates {
  readonly overview?: ComponentType<OverviewTemplateProps> | undefined;
  readonly pool?: ComponentType<PoolTemplateProps> | undefined;
  readonly jobs?: JobsTemplate | undefined;
  readonly run?: ComponentType<RunTemplateProps> | undefined;
  readonly machines?: ComponentType<MachinesTemplateProps> | undefined;
  readonly machine?: ComponentType<MachineTemplateProps> | undefined;
  readonly addMachine?: ComponentType<AddMachineTemplateProps> | undefined;
  readonly runner?: ComponentType<RunnerTemplateProps> | undefined;
  readonly repositories?: ComponentType<RepositoriesTemplateProps> | undefined;
  readonly suggestions?: ComponentType<SuggestionsTemplateProps> | undefined;
  readonly look?: ComponentType<LookTemplateProps> | undefined;
}

/** The keys of `ScreenTemplates`, for a lazy layout that says which ones its chunk brings. */
export type ScreenKey = keyof ScreenTemplates;

/** The id of a layout's own default theme: `<slug>-default` (the id the server accepts; `auth.ThemeIDs`). */
export function defaultThemeAlias(slug: LayoutSlug): string {
  return `${slug}-default`;
}

/** Terminal (`current`): the layout of today's console. Its folder is `layouts/current/` (CSS `current.css` under `layout-terminal`). */
export const TERMINAL_LAYOUT: LayoutInfo = {
  slug: 'current',
  rootClass: 'layout-terminal',
  theme: CURRENT_THEME_ID,
  Frame,
  Preview,
  // LOOK116: Terminal arranges its own page bodies again (Pool > Jobs one row per job, the run, Machines, a machine, a
  // runner, Add a machine, Suggestions); the templates live in `current/screens*`.
  jobsView: true,
  screens: {
    jobs: CurrentJobs,
    run: CurrentRun,
    machines: CurrentMachines,
    machine: CurrentMachine,
    addMachine: CurrentAddMachine,
    runner: CurrentRunner,
    suggestions: CurrentSuggestions,
  },
};

// CRSP494 (R6.14): every layout but Terminal is a chunk of its own (`lazy.tsx`). The registry holds its slug; its root
// class is `layout-<slug>` and its theme `<slug>-default` (never an import of its theme data, which goes with the
// chunk). Its Frame and Preview arrive with the chunk (the folder's own entry, `NEON_LAYOUT` and the others) the first
// time the layout is drawn.

/** The routes Classic arranges its own way (LOOK89), in the order they were done. */
const CLASSIC_SCREEN_KEYS: readonly ScreenKey[] = [
  'overview',
  'jobs',
  'run',
  'machines',
  'machine',
  'runner',
];

/** Frames (`classic`, CRSP476): the shipped console with the clutter taken out. Its CSS is `layouts/classic/classic.css` under `layout-classic`. */
export const CLASSIC_LAYOUT = lazyLayout(
  'classic',
  () =>
    import('./classic/index').then((m) => ({
      Frame: m.ClassicFrame,
      Preview: m.ClassicPreview,
      screens: {
        ...m.CLASSIC_SCREENS,
        ...m.classicScreens,
        ...m.CLASSIC_SCREEN_TEMPLATES,
      },
    })),
  { screens: [...CLASSIC_SCREEN_KEYS, 'addMachine', 'repositories'], listsJobs: true },
);

/** Tree (`tree`, CRSP480): a thin re-skin of the shared parts. Its CSS is `layouts/tree/tree.css` under `layout-tree`. */
export const TREE_LAYOUT = lazyLayout('tree', () =>
  import('./tree/index').then((m) => ({ Frame: m.TreeFrame, Preview: m.TreePreview })),
);

/** The routes Radar arranges its own way (CRSP508). */
const RADAR_SCREENS: readonly ScreenKey[] = [
  'overview',
  'pool',
  'jobs',
  'run',
  'machines',
  'machine',
  'addMachine',
  'runner',
  'repositories',
  'suggestions',
  'look',
];

/** The routes Gate Board arranges its own way (LOOK95 to LOOK98). */
const GATES_SCREENS: readonly ScreenKey[] = [
  'overview',
  'pool',
  'run',
  'machines',
  'repositories',
];

/** The routes Pixel arranges its own way (LOOK99, LOOK100): Overview, Pool > Jobs and the run page. */
const PIXEL_SCREENS: readonly ScreenKey[] = [
  'overview',
  'jobs',
  'run',
  'machines',
  'machine',
  'addMachine',
  'runner',
  'repositories',
  'suggestions',
  'look',
];

/** The routes Bulletin arranges its own way (CRSP511): the prototype's page bodies. */
const BULLETIN_SCREENS: readonly ScreenKey[] = [
  'overview',
  'run',
  'pool',
  'machines',
  'machine',
  'addMachine',
  'runner',
  'repositories',
  'suggestions',
  'look',
];

/** The routes Prompt arranges its own way (LOOK101 to LOOK104): the prototype's page bodies, route by route. */
const PROMPT_SCREENS: readonly ScreenKey[] = [
  'overview',
  'pool',
  'jobs',
  'run',
  'machines',
  'machine',
  'runner',
  'repositories',
];

/** The routes Sheet arranges its own way (LOOK105 on): the prototype's page bodies, route by route. */
const SHEET_SCREENS: readonly ScreenKey[] = [
  'overview',
  'jobs',
  'run',
  'machines',
  'machine',
  'runner',
  'addMachine',
  'repositories',
  'suggestions',
];

/** The registered layouts, in `LAYOUT_SLUGS` order: Terminal in the first JavaScript, the others on demand. */
export const LAYOUTS: readonly LayoutInfo[] = [
  TERMINAL_LAYOUT,
  CLASSIC_LAYOUT,
  lazyLayout('neon', () => import('./neon/index').then((m) => m.NEON_LAYOUT)),
  lazyLayout('gates', () => import('./gates/index').then((m) => m.GATES_LAYOUT), {
    jobsFirst: true,
    screens: GATES_SCREENS,
  }),
  lazyLayout('prompt', () => import('./prompt/index').then((m) => m.PROMPT_LAYOUT), {
    screens: PROMPT_SCREENS,
  }),
  TREE_LAYOUT,
  lazyLayout(
    'bulletin',
    () => import('./bulletin/index').then((m) => m.BULLETIN_LAYOUT),
    { numberKeys: true, screens: BULLETIN_SCREENS },
  ),
  lazyLayout('phosphor', () => import('./phosphor/index').then((m) => m.PHOSPHOR_LAYOUT)),
  lazyLayout('mission', () => import('./mission/index').then((m) => m.MISSION_LAYOUT)),
  lazyLayout('pulse', () => import('./pulse/index').then((m) => m.PULSE_LAYOUT)),
  lazyLayout('pixel', () => import('./pixel/index').then((m) => m.PIXEL_LAYOUT), {
    screens: PIXEL_SCREENS,
    jobsBoard: true,
  }),
  lazyLayout('sheet', () => import('./sheet/index').then((m) => m.SHEET_LAYOUT), {
    screens: SHEET_SCREENS,
    headerNeeds: true,
  }),
  lazyLayout('ledger', () => import('./ledger/index').then((m) => m.LEDGER_LAYOUT)),
  lazyLayout('greenhouse', () =>
    import('./greenhouse/index').then((m) => m.GREENHOUSE_LAYOUT),
  ),
  lazyLayout('radar', () => import('./radar/index').then((m) => m.RADAR_LAYOUT), {
    screens: RADAR_SCREENS,
    statTile: { glyph: true, linkLine: true },
    headerNeeds: true,
  }),
  lazyLayout('poolmap', () => import('./poolmap/index').then((m) => m.POOLMAP_LAYOUT)),
];

/** The slugs with no entry yet: the layout tasks shrink this list to nothing. */
export const PENDING_LAYOUT_SLUGS: readonly LayoutSlug[] = LAYOUT_SLUGS.filter(
  (s) => !LAYOUTS.some((l) => l.slug === s),
);

export function isLayoutSlug(value: unknown): value is LayoutSlug {
  return typeof value === 'string' && (LAYOUT_SLUGS as readonly string[]).includes(value);
}

/** The layout of a slug; the default layout (Bulletin) for an unknown or missing slug (CRSP558), Terminal when the list holds neither. */
export function layoutOf(
  slug: unknown,
  layouts: readonly LayoutInfo[] = LAYOUTS,
): LayoutInfo {
  return (
    layouts.find((l) => l.slug === slug) ??
    layouts.find((l) => l.slug === DEFAULT_LAYOUT_SLUG) ??
    TERMINAL_LAYOUT
  );
}

export type ThemeMode = 'system' | 'dark' | 'light';
export type GraphStyle = 'blocks' | 'dots';

/** What a saved record may carry (the CRSP468 contract); every field may be missing or hold an old value. */
export interface LookRecord {
  layout?: unknown;
  theme?: unknown;
  mode?: unknown;
  textSize?: unknown;
  graphs?: unknown;
}

export interface Look {
  layout: LayoutInfo;
  /** A `THEME_CHOICES` id: the user's choice, or the layout's default theme. */
  themeId: string;
  mode: ThemeMode;
  /** Percent of the base type scale. */
  textSize: number;
  graphs: GraphStyle;
}

/** The sizes a record may hold: the steps of `themes.ts` (70 to 130). */
const TEXT_SIZES: readonly number[] = TEXT_SIZE_STEPS;

/**
 * The look a record asks for, with the contract defaults (CRSP468, CRSP558): layout `bulletin`, the layout's default theme,
 * mode `system`, text size 100, graphs `blocks`. A value that is missing, of the wrong type or not known falls back
 * to its default, so an old record never breaks the page. Pure: no server call, no page change.
 */
export function resolveLook(
  record?: LookRecord | null,
  layouts: readonly LayoutInfo[] = LAYOUTS,
): Look {
  const r = record ?? {};
  const layout = layoutOf(r.layout, layouts);
  const wanted = r.theme;
  const themeId =
    typeof wanted === 'string' && THEME_CHOICES.some((t) => t.id === wanted)
      ? wanted
      : layout.theme;
  const mode: ThemeMode =
    r.mode === 'dark' || r.mode === 'light' || r.mode === 'system' ? r.mode : 'system';
  const textSize =
    typeof r.textSize === 'number' && TEXT_SIZES.includes(r.textSize)
      ? r.textSize
      : TEXT_SIZE_DEFAULT;
  const graphs: GraphStyle = r.graphs === 'dots' ? 'dots' : 'blocks';
  return { layout, themeId, mode, textSize, graphs };
}
