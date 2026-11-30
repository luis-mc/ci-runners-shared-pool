// The page data of the eight screens (LOOK76 round two). Each page mirrors one real page of apps/controller-console,
// section by section, with the real titles, columns, buttons and sentences, over the demo pool of data.ts. The
// builder gets the base pool and the helpers as arguments, so this file holds no runtime import of data.ts.
import type {
  DemoNav,
  DoctorFinding,
  Job,
  JobState,
  Machine,
  MachineDetail,
  NavScreen,
  NeedsYouItem,
  PoolSummary,
  Repository,
  Runner,
  Ui,
  WizardData,
  fmt as Fmt,
} from './data.ts';

/** What `data.ts` hands to the builder. */
export interface PagesBase {
  nav: DemoNav;
  summary: PoolSummary;
  machines: readonly Machine[];
  runners: readonly Runner[];
  jobs: readonly Job[];
  repositories: readonly Repository[];
  machineDetail: MachineDetail;
  wizard: WizardData;
  findings: readonly DoctorFinding[];
  needsYou: readonly NeedsYouItem[];
  asOf: string;
}

export interface PagesHelpers {
  ui: Ui;
  fmt: typeof Fmt;
  minuteOf: (stamp: string) => number;
  clockOf: (minute: number) => string;
}

// ---------------------------------------------------------------------------------------------- shared types

/** The tone of a tile or a status; a tone always travels with a word and a glyph. */
export type Tone = 'ok' | 'info' | 'warn' | 'problem' | 'off' | 'time' | 'money';

/** Title and lead sentence of a real page; `cli` is the read-only crsp command that reads the same page. */
export interface PageHead {
  title: string;
  lead: string | null;
  cli: string | null;
}

export interface PageLink {
  label: string;
  /** The prototype screen it opens, or null (shown, inert). */
  screen: NavScreen | null;
}

/** A count tile (the real StatGrid): a value, a unit, a change text and an optional link. */
export interface Tile {
  id: string;
  label: string;
  value: string;
  unit: string | null;
  note: string | null;
  tone: Tone;
  link: PageLink | null;
}

/** The head of a section (the real pane): the title, its count, a hint and its crsp command. */
export interface SectionHead {
  id: string;
  title: string;
  count: number | null;
  hint: string | null;
  cli: string | null;
}

export interface Chip {
  id: string;
  label: string;
  count: number | null;
  current: boolean;
  cli: string | null;
}

export interface Column {
  id: string;
  label: string;
}

/** A bar with its words: `2.4 of 6`. `percent` is null when the size is not known. */
export interface Meter {
  label: string;
  text: string;
  percent: number | null;
}

// ---------------------------------------------------------------------------------------------- overview

export type TimelineState =
  | 'running'
  | 'waiting_runner'
  | 'waiting_room'
  | 'reserved'
  | 'forecast'
  | 'no_runner_fits'
  | 'timer_ran_out'
  | 'done'
  | 'failed';

export type SpanKind = 'past' | 'running' | 'forecast';

/** A job on a slot. Minutes count from `windowStart`; the window is 360 minutes and `nowMinute` is the line of now. */
export interface TimelineSpan {
  id: string;
  jobId: string;
  label: string;
  repository: string;
  kind: SpanKind;
  state: TimelineState;
  glyph: string;
  start: number;
  /** Null for a running job (it ends at now) and for a job that waits without a forecast. */
  end: number | null;
  /** The forecast range of the end, when the end is a forecast. */
  endLo: number | null;
  endHi: number | null;
  /** The waiting part drawn light before the bar: from this minute to `start`. */
  waitFrom: number | null;
}

export interface TimelineSlot {
  id: string;
  label: string;
  spans: readonly TimelineSpan[];
}

export interface TimelineMachine {
  machineId: string;
  name: string;
  slots: readonly TimelineSlot[];
  /** The row of jobs of this machine that have no slot (the real `waiting` row). */
  waiting: TimelineSlot;
}

export interface TimelineRow {
  id: string;
  slot: string;
  job: string;
  state: string;
  start: string;
  end: string;
}

export interface Timeline {
  section: SectionHead;
  /** The label of the chart. */
  label: string;
  /** `HH:MM` of minute 0. */
  windowStart: string;
  windowMinutes: number;
  nowMinute: number;
  nowLabel: string;
  ticks: readonly { minute: number; label: string }[];
  machines: readonly TimelineMachine[];
  legend: readonly { state: TimelineState; glyph: string; word: string }[];
  legendTitle: string;
  hint: string;
  scroll: { auto: string; left: string; right: string };
  showAsTable: string;
  columns: readonly Column[];
  rows: readonly TimelineRow[];
}

export interface OverviewCard {
  machineId: string;
  title: string;
  /** The state word, only when the machine is not simply taking jobs. */
  status: string | null;
  cpu: Meter;
  memory: Meter;
  running: string;
  link: PageLink;
}

export interface NextRow {
  id: string;
  job: string;
  status: string;
  tone: Tone;
  when: string;
}

export interface OverviewPage {
  countTiles: readonly Tile[];
  savingsTiles: readonly Tile[];
  bestNext: SectionHead & { line: string; saves: string; link: PageLink };
  machines: SectionHead & {
    cards: readonly OverviewCard[];
    empty: string;
    addLink: PageLink;
  };
  nextToStart: SectionHead & {
    rows: readonly NextRow[];
    empty: string;
    link: PageLink;
  };
  routing: SectionHead & { labels: readonly string[]; empty: string; link: PageLink };
  timeline: Timeline;
}

// ---------------------------------------------------------------------------------------------- machines

/** One row of Setup > Machines: the machine, its system, its pool size as two small meters, the budget, the state. */
export interface MachineRow {
  id: string;
  name: string;
  system: string;
  /** The pool size in words: `14 GiB and 3 CPUs`. */
  pool: string;
  /** The pool size as meters (CPU and memory of the machine put into the pool). */
  poolCpu: Meter;
  poolMemory: Meter;
  budget: string;
  state: string;
  /** `Change the pool size`: opens the machine page. */
  action: PageLink;
}

export interface MachinesPage {
  section: SectionHead;
  search: string;
  chips: { label: string; chips: readonly Chip[] };
  countText: string;
  caption: string;
  columns: readonly Column[];
  rows: readonly MachineRow[];
  empty: string;
  primary: PageLink;
}

/** A block of a section of the one-machine page. */
export type Block =
  | { kind: 'facts'; rows: readonly (readonly [string, string])[] }
  | { kind: 'text'; text: string; muted: boolean }
  | { kind: 'tiles'; tiles: readonly Tile[] }
  | {
      kind: 'table';
      caption: string;
      columns: readonly Column[];
      rows: readonly (readonly string[])[];
    }
  | {
      kind: 'choice';
      label: string;
      options: readonly { label: string; help: string | null; selected: boolean }[];
    }
  | {
      kind: 'field';
      label: string;
      value: string;
      unit: string | null;
      help: string | null;
    }
  | { kind: 'switch'; label: string; on: boolean; text: string }
  | { kind: 'check'; label: string; checked: boolean; help: string | null }
  | { kind: 'button'; label: string; danger: boolean };

