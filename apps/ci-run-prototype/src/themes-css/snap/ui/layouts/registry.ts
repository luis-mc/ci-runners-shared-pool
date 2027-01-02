// The layout contract (web-console 4.0 and 4.9a, CRSP467, LOOK260). A Theme is a Layout plus a
// Colour scheme and both are only CSS (D442): every layout draws the SAME frame (`current/Frame.tsx`) and the same pages;
// the layout is a root class and `data-layout` that scope its CSS (under `packages/ui/src/layouts/`) and a Preview for
// the picker. The 10 slugs live here and nowhere else in the console; the server keeps its own list
// (`auth/preferences.go`) and a test compares the two.
import type { ComponentType, ReactNode } from 'react';
import {
  CRT_STRENGTHS,
  defaultCrtOf,
  type CrtStrength,
  SCHEME_CHOICES,
  TERMINAL_OWN_SCHEME_ID,
  resolveSchemeId,
  TEXT_SIZE_DEFAULT,
  TEXT_SIZE_STEPS,
} from '../themes';
import { lazyPreview } from './lazyPreview';
import { Preview as TerminalPreview } from './current/Preview';

/** The 10 console layouts, in the server's order (`auth.LayoutSlugs`; a test compares them). The picker's order is `LAYOUT_ORDER`. */
export const LAYOUT_SLUGS = [
  'current',
  'neon',
  'gates',
  'prompt',
  'bulletin',
  'phosphor',
  'mission',
  'pixel',
  'sheet',
  'radar',
] as const;
export type LayoutSlug = (typeof LAYOUT_SLUGS)[number];

/** The slug of the default layout: Terminal (owner decisions D461 and D469, LOOK259; was Radar, D326, and Bulletin, CRSP558). A saved choice always wins. */
export const DEFAULT_LAYOUT_SLUG: LayoutSlug = 'current';

/** The order of the picker and of `LAYOUTS` (the LOOK258 prototype): Terminal first, then the other nine. */
export const LAYOUT_ORDER: readonly LayoutSlug[] = [
  'current',
  'radar',
  'bulletin',
  'phosphor',
  'neon',
  'gates',
  'prompt',
  'mission',
  'pixel',
  'sheet',
];

/** What a layout's `Preview` takes: the mode to draw its small picture in. */
export interface LayoutPreviewProps {
  mode: 'dark' | 'light';
}