export interface MachineSection {
  id: string;
  title: string;
  blocks: readonly Block[];
}

export interface MachinePage {
  machineId: string;
  hint: string;
  stop: string;
  sections: readonly MachineSection[];
  saveBar: { unsaved: string; cancel: string; save: string };
}

// ---------------------------------------------------------------------------------------------- pool

export interface QueueRow {
  id: string;
  position: number;
  job: string;
  repository: string;
  runId: string;
  why: string;
  needsYou: string | null;
  start: string;
  place: string;
}

export interface RunningRow {
  id: string;
  job: string;
  place: string;
  state: string;
  tone: Tone;
  timer: string;
}

export interface RoutingRow {
  label: string;
  jobs: string;
  runners: string;
}

/** One machine as the Pool screens show it live: its state now and its slots in use (never on a Setup screen). */
export interface PoolMachineRow {
  id: string;
  name: string;
  state: string;
  slots: string;
  now: string;
  /** The one sentence that says why a machine takes no job now; null when it takes jobs. */
  why: string | null;
}

export interface PoolPage {
  tiles: readonly Tile[];
  /** The machines live: state now and slots in use. Moved here from the Setup screens (LOOK78). */
  machines: SectionHead & {
    caption: string;
    columns: readonly Column[];
    rows: readonly PoolMachineRow[];
    empty: string;
  };
  queuePlan: SectionHead & {
    caption: string;
    link: PageLink;
    columns: readonly Column[];
    rows: readonly QueueRow[];
    empty: string;
  };
  running: SectionHead & {
    caption: string;
    columns: readonly Column[];
    rows: readonly RunningRow[];
    empty: string;
  };
  routing: SectionHead & {
    caption: string;
    columns: readonly Column[];
    rows: readonly RoutingRow[];
    empty: string;
  };
}

// ---------------------------------------------------------------------------------------------- jobs

export interface JobTableRow {
  id: string;
  name: string;
  repository: string;
  runId: string;
  state: JobState;
  status: string;
  tone: Tone;
  machine: string;
  start: string;
  /** The reason it waits, the same sentence the Why button opens; null when it does not wait. */
  why: string | null;
}

export interface JobsFilter {
  id: string;
  label: string;
  options: readonly string[];
  value: string;
}

export interface JobsPage {
  section: SectionHead;
  stateChips: { label: string; chips: readonly Chip[] };
  view: {
    label: string;
    options: readonly { id: string; label: string; current: boolean }[];
  };
  search: { label: string; placeholder: string };
  filters: {
    toggle: string;
    open: string;
    close: string;
    summary: readonly string[];
    fields: readonly JobsFilter[];
  };
  countText: string;
  caption: string;
  columns: readonly Column[];
  why: string;
  rows: readonly JobTableRow[];
  footer: string;
  export: string;
}

// ---------------------------------------------------------------------------------------------- pool setup

export interface RepoRow {
  id: string;
  name: string;
  aside: string | null;
  locked: string | null;
}

export interface RepoGroup {
  id: 'needs-you' | 'using' | 'not-using';
  section: SectionHead;
  /** The header button of the pane. */
  action: { label: string; locked: string | null } | null;
  rows: readonly RepoRow[];
  empty: string;
}

export interface RepoSetupPage {
  tiles: readonly Tile[];
  note: { text: string; action: string };
  groups: readonly RepoGroup[];
  actionBar: { selected: string; add: string; primary: string; locked: string };
  githubApp: SectionHead & { facts: readonly (readonly [string, string])[] };
  switchPane: SectionHead & { text: string; button: string };
}

// ---------------------------------------------------------------------------------------------- suggestions

export interface SuggestionRow {
  id: string;
  rank: number;
  title: string;
  repository: string;
  fixLabel: string;
  fix: string;
  /** `sure`, `likely` or `a guess`. */
  sure: string;
  saves: string;
  minutes: number;
  who: string;
}

export interface SuggestionsPage {
  views: {
    label: string;
    options: readonly { id: string; label: string; current: boolean }[];
  };
  projects: { label: string; chips: readonly Chip[] };
  section: SectionHead;
  caption: string;
  columns: readonly Column[];
  rows: readonly SuggestionRow[];
  primary: string;
  empty: string;
}

// ---------------------------------------------------------------------------------------------- ux

export interface UxChoice {
  value: string;
  label: string;
}

/** Settings > UX: the layout, the theme, the graphs, the text size and the mode. */
export interface UxPage {
  layout: SectionHead & { help: string };
  theme: SectionHead & { help: string };
  graphs: { label: string; help: string; choices: readonly UxChoice[] };
  textSize: { label: string; help: string };
  mode: { label: string; help: string; choices: readonly UxChoice[] };
  /** The mark of the choice in force: a word next to a glyph. */
  current: string;
  /** The words of the two sides of a theme swatch pair. */
  sides: { dark: string; light: string };
}

// ---------------------------------------------------------------------------------------------- all pages

/** What a screen is for (LOOK78 rule 1): Setup configures, Pool watches, Overview summarises both. */
export type PageKind = 'overview' | 'setup' | 'pool' | 'analytics' | 'settings';

/** Every screen marked by what it is for. A `setup` screen holds no live job data. */
export const PAGE_KINDS: Readonly<Record<NavScreen, PageKind>> = {
  overview: 'overview',
  machines: 'setup',
  machine: 'setup',
  pool: 'pool',
  jobs: 'pool',
  repositories: 'setup',
  suggestions: 'analytics',
  'add-machine': 'setup',
  ux: 'settings',
  run: 'pool',
  runner: 'pool',
};

export interface Pages {
  /** The title and lead of each screen as the real page writes them. */
  pages: Readonly<Record<NavScreen, PageHead>>;
  overview: OverviewPage;
  machinesList: MachinesPage;
  machinePage: MachinePage;
  pool: PoolPage;
  jobsList: JobsPage;
  repoSetup: RepoSetupPage;
  suggestions: SuggestionsPage;
  ux: UxPage;
}

// ---------------------------------------------------------------------------------------------- builder

const STATE_TONE: Record<JobState, Tone> = {
  queued: 'warn',
  reserved: 'warn',
  starting: 'info',
  running: 'info',
  succeeded: 'ok',
  failed: 'problem',
  timed_out: 'problem',
  lost: 'problem',
  cancelled: 'off',
};

const FINISHED: readonly JobState[] = [
  'succeeded',
  'failed',
  'timed_out',
  'lost',
  'cancelled',
];

const STATE_GLYPH: Record<TimelineState, string> = {
  running: '▶',
  waiting_runner: '◷',
  waiting_room: '▤',
  reserved: '◆',
  forecast: '≈',
  no_runner_fits: '⊘',
  timer_ran_out: '◔',
  done: '✓',
  failed: '✕',
};

const STATE_WORD: Record<TimelineState, string> = {
  running: 'running',
  waiting_runner: 'waiting for a runner',
  waiting_room: 'waiting for room',
  reserved: 'reserved',
  forecast: 'forecast',
  no_runner_fits: 'no runner fits',
  timer_ran_out: 'timer ran out',
  done: 'done',
  failed: 'failed',
};

const NOW = 872; // 29 Nov 14:32, minutes from 29 Nov 00:00
const WINDOW_START = NOW - 180;
const WINDOW = 360;

export function buildPages(base: PagesBase, h: PagesHelpers): Pages {
  const { ui, fmt, minuteOf, clockOf } = h;
  const { machines, runners, jobs, repositories, summary } = base;
  const link = (label: string, screen: NavScreen | null): PageLink => ({ label, screen });

  const waiting = jobs.filter((j) => j.queuePosition !== null);
  const queue = [...waiting].sort((a, b) => a.queuePosition! - b.queuePosition!);
  const needsYou = (j: Job) =>
    j.state === 'queued' &&
    (j.waitReason === 'no_runner_with_labels' || j.waitReason === 'machine_drained');
  const running = jobs.filter((j) => j.state === 'running');
  const starting = jobs.filter((j) => j.state === 'starting');
  const noRunner = jobs.filter(
    (j) => j.state === 'queued' && j.waitReason === 'no_runner_with_labels',
  );
  const startMinute = (j: Job) => minuteOf(j.queuedAt) + Math.round(j.waited / 60);
  const finishMinute = (j: Job) => startMinute(j) + Math.round((j.ran ?? 0) / 60);

  // ---- sentences of the real console (screens/jobs/words.ts, screens/pool/poolWords.ts)
  const waitWords = (j: Job): string => {
    if (j.waitReason === 'no_runner_with_labels' && j.labels.length > 0)
      return `No runner has the label${j.labels.length === 1 ? '' : 's'} ${j.labels.join(', ')}. Check the repository's runs-on variable.`;
    return j.waitReason ? ui.waitReason[j.waitReason] : 'waits to be placed';
  };
  const startsAbout = (j: Job): string =>
    needsYou(j)
      ? 'Does not start by itself'
      : j.startsAt
        ? `Starts about ${j.startsAt}`
        : 'Start not known';
  const placeWords = (j: Job): string =>
    j.plan
      ? `${j.plan.machine} · ${j.plan.runner}`
      : j.machine
        ? `${j.machine} · ${runnerOf(j) ?? ''}`.replace(/ · $/, '')
        : 'none yet';
  const runnerOf = (j: Job): string | null =>
    runners.find((r) => r.jobId === j.id)?.name ?? null;
  const jobCell = (j: Job) => `${j.name} ${j.repository} #${j.runId}`;

  // ---- count tiles (screens/pool/PoolSection.tsx), the same on Overview and Pool
  const countTiles: Tile[] = [
    {
      id: 'running',
      label: 'Running',
      value: String(running.length),
      unit: null,
      note: null,
      tone: 'ok',
      link: link('Open the running jobs', 'jobs'),
    },
    {
      id: 'starting',
      label: 'Starting',
      value: String(starting.length),
      unit: null,
      note: null,
      tone: 'info',
      link: link('Open the jobs that are starting', 'jobs'),
    },
    {
      id: 'queued',
      label: 'Queued',
      value: String(waiting.length),
      unit: null,
      note: null,
      tone: 'warn',
      link: link('Open the queue plan', null),
    },
    {
      id: 'no-runner',
      label: 'No runner fits',
      value: String(noRunner.length),
      unit: null,
      note: null,
      tone: 'problem',
      link: link('Open the jobs that no runner fits', null),
    },
  ];

  // ---- suggestions (screens/insights/mock.ts holds the sample findings)
  const suggestRows: SuggestionRow[] = (
    [
      [
        'Jobs wait a median of 4 min for a slot on the linux pool',
        'octo/app',
        'Add 1 job slot to build-linux-01. The p95 wait would fall from about 9 min to about 3 min.',
        'sure',
        190,
        'your yes',
      ],
      [
        'Jobs in ci.yml have no timeout',
        'octo/api',
        'Give each job a timeout-minutes so a stuck job frees its slot.',
        'sure',
        45,
        'your yes',
      ],
      [
        'octo/app waited for its parallel limit while slots were free',
        'octo/app',
        'Raise the parallel jobs limit of octo/app from 2 to 3.',
        'likely',
        30,
        'you, in the repository',
      ],
      [
        'The Rust build cache of build-linux-02 is near its cap',
        'octo/data',
        'Wipe it when its running jobs end, or raise its cap from 50 GB to 80 GB.',
        'likely',
        22,
        'your yes',
      ],
      [
        '3 unit tests run over their limit',
        'octo/api',
        'Make the slowest tests faster or move them to the integration suite.',
        'a guess',
        12,
        'you, in the repository',
      ],
    ] as const
  ).map(([title, repository, fix, sure, minutes, who], i) => ({
    id: `s-${i + 1}`,
    rank: i + 1,
    title: `${title} (${repository})`,
    repository,
    fixLabel: 'Fix:',
    fix,
    sure,
    saves: `about ${minutes} min`,
    minutes,
    who,
  }));
  const repoChips = (['octo/app', 'octo/api', 'octo/data'] as const).map((r): Chip => ({
    id: r,
    label: r,
    count: null,
    current: false,
    cli: null,
  }));

  // ---- machine cards (Overview) and pool size cards (Setup > Machines)
  const meters = (m: Machine): { cpu: Meter; memory: Meter } => {
    if (!m.pool)
      return {
        cpu: { label: 'CPU', text: 'not known', percent: null },
        memory: { label: 'Memory', text: 'not known', percent: null },
      };
    const cpu = Math.round(((m.pool.cpus * m.load) / 100) * 10) / 10;
    const mem = Math.round(((m.pool.memoryGib * m.load) / 100) * 10) / 10;
    return {
      cpu: { label: 'CPU', text: `${cpu} of ${m.pool.cpus}`, percent: m.load },
      memory: {
        label: 'Memory',
        text: `${mem} of ${m.pool.memoryGib} GiB`,
        percent: m.load,
      },
    };
  };
  const poolSize = (m: Machine) =>
    m.pool ? `${m.pool.cpus} CPU / ${m.pool.memoryGib} GiB` : 'not set';
  const statusWord = (m: Machine): string | null =>
    m.state === 'offline' ? 'offline' : m.state === 'drained' ? 'not taking jobs' : null;

  // ---- jobs over time
  const timeline = buildTimeline();
  function buildTimeline(): Timeline {
    type Draft = TimelineSpan & { machineId: string; plan: number | null; hold: number };
    const drafts: Draft[] = [];
    const idOf = (machine: string) => machines.find((m) => m.name === machine)!.id;
    const off = (minute: number) => minute - WINDOW_START;
    for (const j of jobs) {
      const base0 = { jobId: j.id, label: j.name, repository: j.repository };
      if (FINISHED.includes(j.state) && j.machine) {
        const s = startMinute(j);
        const e = finishMinute(j);
        if (e <= WINDOW_START) continue;
        const state: TimelineState =
          j.state === 'succeeded' || j.state === 'cancelled'
            ? 'done'
            : j.state === 'timed_out'
              ? 'timer_ran_out'
              : 'failed';
        drafts.push({
          ...base0,
          id: `t-${j.id}`,
          kind: 'past',
          state,
          glyph: STATE_GLYPH[state],
          start: off(Math.max(s, WINDOW_START)),
          end: off(e),
          endLo: null,
          endHi: null,
          waitFrom: null,
          machineId: idOf(j.machine),
          plan: null,
          hold: off(e),
        });
      } else if ((j.state === 'running' || j.state === 'starting') && j.machine) {
        const s = j.state === 'starting' ? NOW - 1 : startMinute(j);
        const left = j.progress
          ? Math.round(((j.ran ?? 0) / 60) * ((100 - j.progress) / j.progress))
          : 3;
        drafts.push({
          ...base0,
          id: `t-${j.id}`,
          kind: 'running',
          state: 'running',
          glyph: STATE_GLYPH.running,
          start: off(s),
          end: null,
          endLo: null,
          endHi: null,
          waitFrom: null,
          machineId: idOf(j.machine),
          plan: null,
          hold: off(NOW + left),
        });
      } else if (j.queuePosition !== null) {
        const at = j.startsAt ? minuteOf(`29 Nov ${j.startsAt}`) : null;
        const placed = j.plan && at !== null;
        const state: TimelineState =
          j.state === 'reserved'
            ? 'reserved'
            : placed
              ? 'forecast'
              : j.waitReason === 'no_runner_with_labels'
                ? 'no_runner_fits'
                : j.waitReason === 'machine_drained'
                  ? 'waiting_runner'
                  : 'waiting_room';
        const machineName =
          j.plan?.machine ??
          (j.waitReason === 'load_over_budget'
            ? 'build-linux-02'
            : j.waitReason === 'machine_drained'
              ? 'mac-mini-01'
              : 'build-linux-01');
        const s = at ?? NOW;
        const length = j.state === 'reserved' ? 6 : 8;
        drafts.push({
          ...base0,
          id: `t-${j.id}`,
          kind: 'forecast',
          state,
          glyph: STATE_GLYPH[state],
          start: off(s),
          end: placed ? off(s + length) : null,
          endLo: placed ? off(s + length - 2) : null,
          endHi: placed ? off(s + length + 3) : null,
          waitFrom: placed ? off(NOW) : null,
          machineId: idOf(machineName),
          plan: placed ? Number(j.plan!.runner.split('-').pop()) : null,
          hold: off(s + length),
        });
      }
    }
    const out: TimelineMachine[] = machines.map((m) => {
      const mine = drafts
        .filter((d) => d.machineId === m.id)
        .sort((a, b) => a.start - b.start);
      const slotSpans: TimelineSpan[][] = Array.from({ length: m.slotsTotal }, () => []);
      const free: number[] = Array.from({ length: m.slotsTotal }, () => -1);
      const waitSpans: TimelineSpan[] = [];
      for (const d of mine) {
        const { machineId: _m, plan, hold, ...span } = d;
        const unplaced =
          span.state === 'no_runner_fits' ||
          span.state === 'waiting_room' ||
          span.state === 'waiting_runner';
        if (unplaced) {
          waitSpans.push(span);
          continue;
        }
        let i = plan !== null && (free[plan - 1] ?? 0) <= span.start ? plan - 1 : -1;
        if (i < 0) i = free.findIndex((f) => f <= span.start);
        if (i < 0) i = 0;
        slotSpans[i]!.push(span);
        free[i] = hold;
      }
      return {
        machineId: m.id,
        name: m.name,
        slots: slotSpans.map((spans, i) => ({
          id: `${m.id}:${i + 1}`,
          label: `slot ${i + 1}`,
          spans,
        })),
        waiting: { id: `${m.id}:waiting`, label: 'waiting', spans: waitSpans },
      };
    });
    const stamp = (minute: number) => `29 Nov ${clockOf(minute + WINDOW_START)}`;
    const rows: TimelineRow[] = out.flatMap((m) =>
      [...m.slots, m.waiting].flatMap((slot) =>
        slot.spans.map((s) => ({
          id: s.id,
          slot: `${m.name} ${slot.label}`,
          job: s.label,
          state: STATE_WORD[s.state],
          start: stamp(s.start),
          end:
            s.end === null
              ? s.kind === 'running'
                ? 'now'
                : 'not known'
              : s.kind === 'forecast' && s.endLo !== null && s.endHi !== null
                ? `about ${clockOf(s.endLo + WINDOW_START)} to ${clockOf(s.endHi + WINDOW_START)}`
                : stamp(s.end),
        })),
      ),
    );
    const ticks: { minute: number; label: string }[] = [];
    for (let m = Math.ceil(WINDOW_START / 60) * 60; m <= WINDOW_START + WINDOW; m += 60)
      ticks.push({ minute: m - WINDOW_START, label: clockOf(m) });
    return {
      section: {
        id: 'timeline',
        title: 'Jobs over time',
        count: null,
        hint: 'Each row is a slot of a machine. Scroll left for the past, right for the forecast.',
        cli: null,
      },
      label: 'Jobs of the pool',
      windowStart: clockOf(WINDOW_START),
      windowMinutes: WINDOW,
      nowMinute: off(NOW),
      nowLabel: `now ${clockOf(NOW)}`,
      ticks,
      machines: out,
      legendTitle: 'States',
      legend: (Object.keys(STATE_WORD) as TimelineState[]).map((state) => ({
        state,
        glyph: STATE_GLYPH[state],
        word: STATE_WORD[state],
      })),
      hint: 'Left and Right arrows scroll. Home follows now (Auto). End goes to the end of the forecast.',
      scroll: { auto: '● Auto', left: 'Scroll left', right: 'Scroll right' },
      showAsTable: 'Show as table',
      columns: [
        { id: 'slot', label: 'Slot' },
        { id: 'job', label: 'Job' },
        { id: 'state', label: 'State' },
        { id: 'start', label: 'Start' },
        { id: 'end', label: 'End or forecast' },
      ],
      rows,
    };
  }

  // ---- overview
  const nextStatus = (j: Job): { word: string; tone: Tone } =>
    j.waitReason === 'repository_parallel_limit'
      ? { word: 'Behind another job', tone: 'warn' }
      : j.waitReason === 'free_slot' || j.waitReason === 'load_over_budget'
        ? { word: 'Waiting for room', tone: 'warn' }
        : j.waitReason === 'no_runner_with_labels' || j.waitReason === 'machine_drained'
          ? { word: 'No runner fits', tone: 'problem' }
          : { word: 'Waiting', tone: 'warn' };
  const labelsInUse = [
    ...new Set(
      jobs
        .filter(
          (j) =>
            j.state === 'running' || j.state === 'starting' || j.queuePosition !== null,
        )
        .flatMap((j) => j.labels),
    ),
  ].sort();
  const top = suggestRows[0]!;

  const overview: OverviewPage = {
    countTiles,
    savingsTiles: [
      {
        id: 'minutes',
        label: 'Minutes saved today',
        value: fmt.num(summary.minutesSaved),
        unit: 'min',
        note: null,
        tone: 'time',
        link: link('Open the savings report', null),
      },
      {
        id: 'money',
        label: 'Money saved today',
        value: fmt.money(summary.savedCents),
        unit: 'estimate',
        note: 'Rates copied 2026-11-01',
        tone: 'money',
        link: link('Open the savings report', null),
      },
    ],
    bestNext: {
      id: 'best-next',
      title: 'Best next change',
      count: suggestRows.length,
      hint: null,
      cli: null,
      line: top.title,
      saves: `Saves about ${top.minutes} min a week (estimate).`,
      link: link('Open it in Analytics > Suggestions', 'suggestions'),
    },
    machines: {
      id: 'machines',
      title: 'Machines',
      count: machines.length,
      hint: null,
      cli: 'crsp machine list',
      empty: ui.empty.machines,
      addLink: link(ui.actions.addMachine, 'add-machine'),
      cards: machines.map((m) => ({
        machineId: m.id,
        title: m.pool ? `${m.name} ${poolSize(m)}` : m.name,
        status: statusWord(m),
        ...meters(m),
        running: jobs
          .filter(
            (j) =>
              (j.state === 'running' || j.state === 'starting') && j.machine === m.name,
          )
          .map((j) => j.name)
          .join(', '),
        link: link('Open in Pool > Machines', null),
      })),
    },
    nextToStart: {
      id: 'next',
      title: 'Next to start',
      count: waiting.length,
      hint: null,
      cli: 'crsp job list --state queued',
      empty: 'No job is waiting.',
      rows: queue.slice(0, 3).map((j) => ({
        id: j.id,
        job: j.name,
        status: nextStatus(j).word,
        tone: nextStatus(j).tone,
        when:
          j.startsAt && !needsYou(j) ? `starts about ${j.startsAt}` : 'start not known',
      })),
      link: link(`See the whole plan in Pool > Queue Analysis (${waiting.length})`, null),
    },
    routing: {
      id: 'routing',
      title: 'Routing labels',
      count: null,
      hint: null,
      cli: null,
      labels: labelsInUse.slice(0, 5),
      empty: 'No job carries a routing label right now.',
      link: link(`See all ${labelsInUse.length} labels in Pool > Overview`, 'pool'),
    },
    timeline,
  };

  // ---- Setup > Machines
  const takingJobs = machines.filter((m) => m.state === 'online' || m.state === 'busy');
  const machinesList: MachinesPage = {
    section: {
      id: 'machines',
      title: 'Machines',
      count: machines.length,
      hint: null,
      cli: 'crsp machine list',
    },
    search: 'Search machines',
    chips: {
      label: 'State',
      chips: [
        {
          id: 'active',
          label: 'Online',
          count: takingJobs.length,
          current: false,
          cli: null,
        },
        { id: 'draining', label: 'Finishing jobs', count: 0, current: false, cli: null },
        {
          id: 'drained',
          label: 'Not taking jobs',
          count: machines.filter((m) => m.state === 'drained').length,
          current: false,
          cli: null,
        },
      ],
    },
    countText: fmt.count(machines.length, 'machine', 'machines'),
    caption: 'Machines',
    columns: [
      { id: 'machine', label: 'Machine' },
      { id: 'system', label: 'System' },
      { id: 'pool', label: 'Pool' },
      { id: 'budget', label: 'Load budget' },
      { id: 'state', label: 'State' },
      { id: 'action', label: 'Action' },
    ],
    rows: machines.map((m) => ({
      id: m.id,
      name: m.name,
      system: m.engine
        ? `${ui.os[m.os]}, runs ${ui.os[m.engine]} containers`
        : `${m.os} ${m.arch}`,
      pool: poolSize(m),
      poolCpu: {
        label: 'CPU in the pool',
        text: m.pool ? `${m.pool.cpus} of ${m.cores} CPU` : 'not set',
        percent: m.pool ? Math.round((m.pool.cpus / m.cores) * 100) : null,
      },
      poolMemory: {
        label: 'Memory in the pool',
        text: m.pool ? `${m.pool.memoryGib} of ${m.memoryGb} GiB` : 'not set',
        percent: m.pool ? Math.round((m.pool.memoryGib / m.memoryGb) * 100) : null,
      },
      budget: `${m.memoryBudget}% memory, ${m.loadBudget}% CPU`,
      state: ui.machineState[m.state],
      action: link('Change the pool size', 'machine'),
    })),
    empty: 'No machines yet. Use Add a machine above to start.',
    primary: link(ui.actions.addMachine, 'add-machine'),
  };

  // ---- Setup > Machines > one machine
  const dm = base.machineDetail;
  const one = dm.machine;
  const sec = (id: string, title: string, blocks: Block[]): MachineSection => ({
    id,
    title,
    blocks,
  });
  const uptimeRows: (readonly string[])[] = [
    [
      '2026-11-29 13:58',
      'Now',
      'Online, took no jobs',
      'Busy: the load was over the budget',
    ],
    [
      '2026-11-29 09:12',
      '4 min 10 s',
      'Online, took no jobs',
      'Busy: the load was over the budget',
    ],
    ['2026-11-28 23:40', '12 min', 'Online, took no jobs', 'Stopped from the console'],
    ['2026-11-27 04:02', '2 min 30 s', 'Offline', 'No sign of life for 30 seconds'],
    ['2026-11-26 17:20', '41 min', 'Online, took no jobs', 'Free disk space is low'],
    ['2026-11-24 08:05', '9 min', 'Offline', 'The controller was not running'],
    ['2026-11-22 19:33', '1 h 5 min', 'Online, took no jobs', 'The mode is Paused'],
    ['2026-11-19 12:48', '3 min', 'Offline', "Its clock was ahead of the controller's"],
  ];
  const tile = (id: string, label: string, value: string, note: string): Tile => ({
    id,
    label,
    value,
    unit: '% online',
    note,
    tone: 'ok',
    link: null,
  });
  const machinePage: MachinePage = {
    machineId: one.id,
    hint: 'Running jobs finish first. Resume takes jobs again.',
    stop: ui.actions.stopNewJobs,
    sections: [
      sec('facts', 'Facts', [
        {
          kind: 'facts',
          rows: [
            ['State', ui.machineState[one.state]],
            ['Last seen', one.lastSeen],
            ['Load budget', `memory ${one.memoryBudget}%, CPU ${one.loadBudget}%`],
            ['CPU', `${one.cpu}, ${one.cores} cores`],
            ['Memory', `${one.memoryGb} GiB`],
            ['Agent', dm.agentVersion],
          ],
        },
      ]),
      sec('uptime', 'Uptime', [
        {
          kind: 'tiles',
          tiles: [
            tile('d1', 'Last 24 hours', '99.6', 'took jobs 91.2% of the time'),
            tile('d7', 'Last 7 days', '99.9', 'took jobs 96.8% of the time'),
            tile('d30', 'Last 30 days', '99.7', 'took jobs 97.5% of the time'),
          ],
        },
        {
          kind: 'text',
          text: 'While a machine takes no jobs, new jobs go to the fallback runner when one is set up. The newest 50 times of the last 30 days:',
          muted: true,
        },
        {
          kind: 'table',
          caption: 'Times this machine took no jobs',
          columns: [
            { id: 'from', label: 'From' },
            { id: 'lasted', label: 'Lasted' },
            { id: 'state', label: 'State' },
            { id: 'why', label: 'Why' },
          ],
          rows: uptimeRows,
        },
      ]),
      sec('service', 'Service', [
        {
          kind: 'text',
          text: 'Stop and start the service after the running jobs end. No running job is stopped.',
          muted: true,
        },
        { kind: 'button', label: 'Restart the service', danger: false },
      ]),
      sec('when', 'When it works', [
        {
          kind: 'facts',
          rows: [['Power', 'On mains']],
        },
        {
          kind: 'choice',
          label: 'Mode',
          options: [
            {
              label: 'Automatic',
              help: 'Takes jobs. Pauses on battery and while you have paused it from the tray.',
              selected: true,
            },
            {
              label: 'Always',
              help: 'Takes jobs on battery too. A pause from the tray still holds.',
              selected: false,
            },
            {
              label: 'Paused',
              help: 'Takes no new job. The jobs that run finish.',
              selected: false,
            },
          ],
        },
        {
          kind: 'switch',
          label: 'Pause on battery',
          on: true,
          text: 'On: Automatic takes no new job while the machine runs on battery.',
        },
        {
          kind: 'choice',
          label: 'CPU for runners',
          options: ['25%', '50%', '75%', '100%'].map((label) => ({
            label,
            help: null,
            selected: label === '100%',
          })),
        },
        {
          kind: 'text',
          text: 'The most CPU the runner processes may use. The load budget stays as it is.',
          muted: true,
        },
      ]),
      sec('backends', 'Backends', [
        { kind: 'check', label: 'docker', checked: true, help: 'Docker 27.3.1' },
        { kind: 'check', label: 'native', checked: true, help: 'Not needed on Linux' },
        { kind: 'check', label: 'vm', checked: false, help: 'Not usable here.' },
      ]),
      sec('budget', 'Budget and slots', [
        {
          kind: 'field',
          label: 'Memory budget',
          value: String(one.memoryBudget),
          unit: '%',
          help: null,
        },
        {
          kind: 'field',
          label: 'CPU budget',
          value: String(one.loadBudget),
          unit: '%',
          help: null,
        },
        {
          kind: 'field',
          label: 'Job slots',
          value: String(one.slotsTotal),
          unit: null,
          help: null,
        },
        {
          kind: 'field',
          label: 'Time to finish running jobs',
          value: '30',
          unit: ' min',
          help: 'How long running jobs may take to finish when new jobs are stopped. crsp never cuts a job.',
        },
        {
          kind: 'field',
          label: 'Gate maximum wait',
          value: '2',
          unit: ' min',
          help: 'How long a job may wait for a free slot before it starts. Never more than 2 minutes.',
        },
      ]),
      sec('disk', 'Disk', [
        {
          kind: 'field',
          label: 'Free disk to keep',
          value: '50',
          unit: ' GB',
          help: 'Under this much free space new jobs wait (disk_low). Running jobs finish.',
        },
        { kind: 'text', text: `${dm.diskFreeGb} GB free now.`, muted: true },
      ]),
      sec('pool-size', 'Pool size', [
        {
          kind: 'facts',
          rows: [
            [
              'Pool size now',
              one.pool
                ? `${one.pool.memoryGib} GiB and ${one.pool.cpus} CPUs`
                : 'not set',
            ],
            ['What the PC uses', 'Linux and its services use up to 4 GiB (p95, 7 days)'],
            ['Room for the pool', '28 GiB'],
            ['CPU budget', '6 CPUs'],
          ],
        },
        {
          kind: 'choice',
          label: 'New pool size',
          options: [
            {
              label: 'Recommended: half of the free room (14 GiB, 3 CPUs)',
              help: null,
              selected: false,
            },
            {
              label: 'Recommended: three quarters of the free room (21 GiB, 4 CPUs)',
              help: null,
              selected: false,
            },
            {
              label: 'Custom',
              help: 'Choose the memory and the CPUs yourself.',
              selected: true,
            },
          ],
        },
        {
          kind: 'field',
          label: 'Pool memory',
          value: String(one.pool?.memoryGib ?? 0),
          unit: ' GiB',
          help: 'Memory the pool may use on this machine, in GiB.',
        },
        {
          kind: 'field',
          label: 'Pool CPUs',
          value: String(one.pool?.cpus ?? 0),
          unit: null,
          help: 'CPUs the pool may use on this machine.',
        },
      ]),
      sec('remove', 'Remove crsp', [
        { kind: 'text', text: 'Choose what happens to your data.', muted: true },
        { kind: 'button', label: 'Remove crsp', danger: true },
      ]),
    ],
    saveBar: { unsaved: 'Unsaved changes', cancel: 'Cancel', save: 'Save' },
  };

  // ---- Pool > Overview
  const liveMachines: PoolMachineRow[] = machines.map((m) => ({
    id: m.id,
    name: m.name,
    state: ui.machineState[m.state],
    slots: `${m.slotsUsed} of ${m.slotsTotal}`,
    now: m.state === 'busy' ? 'Busy' : ui.machineState[m.state],
    why:
      m.state === 'busy'
        ? 'Its load is over the budget. A new job waits until the load drops.'
        : null,
  }));
  const routingRows: RoutingRow[] = labelsInUse.map((label) => {
    const names = jobs
      .filter(
        (j) =>
          (j.state === 'running' || j.state === 'starting' || j.queuePosition !== null) &&
          j.labels.includes(label),
      )
      .map((j) => j.name);
    const carriers = runners.filter((r) => r.labels.includes(label)).map((r) => r.name);
    return {
      label,
      jobs: [...new Set(names)].slice(0, 4).join(', ') || 'none',
      runners:
        carriers.length === 0
          ? 'none yet'
          : carriers.length > 3
            ? `${carriers.slice(0, 3).join(', ')} +${carriers.length - 3}`
            : carriers.join(', '),
    };
  });
  const pool: PoolPage = {
    tiles: countTiles,
    machines: {
      id: 'machines-now',
      title: 'Machines',
      count: machines.length,
      hint: null,
      cli: 'crsp machine list',
      caption: 'Machines now',
      columns: [
        { id: 'machine', label: 'Machine' },
        { id: 'state', label: 'State' },
        { id: 'slots', label: 'Slots in use' },
        { id: 'now', label: 'Now' },
      ],
      rows: liveMachines,
      empty: 'No machines yet.',
    },
    queuePlan: {
      id: 'queue-plan',
      title: 'Queue plan',
      count: queue.length,
      hint: 'In the order crsp will start them.',
      cli: 'crsp job list --state queued',
      caption: 'Execution plan',
      link: link('Open Queue Analysis', null),
      columns: [
        { id: 'n', label: '#' },
        { id: 'job', label: 'Job' },
        { id: 'why', label: 'Why it waits' },
        { id: 'start', label: 'Start' },
        { id: 'place', label: 'Machine and runner' },
      ],
      rows: queue.map((j, i) => ({
        id: j.id,
        position: i + 1,
        job: j.name,
        repository: j.repository,
        runId: `#${j.runId}`,
        why: waitWords(j),
        needsYou: needsYou(j) ? ui.shell.needsYou : null,
        start: startsAbout(j),
        place: placeWords(j),
      })),
      empty: 'Nothing is waiting. Every job has a slot.',
    },
    running: {
      id: 'running',
      title: 'Running',
      count: running.length + starting.length,
      hint: null,
      cli: 'crsp job list --state running',
      caption: 'Running jobs',
      columns: [
        { id: 'job', label: 'Job' },
        { id: 'place', label: 'Machine and runner' },
        { id: 'state', label: 'State' },
        { id: 'timer', label: 'Run timer' },
      ],
      rows: [...starting, ...running].map((j) => ({
        id: j.id,
        job: j.name,
        place: placeWords(j),
        state: ui.jobState[j.state],
        tone: STATE_TONE[j.state],
        timer: j.ran === null ? 'not yet' : fmt.duration(j.ran),
      })),
      empty: 'No jobs running. Jobs show here when a workflow runs on the pool.',
    },
    routing: {
      id: 'routing',
      title: 'Routing labels in use',
      count: routingRows.length,
      hint: null,
      cli: null,
      caption: 'Routing labels',
      columns: [
        { id: 'label', label: 'Label' },
        { id: 'jobs', label: 'Jobs' },
        { id: 'runners', label: 'Runner carrying it' },
      ],
      rows: routingRows,
      empty: 'No job carries a routing label right now.',
    },
  };

  // ---- Pool > Jobs
  const order = (j: Job): number =>
    j.queuePosition !== null
      ? j.queuePosition
      : j.state === 'starting'
        ? 100
        : j.state === 'running'
          ? 200 - startMinute(j) / 10000
          : 1000 - finishMinute(j) / 10000;
  const startWords = (j: Job): string =>
    j.queuePosition !== null
      ? startsAbout(j)
      : j.state === 'starting'
        ? 'not known'
        : j.state === 'running'
          ? `since ${clockOf(startMinute(j))}`
          : `finished ${clockOf(finishMinute(j))}`;
  const finished = jobs.filter((j) => FINISHED.includes(j.state));
  const jobsList: JobsPage = {
    section: {
      id: 'jobs',
      title: 'Jobs',
      count: jobs.length,
      hint: 'Waiting jobs first, then running, then the latest finished.',
      cli: 'crsp job list',
    },
    stateChips: {
      label: 'State',
      chips: [
        {
          id: 'all',
          label: 'All',
          count: jobs.length,
          current: true,
          cli: 'crsp job list',
        },
        {
          id: 'queued',
          label: 'Queue',
          count: waiting.length,
          current: false,
          cli: 'crsp job list --state queued',
        },
        {
          id: 'running',
          label: 'Running',
          count: running.length + starting.length,
          current: false,
          cli: 'crsp job list --state running',
        },
        {
          id: 'done',
          label: 'Done',
          count: finished.length,
          current: false,
          cli: 'crsp history',
        },
      ],
    },
    view: {
      label: 'Show runs or jobs',
      options: [
        { id: 'jobs', label: 'Jobs', current: true },
        { id: 'runs', label: 'Runs', current: false },
      ],
    },
    search: {
      label: 'Search jobs',
      placeholder: 'Search, or repo: state: runner: branch: job:',
    },
    filters: {
      toggle: 'Filters',
      open: 'Open the filters',
      close: 'Close the filters',
      summary: ['State: All', 'Last 90 days', 'Group: none'],
      fields: [
        {
          id: 'range',
          label: 'Range',
          options: ['Last 7 days', 'Last 30 days', 'Last 90 days'],
          value: 'Last 90 days',
        },
        {
          id: 'group',
          label: 'Group by',
          options: [
            'No grouping',
            'Repository',
            'Machine',
            'Runner',
            'Runner type',
            'Job type',
          ],
          value: 'No grouping',
        },
        {
          id: 'repository',
          label: 'Repository',
          options: ['All repositories', ...repositories.map((r) => r.fullName)],
          value: 'All repositories',
        },
        {
          id: 'machine',
          label: 'Machine',
          options: ['All machines', ...machines.map((m) => m.name)],
          value: 'All machines',
        },
        {
          id: 'kind',
          label: 'Runner type',
          options: ['Any', 'Persistent', 'Ephemeral'],
          value: 'Any',
        },
        {
          id: 'branch',
          label: 'Branch',
          options: ['Any branch', ...new Set(jobs.map((j) => j.branch))],
          value: 'Any branch',
        },
      ],
    },
    countText: 'One row per job',
    caption: 'All jobs',
    columns: [
      { id: 'job', label: 'Job' },
      { id: 'status', label: 'Status' },
      { id: 'machine', label: 'Machine' },
      { id: 'start', label: 'Start' },
    ],
    why: 'Why',
    rows: [...jobs]
      .sort((a, b) => order(a) - order(b))
      .map((j) => ({
        id: j.id,
        name: j.name,
        repository: j.repository,
        runId: `#${j.runId}`,
        state: j.state,
        status: ui.jobState[j.state],
        tone: STATE_TONE[j.state],
        machine: j.machine ?? '—',
        start: startWords(j),
        why: j.queuePosition !== null ? waitWords(j) : null,
      })),
    footer: `Showing ${finished.length} of ${finished.length} finished jobs in the last 90 days. Jobs are kept 90 days. crsp keeps steps for 30 days, jobs for 90 days and daily summaries for 400 days.`,
    export: 'Export CSV',
  };

  // ---- Setup > Pool setup
  const onRepos = repositories.filter((r) => r.poolOn && !r.leftInstallation);
  const broken = onRepos.filter((r) => r.variables !== 'set');
  const using = onRepos.filter((r) => r.variables === 'set');
  const notUsing = repositories.filter((r) => !r.poolOn);
  const readyRunners = runners.filter((r) => r.online);
  const busyRunners = readyRunners.filter((r) => r.jobId !== null);
  const repoRow = (r: Repository, aside: string | null): RepoRow => ({
    id: r.id,
    name: r.fullName,
    aside,
    locked: r.leftInstallation
      ? 'You need admin rights on this repository in GitHub.'
      : null,
  });
  const offline = summary.machinesTotal - summary.machinesOnline;
  const repoSetup: RepoSetupPage = {
    tiles: [
      {
        id: 'machines',
        label: 'Machines',
        value: String(summary.machinesOnline),
        unit: 'online',
        note: `${offline} offline`,
        tone: 'warn',
        link: link('Open Machines', 'machines'),
      },
      {
        id: 'runners',
        label: 'Runners',
        value: String(readyRunners.length),
        unit: 'ready',
        note: `${readyRunners.length - busyRunners.length} idle, ${busyRunners.length} busy`,
        tone: 'ok',
        link: link('Open Runners', null),
      },
      {
        id: 'app',
        label: 'GitHub App',
        value: 'Installed',
        unit: null,
        note: '1 repository missed a delivery',
        tone: 'warn',
        link: null,
      },
      {
        id: 'repositories',
        label: 'Repositories',
        value: `${onRepos.length} of ${repositories.length}`,
        unit: 'use the pool',
        note: `${broken.length} needs you`,
        tone: 'warn',
        link: null,
      },
    ],
    note: {
      text: '1 public repository is not listed: the pool serves private repositories only.',
      action: 'Open the setting',
    },
    groups: [
      {
        id: 'needs-you',
        section: {
          id: 'needs-you',
          title: 'Needs you',
          count: broken.length,
          hint: null,
          cli: null,
        },
        action: null,
        rows: broken.map((r) =>
          repoRow(r, r.variables === 'missing' ? 'missing variable' : 'wrong variable'),
        ),
        empty: 'Nothing here.',
      },
      {
        id: 'using',
        section: {
          id: 'using',
          title: 'Using the pool',
          count: using.length,
          hint: null,
          cli: 'crsp repo list --pool on',
        },
        action: { label: 'Turn off', locked: 'Tick at least one repository.' },
        rows: using.map((r) => repoRow(r, null)),
        empty:
          'No repository uses the pool yet. Tick one under Not using the pool, then press Turn on.',
      },
      {
        id: 'not-using',
        section: {
          id: 'not-using',
          title: 'Not using the pool',
          count: notUsing.length,
          hint: null,
          cli: 'crsp repo list --pool off',
        },
        action: { label: 'Turn on', locked: 'Tick at least one repository.' },
        rows: notUsing.map((r) =>
          repoRow(r, r.leftInstallation ? 'left the installation' : null),
        ),
        empty: 'Every repository uses the pool.',
      },
    ],
    actionBar: {
      selected: '0 selected',
      add: 'Add a repository',
      primary: 'Repair',
      locked: 'Tick at least one repository.',
    },
    githubApp: {
      id: 'github-app',
      title: 'GitHub App',
      count: null,
      hint: null,
      cli: null,
      facts: [
        ['App', 'installed'],
        ['Webhooks', '1 repository missed a delivery'],
        ['Owners', 'octo'],
      ],
    },
    switchPane: {
      id: 'switch',
      title: 'Switch to crsp runners',
      count: null,
      hint: null,
      cli: null,
      text: 'crsp opens one pull request on each repository with the pool on. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges.',
      button: 'Switch all to crsp runners',
    },
  };

  // ---- Analytics > Suggestions
  const suggestions: SuggestionsPage = {
    views: {
      label: 'Run insights views',
      options: [
        { id: 'do-next', label: 'Do next', current: true },
        { id: 'tests', label: 'Tests', current: false },
        { id: 'guardrails', label: 'Guardrails', current: false },
      ],
    },
    projects: {
      label: 'Project',
      chips: [
        { id: 'all', label: ui.filters.all, count: null, current: true, cli: null },
        ...repoChips,
      ],
    },
    section: {
      id: 'suggestions',
      title: 'Suggestions, best first',
      count: suggestRows.length,
      hint: 'About how many minutes a week each change saves. An estimate.',
      cli: null,
    },
    caption: 'Suggestions',
    columns: [
      { id: 'n', label: '#' },
      { id: 'change', label: 'Change' },
      { id: 'sure', label: 'Sure?' },
      { id: 'saves', label: 'Saves a week' },
      { id: 'who', label: 'Who decides' },
    ],
    rows: suggestRows,
    primary: 'Review the first change',
    empty: 'Nothing to do. crsp found no waste in the last 7 days.',
  };

  const setupLead = 'Machines, runners and sizes. Change things here.';
  const poolLead = 'What runs, what waits and why. Nothing to configure here.';
  const pages: Record<NavScreen, PageHead> = {
    overview: {
      title: 'Overview',
      lead: 'The pool at a glance. Open a card for the detail.',
      cli: null,
    },
    machines: { title: 'Setup', lead: setupLead, cli: 'crsp machine list' },
    machine: { title: one.name, lead: `${one.os} ${one.arch}`, cli: null },
    pool: { title: 'Pool', lead: poolLead, cli: null },
    jobs: { title: 'Pool', lead: poolLead, cli: 'crsp job list' },
    repositories: { title: 'Setup', lead: setupLead, cli: 'crsp repo list' },
    suggestions: {
      title: 'Analytics',
      lead: 'Changes that would make the pool faster. Ranked by the time they save.',
      cli: null,
    },
    'add-machine': { title: ui.actions.addMachine, lead: null, cli: null },
    run: {
      title: 'Run',
      lead: 'Every job of one run, each in its step. Nothing to configure here.',
      cli: null,
    },
    runner: {
      title: 'Runner',
      lead: 'The jobs of one runner, each in its step. Nothing to configure here.',
      cli: null,
    },
    ux: {
      title: 'UX',
      lead: 'The layout, the colours and the size of the text. Each choice is saved at once.',
      cli: null,
    },
  };
  const ux: UxPage = {
    layout: {
      id: 'ux-layout',
      title: 'Layout',
      count: null,
      hint: null,
      cli: null,
      help: 'How the console is arranged. The choice is saved at once.',
    },
    theme: {
      id: 'ux-theme',
      title: 'Theme',
      count: null,
      hint: null,
      cli: null,
      help: 'The colours of the console. The choice is saved at once.',
    },
    graphs: {
      label: 'Graphs',
      help: 'How charts are drawn in every theme; bars keep their blocks. The choice is saved at once.',
      choices: [
        { value: 'blocks', label: 'Blocks' },
        { value: 'dotted', label: 'Dots' },
      ],
    },
    textSize: {
      label: 'Text size',
      help: 'How big the text is, in percent of the standard size. The choice is saved at once.',
    },
    mode: {
      label: 'Mode',
      help: 'System follows your device. The choice is saved at once.',
      choices: [
        { value: 'system', label: 'System' },
        { value: 'dark', label: 'Dark' },
        { value: 'light', label: 'Light' },
      ],
    },
    current: 'Current',
    sides: { dark: 'Dark', light: 'Light' },
  };

  return {
    pages,
    overview,
    machinesList,
    machinePage,
    pool,
    jobsList,
    repoSetup,
    suggestions,
    ux,
  };
}