export interface LayoutInfo {
  readonly slug: LayoutSlug;
  /** The class on the page root that scopes the layout's CSS (`layouts/<name>.css`). */
  readonly rootClass: string;
  /**
   * The layout's own colour scheme, `<slug>-default` (LOOK286): picking the layout applies it, and a record whose scheme
   * is `default`, missing or unknown paints it. Terminal's `current-default` paints Micro (C64) (LOOK359; was Terminal Dracula, D469). A scheme
   * the user picks after the layout stays, whatever the layout.
   */
  readonly theme: string;
  /** A small picture of the layout, for the picker. */
  readonly Preview: ComponentType<LayoutPreviewProps>;
  /** @deprecated D442: on for every layout (the shared frame); LOOK261 deletes the field. The top menu numbers its areas and the digits 1 to 9 open them. */
  readonly numberKeys?: boolean;
  /**
   * @deprecated D442, D467: no layout arranges a screen of its own; LOOK264 deletes the field with the Overview templates.
   * Screens the layout arranges its own way (CRSP508), by route. Optional and additive: a layout without an entry for
   * a route shows the console's own page there. A template takes the same data the console's screen reads and the
   * console's own parts as slots, and its `children` is the console's own page (drawn while a chunk loads).
   */
  readonly screens?: ScreenTemplates | undefined;
  /**
   * @deprecated D442: on for every layout; LOOK261 deletes the field.
   * How the shared stat tile draws under this layout (CRSP508 wave 4, component 33): the tone glyph before the label
   * and the tile's link as a visible line under the value. Optional; a layout without it keeps the tile as it is.
   */
  readonly statTile?: StatTileLook | undefined;
  /** @deprecated D442: on for every layout; LOOK261 deletes the field. The header shows how many doctor findings need the user ("Needs you n"). */
  readonly headerNeeds?: boolean | undefined;
  /**
   * @deprecated D474: Pool > Jobs behaves as Terminal does in every layout; no layout sets it. LOOK264 deletes the field.
   * Pool > Jobs lists one row per job, with a Jobs | Runs choice (LOOK94, Terminal). Optional, off by default: a layout
   * without it keeps the list of runs.
   */
  readonly jobsView?: boolean | undefined;
  /**
   * @deprecated D474: Pool > Jobs behaves as Terminal does in every layout; no layout sets it. LOOK264 deletes the field.
   * Pool > Jobs opens on the list of jobs, one row per job, with a Jobs / Runs choice beside the state (LOOK96, Gate
   * Board). Optional, off by default: every other layout keeps the list of runs and no choice.
   */
  readonly jobsFirst?: boolean | undefined;
  /**
   * @deprecated D474: Pool > Jobs behaves as Terminal does in every layout; no layout sets it. LOOK264 deletes the field.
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
  /** LOOK276: the run the job belongs to, for a card or a row that names it. */
  readonly run_id?: number | undefined;
  readonly run_title?: string | undefined;
  /** LOOK315: how long the job usually takes, in seconds (the median of its past runs); the Radar's progress ring fills against it. */
  readonly forecast?: { readonly p50: number } | undefined;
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

export interface ScreenTemplates {
  readonly overview?: ComponentType<OverviewTemplateProps> | undefined;
}

/** The keys of `ScreenTemplates`, for a lazy layout that says which ones its chunk brings. */
export type ScreenKey = keyof ScreenTemplates;

/** The id of a layout's own default theme: `<slug>-default` (the id the server accepts; `auth.ThemeIDs`). */
export function defaultThemeAlias(slug: LayoutSlug): string {
  return `${slug}-default`;
}

/**
 * The entry of a layout (LOOK260): every frame feature on (D442; the prototype's `SHARED_LAYOUT`),
 * root class `layout-<slug>`, its own default scheme `<slug>-default` (LOOK286) and the layout's own Preview. No
 * screens, no Jobs flags (D467, D474).
 */
function entry(
  slug: LayoutSlug,
  rootClass: string,
  Preview: ComponentType<LayoutPreviewProps>,
): LayoutInfo {
  return {
    slug,
    rootClass,
    theme: defaultThemeAlias(slug),
    Preview,
    numberKeys: true,
    statTile: { glyph: true, linkLine: true },
    headerNeeds: true,
  };
}

/**
 * Terminal's bare entry (`current`, CSS `current.css` under `layout-terminal`): the default of the layout context and of
 * the component tests, which draw a part with none of the frame features on. `LAYOUTS[0]` is the same layout with the
 * features on, the one the console uses (LOOK261 keeps them apart so a part's own tests keep their bare default).
 */
export const TERMINAL_LAYOUT: LayoutInfo = {
  slug: 'current',
  rootClass: 'layout-terminal',
  theme: defaultThemeAlias('current'),
  Preview: TerminalPreview,
};

// G3: LOOK264 removes the Overview templates' registry wiring (`ScreenTemplates` and the types of the Overview below)
// together with the unmounted templates (D467), and the deprecated `LayoutInfo` fields with the per-layout code that reads them.

/** The registered layouts, in `LAYOUT_ORDER` (Terminal first). Only Terminal's Preview is in the first JavaScript. */
export const LAYOUTS: readonly LayoutInfo[] = [
  entry('current', 'layout-terminal', TerminalPreview),
  entry(
    'radar',
    'layout-radar',
    lazyPreview(() => import('./radar/Preview').then((m) => m.RadarPreview)),
  ),
  entry(
    'bulletin',
    'layout-bulletin',
    lazyPreview(() => import('./bulletin/Preview').then((m) => m.BulletinPreview)),
  ),
  entry(
    'phosphor',
    'layout-phosphor',
    lazyPreview(() => import('./phosphor/Preview').then((m) => m.PhosphorPreview)),
  ),
  entry(
    'neon',
    'layout-neon',
    lazyPreview(() => import('./neon/Preview').then((m) => m.NeonPreview)),
  ),
  entry(
    'gates',
    'layout-gates',
    lazyPreview(() => import('./gates/Preview').then((m) => m.GatesPreview)),
  ),
  entry(
    'prompt',
    'layout-prompt',
    lazyPreview(() => import('./prompt/Preview').then((m) => m.PromptPreview)),
  ),
  entry(
    'mission',
    'layout-mission',
    lazyPreview(() => import('./mission/Preview').then((m) => m.MissionPreview)),
  ),
  entry(
    'pixel',
    'layout-pixel',
    lazyPreview(() => import('./pixel/Preview').then((m) => m.PixelPreview)),
  ),
  entry(
    'sheet',
    'layout-sheet',
    lazyPreview(() => import('./sheet/Preview').then((m) => m.SheetPreview)),
  ),
];

/** The slugs with no entry yet: none (kept for the registry tests). */
export const PENDING_LAYOUT_SLUGS: readonly LayoutSlug[] = LAYOUT_SLUGS.filter(
  (s) => !LAYOUTS.some((l) => l.slug === s),
);

export function isLayoutSlug(value: unknown): value is LayoutSlug {
  return typeof value === 'string' && (LAYOUT_SLUGS as readonly string[]).includes(value);
}

/** The layout of a slug; the default layout (Terminal, D461) for an unknown or missing slug (CRSP558), Terminal when the list holds neither. */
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
  /** LOOK359: `off`, `subtle` or `full`; a record without it reads as its layout's default. */
  crt?: unknown;
}

export interface Look {
  layout: LayoutInfo;
  /** A scheme id (`SCHEME_CHOICES`): the user's choice, or the layout's own default scheme (LOOK286). */
  themeId: string;
  mode: ThemeMode;
  /** Percent of the base type scale. */
  textSize: number;
  graphs: GraphStyle;
  /** LOOK359: the CRT layer (`data-crt` on the root). */
  crt: CrtStrength;
}

/** The sizes a record may hold: the steps of `themes.ts` (70 to 130). */
const TEXT_SIZES: readonly number[] = TEXT_SIZE_STEPS;

/**
 * The look a record asks for, with the contract defaults (CRSP468, CRSP558, D469): layout Terminal, the layout's own scheme,
 * mode `system`, text size 100, graphs `blocks`. A value that is missing, of the wrong type or not known falls back
 * to its default, so an old record never breaks the page. Pure: no server call, no page change.
 */
export function resolveLook(
  record?: LookRecord | null,
  layouts: readonly LayoutInfo[] = LAYOUTS,
): Look {
  const r = record ?? {};
  const layout = layoutOf(r.layout, layouts);
  // A picked scheme paints whatever the layout (D461). `default`, a missing or an unknown value paint the layout's own
  // scheme (LOOK286): `<slug>-default`, and Micro (C64) for Terminal's `current-default`.
  const wanted = r.theme;
  const themeId =
    typeof wanted === 'string' && SCHEME_CHOICES.some((t) => t.id === wanted)
      ? wanted
      : layout.slug === 'current'
        ? TERMINAL_OWN_SCHEME_ID
        : resolveSchemeId(layout.theme);
  const mode: ThemeMode =
    r.mode === 'dark' || r.mode === 'light' || r.mode === 'system' ? r.mode : 'system';
  const textSize =
    typeof r.textSize === 'number' && TEXT_SIZES.includes(r.textSize)
      ? r.textSize
      : TEXT_SIZE_DEFAULT;
  const graphs: GraphStyle = r.graphs === 'dots' ? 'dots' : 'blocks';
  const crt: CrtStrength =
    CRT_STRENGTHS.find((c) => c === r.crt) ?? defaultCrtOf(layout.slug);
  return { layout, themeId, mode, textSize, graphs, crt };
}
