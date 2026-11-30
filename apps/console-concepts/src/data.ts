// The one data and words layer of the ten console concepts (LOOK76). A concept holds no copy of its own:
// every word it shows, and every number, comes from here. The pool below is fixed, realistic and consistent:
// the summary, the runners and the queue are all derived from the machines and the jobs.
// The words follow the real console (docs/design-system/v4/content.md and apps/controller-console/src screens).

import { buildPages } from './pages.ts';
import type { Pages, PagesBase } from './pages.ts';
import { bigSource, buildBody, slotId } from './graphBuild.ts';
import type { GraphSource, SrcJob } from './graphBuild.ts';
import type {
  GateId,
  GateInfo,
  GateKey,
  GraphEvent,
  GraphJobState,
  GraphMachineState,
  GraphReason,
  GraphResult,
  PoolGraph,
  ReasonInfo,
  RunnerSize,
  RunnerState,
} from './graphTypes.ts';

export type * from './pages.ts';
export type * from './graphTypes.ts';

// ---------------------------------------------------------------------------------------------- types

export type OsKind = 'linux' | 'windows' | 'macos';
export type MachineState = 'online' | 'busy' | 'drained' | 'offline';
export type JobState =
  | 'queued'
  | 'reserved'
  | 'starting'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'timed_out'
  | 'lost'
  | 'cancelled';
export type WaitReason =
  | 'free_slot'
  | 'load_over_budget'
  | 'no_runner_with_labels'
  | 'repository_parallel_limit'
  | 'machine_drained'
  | 'reserved';
export type RunnerBackend = 'docker' | 'native' | 'vm';
export type Severity = 'problem' | 'needs-you' | 'note';
export type Priority = 'high' | 'normal' | 'low';
export type VariableState = 'set' | 'missing' | 'differs';
export type WizardStateId = 'first-run' | 'running' | 'done' | 'failed';
export type SystemChoice = OsKind;

export interface PoolSummary {
  machinesOnline: number;
  machinesTotal: number;
  slotsBusy: number;
  slotsTotal: number;
  queueLength: number;
  jobsToday: number;
  minutesSaved: number;
  /** Money saved, in cents. */
  savedCents: number;
}

export interface Machine {
  id: string;
  name: string;
  os: OsKind;
  /** `amd64` or `arm64`, as the real System column says it. */
  arch: string;
  /** The OS of the container engine when it differs from the machine (Windows running Linux containers). */
  engine: OsKind | null;
  cpu: string;
  cores: number;
  memoryGb: number;
  /** What the pool may use of the machine; null when the pool size is not set. */
  pool: { cpus: number; memoryGib: number } | null;
  /** Memory budget in percent (the real list shows memory and CPU budgets apart). */
  memoryBudget: number;
  /** Load now, in percent. */
  load: number;
  /** The load budget, in percent. A machine over it takes no new job. */
  loadBudget: number;
  overBudget: boolean;
  slotsUsed: number;
  slotsTotal: number;
  state: MachineState;
  /** Full stamp of the last time the controller heard from the agent. */
  lastSeen: string;
}

export interface Runner {
  id: string;
  name: string;
  machineId: string;
  os: OsKind;
  backend: RunnerBackend;
  labels: readonly string[];
  persistence: 'persistent' | 'ephemeral';
  /** Id of the job it runs now, or null. */
  jobId: string | null;
  /** Age in seconds. */
  ageSeconds: number;
  online: boolean;
}

export interface Job {
  id: string;
  repository: string;
  workflow: string;
  name: string;
  state: JobState;
  /** Machine name, or null for a job still queued. */
  machine: string | null;
  /** The run the job belongs to. */
  runId: number;
  /** The routing labels the job asks for. */
  labels: readonly string[];
  /** Place in the queue (1 is next), or null when the job is not waiting. */
  queuePosition: number | null;
  /** Machine and runner the plan puts a waiting job on, or null (`none yet`). */
  plan: { machine: string; runner: string } | null;
  /** The forecast start as `HH:MM`, or null when crsp does not know. */
  startsAt: string | null;
  /** Seconds waited for a runner. */
  waited: number;
  /** Seconds ran so far or in all; null for a queued job. */
  ran: number | null;
  /** 0 to 100, for a running job. */
  progress: number | null;
  waitReason: WaitReason | null;
  /** Short date and time the job was queued. */
  queuedAt: string;
  branch: string;
}

export interface Repository {
  id: string;
  fullName: string;
  poolOn: boolean;
  /** The repository left the App installation; it cannot be ticked. */
  leftInstallation: boolean;
  labels: readonly string[];
  /** Parallel limit, or null for no limit. */
  parallelLimit: number | null;
  priority: Priority;
  variables: VariableState;
  jobsToday: number;
  /** Median wait and median run in seconds. */
  medianWait: number;
  medianRun: number;
}

export interface Cache {
  id: string;
  name: string;
  sizeGb: number;
  /** Cap in GB, or null for no cap. */
  capGb: number | null;
  lastWiped: string | null;
}

export interface DoctorFinding {
  id: string;
  severity: Severity;
  title: string;
  text: string;
  fix: string;
  /** Machine id, repository id or null for the whole pool. */
  scope: string | null;
}

export interface NeedsYouItem {
  id: string;
  text: string;
  action: string;
  /** The screen the action opens. */
  screen: NavScreen;
}

export interface MachineDetail {
  machine: Machine;
  osVersion: string;
  diskGb: number;
  diskFreeGb: number;
  agentVersion: string;
  uptime: string;
  runners: readonly Runner[];
  recentJobs: readonly Job[];
  caches: readonly Cache[];
  findings: readonly DoctorFinding[];
}

export interface WizardStep {
  id: 'system' | 'how' | 'review' | 'joining' | 'done';
  name: string;
  /** What the step asks or shows, one line. */
  line: string;
}

export interface WizardProgress {
  name: string;
  status: 'done' | 'active' | 'later' | 'failed';
}

export interface WizardState {
  id: WizardStateId;
  label: string;
  /** Index into `steps` of the step that is current. */
  current: number;
  /** One line of what happens. */
  line: string;
  primary: string;
  /** Present while work can be stopped. */
  stop: string | null;
  /** The three live progress steps of a join. */
  progress: readonly WizardProgress[];
}

export interface WizardData {
  steps: readonly WizardStep[];
  systems: readonly { id: SystemChoice; label: string }[];
  methods: readonly { id: 'copy' | 'ssh' | 'download'; label: string }[];
  /** The join command per system. It carries a one-time code. */
  joinCommand: Record<SystemChoice, string>;
  oneTimeCode: string;
  codeLine: string;
  states: Record<WizardStateId, WizardState>;
}

/** The screens the prototypes draw (the same ids as `SCREEN_IDS` in screens.ts). */
export type NavScreen =
  | 'overview'
  | 'machines'
  | 'machine'
  | 'pool'
  | 'jobs'
  | 'repositories'
  | 'suggestions'
  | 'add-machine'
  | 'ux'
  | 'run'
  | 'runner';

/** A sub-page of an area, as the real second menu row lists it (Setup and Pool only). */
export interface NavSub {
  id: string;
  label: string;
  /** The real path in apps/controller-console. */
  path: string;
  /** The prototype screen that shows this page, or null when the prototype has no such page. */
  screen: NavScreen | null;
  /** A read-only `crsp` command that reads the same thing; null when the command line has none. */
  cli: string | null;
}

/** One of the seven areas of the real top menu, in the real order. */
export interface NavArea {
  id: string;
  label: string;
  path: string;
  /** The real top menu matches this area by exact path only (Overview, `/`). */
  end: boolean;
  /** The prototype screen that shows the area page itself, or null. */
  screen: NavScreen | null;
  /** The label of the second row (`Pool sections`); empty for an area without one. */
  subLabel: string;
  /** The sub-pages in the real order; empty for an area without a second row. */
  sub: readonly NavSub[];
  /** A read-only `crsp` command that reads the same thing; null when the command line has none. */
  cli: string | null;
}

/** One step of the breadcrumb the real page shows. A step without a path is the page itself. */
export interface NavCrumb {
  label: string;
  path: string | null;
}

/** Where a prototype screen lives in the real console. */
export interface NavPlace {
  /** `NavArea.id`. */
  area: string;
  /** `NavSub.id`, or null when the page is an area page. */
  sub: string | null;
  /** The real route, with `:id` for the one machine. */
  realPath: string;
  /** The breadcrumb the real page shows (empty when the real page shows none). */
  trail: readonly NavCrumb[];
}

/** One hint of the key-hint bar at the foot of the real window. */
export interface NavKey {
  key: string;
  label: string;
}

/** One entry of the command palette (Ctrl+K). `hint` is the group word the real palette shows at the right. */
export interface NavCommand {
  id: string;
  label: string;
  hint: string;
  /** The real route. */
  realPath: string;
  /** The prototype screen it opens, or null (shown, inert). */
  screen: NavScreen | null;
}

export interface DemoNav {
  areas: readonly NavArea[];
  /** The key-hint bar of the real window: `/ search`, `Enter open`, `? keys`, `j / k Move`. */
  keys: readonly NavKey[];
  /** The command palette entries: the areas, then the commands. */
  commands: readonly NavCommand[];
  places: Readonly<Record<NavScreen, NavPlace>>;
  /** The signed-in user the header shows. */
  user: { login: string; role: string };
}

/** A layout of round three: a slug, a name, a one-line description. Its default theme lives in `layouts/<slug>/theme.ts`. */
export interface LayoutDef {
  slug: string;
  name: string;
  description: string;
}

export interface DemoData extends Pages {
  /** The layouts, in gallery order (the registry in layouts/registry.ts counts them). */
  layouts: readonly LayoutDef[];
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
  /** The date and time of the data, as the console shows them. */
  asOf: string;
  /** The pool as a graph (LOOK77), derived from the machines, runners, repositories and jobs above. */
  graph: PoolGraph;
}

// ---------------------------------------------------------------------------------------------- helpers

/** Short words for a duration, seconds kept, never negative (content.md, Dates, times and numbers). */
export function duration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
  if (m > 0) return r > 0 ? `${m} min ${r} s` : `${m} min`;
  return `${r} s`;
}

/** A count with its noun: "1 job", "3 jobs". */
export function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Money from cents, with the dollar sign. */
export function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** A number with a space for thousands. */
export function num(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function percent(n: number): string {
  return `${n}%`;
}

/** A size in GB with one decimal. */
export function gb(n: number): string {
  return `${n.toFixed(1)} GB`;
}

export const fmt = { duration, count, money, num, percent, gb };

// ---------------------------------------------------------------------------------------------- words

export const ui = {
  product: 'crsp',
  asOfLabel: 'Data as of',
  /** The real header, menu and breadcrumb words (apps/controller-console Shell.tsx, packages/ui Shell.tsx). */
  shell: {
    product: 'CI Runners Shared Pool',
    areas: 'Areas',
    setupSections: 'Setup sections',
    poolSections: 'Pool sections',
    youAreHere: 'You are here',
    menuHere: 'Menu',
    menuClose: 'Close the menu',
    commands: 'Commands',
    paletteHint: 'Ctrl+K',
    live: 'live updates',
    notBuilt: 'not in the prototype',
    keys: 'Keys',
    cli: 'Command line',
    commandsTitle: 'Commands',
    commandsSearch: 'Search areas, items and commands',
    commandsEmpty: 'Nothing matches. Clear the search to see every area.',
    needsYou: 'Needs you',
    machinesOnline: ['machine online', 'machines online'],
    of: 'of',
    placeSeparator: '>',
    realPage: 'Real page',
  },
  /** The short name of each screen: the review bar, the gallery and the document title. */
  screens: {
    overview: 'Overview',
    machines: 'Machines',
    machine: 'Machine',
    pool: 'Pool',
    jobs: 'Jobs',
    repositories: 'Pool setup',
    suggestions: 'Suggestions',
    'add-machine': 'Add a machine',
    ux: 'UX',
    run: 'Run',
    runner: 'Runner',
  } satisfies Record<NavScreen, string>,
  sections: {
    pool: 'The pool',
    needsYou: 'Needs you',
    nextToStart: 'Next to start',
    running: 'Running now',
    machines: 'Machines',
    savings: 'Saved so far today',
    specs: 'Specs',
    runners: 'Runners',
    recentJobs: 'Recent jobs',
    caches: 'Caches',
    doctor: 'Doctor',
    load: 'Load',
  },
  tiles: {
    machinesOnline: 'Machines online',
    slotsBusy: 'Slots busy',
    queue: 'Queued',
    jobsToday: 'Jobs today',
    minutesSaved: 'Minutes saved',
    moneySaved: 'Money saved',
  },
  columns: {
    machine: 'Machine',
    system: 'System',
    cpu: 'CPU',
    memory: 'Memory',
    load: 'Load',
    loadBudget: 'Load budget',
    slots: 'Slots',
    state: 'State',
    lastSeen: 'Last seen',
    runner: 'Runner',
    backend: 'Backend',
    labels: 'Labels',
    kind: 'Kind',
    currentJob: 'Current job',
    age: 'Age',
    job: 'Job',
    workflow: 'Workflow',
    repository: 'Repository',
    status: 'Status',
    waited: 'Waited',
    ran: 'Took',
    progress: 'Progress',
    why: 'Why',
    queued: 'Queued',
    branch: 'Branch',
    pool: 'Pool',
    parallelLimit: 'Parallel limit',
    priority: 'Priority',
    variables: 'Variables',
    medianWait: 'Median wait',
    medianRun: 'Median run',
    jobsToday: 'Jobs today',
    cache: 'Cache',
    size: 'Size',
    lastWiped: 'Last wiped',
  },
  facts: {
    cpu: 'CPU',
    cores: 'Cores',
    memory: 'Memory',
    disk: 'Disk',
    diskFree: 'Free disk',
    os: 'System',
    agent: 'Agent version',
    uptime: 'Up for',
    lastSeen: 'Last seen',
    load: 'Load now',
    loadBudget: 'Load budget',
    slots: 'Slots in use',
  },
  os: { linux: 'Linux', windows: 'Windows', macos: 'macOS' } satisfies Record<
    OsKind,
    string
  >,
  machineState: {
    online: 'Taking jobs',
    busy: 'Busy',
    drained: 'Not taking jobs',
    offline: 'Offline',
  } satisfies Record<MachineState, string>,
  overBudget: 'over its load budget',
  /** The status words of the real console (apps/controller-console screens/jobs/words.ts). */
  jobState: {
    queued: 'waiting',
    reserved: 'Reserved',
    starting: 'starting',
    running: 'running',
    succeeded: 'success',
    failed: 'failure',
    timed_out: 'timed out',
    lost: 'lost',
    cancelled: 'cancelled',
  } satisfies Record<JobState, string>,
  waitReason: {
    free_slot: 'waits for a free slot',
    load_over_budget: 'waits until the machine load is under its budget',
    no_runner_with_labels: 'waits for a runner with its labels',
    repository_parallel_limit: "waits for the repository's parallel limit",
    machine_drained: 'waits because its machine is not taking jobs',
    reserved: 'is reserved: the machine keeps room free for it',
  } satisfies Record<WaitReason, string>,
  waitShort: {
    free_slot: 'waits for a slot',
    load_over_budget: 'machine load too high',
    no_runner_with_labels: 'no runner with its labels',
    repository_parallel_limit: 'repository limit',
    machine_drained: 'machine not taking jobs',
    reserved: 'reserved',
  } satisfies Record<WaitReason, string>,
  noMachine: 'not placed yet',
  persistence: { persistent: 'Persistent', ephemeral: 'Ephemeral' },
  idle: 'idle',
  backend: {
    docker: 'Container',
    native: 'Native',
    vm: 'Virtual machine',
  } satisfies Record<RunnerBackend, string>,
  priority: { high: 'High', normal: 'Normal', low: 'Low' } satisfies Record<
    Priority,
    string
  >,
  variables: {
    set: 'Set',
    missing: 'Not set',
    differs: 'Differs from the pool',
  } satisfies Record<VariableState, string>,
  poolOn: 'On',
  poolOff: 'Off',
  noLimit: 'no limit',
  severity: {
    problem: 'Problem',
    'needs-you': 'Needs you',
    note: 'Note',
  } satisfies Record<Severity, string>,
  noCap: 'no cap',
  never: 'never',
  actions: {
    open: 'Open',
    addMachine: 'Add a machine',
    stopNewJobs: 'Stop new jobs',
    resume: 'Resume',
    turnOn: 'Turn on',
    turnOff: 'Turn off',
    tryAgain: 'Try again',
    refresh: 'Refresh',
    wipe: 'Wipe',
    rebuild: 'Rebuild',
    copy: 'Copy',
    back: 'Back',
    next: 'Next',
    stop: 'Stop',
    startAgain: 'Start again',
    runChecks: 'Run checks again',
    seeAll: 'See all',
    why: 'Why',
    sort: 'Sort',
    search: 'Search',
    clear: 'Clear',
  },
  hints: {
    stopNewJobs: 'Running jobs finish first. Resume takes jobs again.',
    machinesIntro: 'Every machine in the pool, and what it can take.',
    jobsIntro: 'The latest jobs of every repository, newest first.',
    repositoriesIntro: 'Which repositories use the pool, and how.',
    nextToStart: 'The jobs that start next, and what they wait for.',
  },
  filters: {
    all: 'All',
    state: 'State',
    repository: 'Repository',
    machine: 'Machine',
    searchLabel: 'Search jobs',
    searchPlaceholder: 'Job, workflow or repository',
  },
  empty: {
    machines:
      'No machine is in the pool yet. Add a machine so jobs have somewhere to run.',
    jobs: 'No jobs yet. A job shows here once a repository with the pool on queues one.',
    repositories: 'No repository uses the pool yet. Turn one on to send its jobs here.',
    runners: 'No runners yet. Runners show here when a machine has been added.',
    caches: 'No caches yet. Caches show here when a runner has been added.',
    findings: 'The doctor found nothing to fix.',
    needsYou: 'Nothing needs you.',
    queue: 'No job is waiting.',
  },
  busy: {
    loading: 'Loading the overview',
    stopping: 'Stopping new jobs',
    wiping: 'Wiping',
    joining: 'Waiting for the agent',
  },
  wizardWords: {
    oneTimeCode: 'One-time join code',
    command: 'Command',
    system: 'System',
    how: 'How to join',
    nothingChanged: 'Nothing has changed yet.',
    steps: 'Steps',
    live: 'Live progress',
    stateLabel: 'Shown as',
  },
  graph: {
    /** The gallery group of the five map concepts. */
    groupTitle: 'Pool map',
    title: 'The pool as a map',
    supply: 'Supply tree: what you own',
    demand: 'Demand tree: what asks for work',
    gatesTitle: 'Gates: where a job waits',
    gateColumns: { gate: 'Gate', jobs: 'Jobs stopped here', reason: 'Reason' },
    gateWord: 'Gate',
    noJobs: 'none',
    nodeKind: {
      pool: 'Pool',
      system: 'System',
      machine: 'Machine',
      backend: 'Backend',
      runner: 'Runner',
      slot: 'Slot',
      label: 'Label',
      repository: 'Repository',
      workflow: 'Workflow',
      run: 'Run',
      job: 'Job',
    },
    edgeKind: {
      contains: 'contains',
      carries: 'carries',
      wants: 'wants',
      holds: 'holds',
      needs: 'needs',
      ticket: 'ticket',
    },
    gates: {
      labels: { name: 'Labels', passes: 'one runner carries every label of the job' },
      machine: {
        name: 'Machine',
        passes: 'the machine is online, taking jobs and of the job’s system',
      },
      room: { name: 'Room', passes: 'the job fits the pool size, under the load budget' },
      reservation: { name: 'Reservation', passes: 'no bigger job holds the room' },
      queue_order: {
        name: 'Queue order',
        passes: 'its turn by priority and fair share, under the parallel limit',
      },
      slot: { name: 'Slot', passes: 'a free slot of the job’s kind' },
      runner: {
        name: 'Runner',
        passes: 'the smallest runner that holds the job starts it',
      },
    } satisfies Record<GateKey, { name: string; passes: string }>,
    reasons: {
      no_runner_with_labels: {
        short: 'no runner with its labels',
        long: 'waits for a runner with its labels',
      },
      machine_drained: {
        short: 'machine not taking jobs',
        long: 'waits because its machine is not taking jobs',
      },
      paused: { short: 'machine paused', long: 'waits because its machine is paused' },
      on_battery: {
        short: 'machine on battery',
        long: 'waits because its machine is on battery',
      },
      load_over_budget: {
        short: 'machine load too high',
        long: 'waits until the machine load is under its budget',
      },
      load_not_measured: {
        short: 'load not measured',
        long: 'waits until the machine load is measured',
      },
      over_memory: {
        short: 'over memory',
        long: 'waits for memory to be free on its machine',
      },
      reserved: {
        short: 'reserved',
        long: 'is reserved: the machine keeps room free for it',
      },
      repository_parallel_limit: {
        short: 'repository limit',
        long: 'waits for the repository’s parallel limit',
      },
      free_slot: { short: 'waits for a slot', long: 'waits for a free slot' },
      starting: { short: 'starting', long: 'is starting: its runner is coming up' },
    } satisfies Record<GraphReason, { short: string; long: string }>,
    /** A label that jobs want and no runner carries. */
    looseLabel: 'no runner carries it',
    carriedBy: 'carried by',
    wantedBy: 'wanted by',
    machineState: {
      online: 'Taking jobs',
      busy: 'Busy',
      drained: 'Not taking jobs',
      offline: 'Offline',
      paused: 'Paused',
    } satisfies Record<GraphMachineState, string>,
    battery: 'on battery',
    runnerState: {
      idle: 'idle',
      busy: 'busy',
      starting: 'starting',
      offline: 'offline',
      failed: 'failed',
    } satisfies Record<RunnerState, string>,
    jobState: {
      absent: 'not queued yet',
      queued: 'waiting',
      starting: 'starting',
      running: 'running',
      done: 'finished',
    } satisfies Record<GraphJobState, string>,
    result: {
      success: 'success',
      failure: 'failure',
      cancelled: 'cancelled',
      timed_out: 'timed out',
      lost: 'lost',
    } satisfies Record<GraphResult, string>,
    slot: {
      free: 'free',
      heldBy: 'held by',
      kind: { ci: 'CI', light: 'light', heavy: 'heavy' },
    },
    size: {
      small: 'small',
      medium: 'medium',
      large: 'large',
      xl: 'xl',
    } satisfies Record<RunnerSize, string>,
    isolation: {
      container: 'container',
      vm: 'virtual machine',
      microvm: 'micro virtual machine',
      persistent: 'persistent',
    },
    routing: { crsp: 'crsp', hosted: 'hosted', waiting: 'waiting' },
    facts: {
      poolSize: 'Pool size',
      load: 'Load',
      budget: 'Load budget',
      place: 'Place in line',
      tickets: 'Tickets',
      target: 'Target system',
      slots: 'Slots',
      runners: 'Runners',
      labels: 'Labels',
    },
    view: { label: 'View', map: 'Map', tree: 'Tree', table: 'Table' },
    live: {
      pause: 'Pause',
      resume: 'Resume',
      paused: 'PAUSED',
      held: 'events waiting',
      saved: 'Saved today',
    },
    pane: {
      title: 'Details',
      open: 'Open',
      close: 'Close',
      pick: 'Pick a node',
      youAreHere: 'You are here',
    },
    search: {
      label: 'Find a node',
      placeholder: 'machine build-linux-01',
      none: 'No such node',
    },
    fold: {
      folded: 'Folded',
      open: 'Open',
      by: 'Fold by',
      system: 'System',
      size: 'Size',
      repository: 'Repository',
      machines: 'machines',
      jobs: 'jobs',
      worst: 'worst state',
      overBudget: 'over budget',
    },
    wire: { jobsTo: 'jobs to' },
  },
  /**
   * The Step board (LOOK78, `src/parts/StepBoard`): six steps in plain words, the one-line update of a job and the
   * status line of a board. A function here composes a sentence from numbers and names the code gives it.
   */
  steps: {
    title: 'Where the jobs are',
    view: { label: 'View', board: 'Board', tree: 'Tree', table: 'Table' },
    names: {
      queued: 'Queued',
      finding: 'Finding a runner',
      room: 'Waiting for room',
      starting: 'Starting',
      running: 'Running',
      finished: 'Finished',
    },
    /** What each step stands for, for a title or a tooltip. */
    hints: {
      queued: 'The job has just arrived.',
      finding: 'crsp looks for a runner with the labels, on a machine that takes jobs.',
      room: 'The job waits for room on the machine, for its turn and for a free slot.',
      starting: 'The runner is coming up.',
      running: 'The job is running.',
      finished: 'The job is over.',
    },
    columns: { run: 'Run', step: 'Step', update: 'Latest update', job: 'Job' },
    lane: { unassigned: 'Not on a runner yet' },
    /** A tag for a run number: `#4118`. */
    runTag: (n: number) => `#${n}`,
    openRun: 'Open the run board',
    openRunner: 'Open the runner board',
    pane: { step: 'Step', gate: 'Gate', reason: 'Why', where: 'Where', run: 'Run' },
    more: (n: number) => `+${n}`,
    jobs: (n: number) => `${n} ${n === 1 ? 'job' : 'jobs'}`,
    update: {
      joined: 'joined the queue',
      waits: (reason: string, machine: string | null, place: number | null) =>
        `${reason}${machine ? ` on ${machine}` : ''}${place ? `, place ${place}` : ''}`,
      starting: (machine: string, slot: number | null) =>
        `starting on ${machine}${slot ? ` slot ${slot}` : ''}`,
      running: (time: string, machine: string, slot: number | null) =>
        `running ${time} on ${machine}${slot ? ` slot ${slot}` : ''}`,
      finished: {
        success: (time: string) => `succeeded after ${time}`,
        failure: (time: string) => `failed after ${time}`,
        cancelled: (time: string) => `cancelled after ${time}`,
        timed_out: (time: string) => `timed out after ${time}`,
        lost: (time: string) => `lost after ${time}`,
      },
    },
    status: {
      run: (
        n: number,
        repo: string,
        done: number,
        total: number,
        running: number,
        waiting: number,
      ) =>
        `Run ${n} on ${repo}: ${done} of ${total} jobs finished, ${running} running, ${waiting} waiting`,
      lane: (name: string, running: number, waiting: number, done: number) =>
        `${name}: ${running} running, ${waiting} waiting, ${done} finished`,
    },
  },
  review: {
    bar: 'Review bar',
    gallery: 'Gallery',
    previous: 'Previous layout',
    next: 'Next layout',
    screens: 'Screens',
    dark: 'Dark',
    light: 'Light',
    themeSwitch: 'Theme',
    skip: 'Skip to the screen',
    title: 'Console layouts (review)',
    /** `{count}` is the number of layouts in the registry; the shell writes it in. */
    lead: 'One data layer, {count} layouts, twelve themes. Same pool, same words as the real console, nine screens each. Choose a layout, a theme and a mode in Settings, UX.',
    keys: 'Keys: [ and ] change layout, G gallery, 1 to 9 screens, M dark or light.',
    open: 'Open',
    range: {
      'look only': 'Look only',
      'look and layout': 'Look and layout',
      free: 'Free',
    },
    baseline: 'Plain baseline with the real menu',
    placesTitle: 'The nine screens and their real pages',
    bet: 'The bet',
    rangeLabel: 'Range',
    notFound: 'There is no such layout.',
    loading: 'Loading the layout',
    layoutLabel: 'Layout',
    designBy: 'Design',
    codeBy: 'Code',
    /** `console` is the design marker of the shipped console: nobody designed it for this review, it is what ships. */
    models: { fable: 'Fable 5.2', sonnet: 'Sonnet 5.5', console: 'Shipped console' },
    themeLabel: 'Theme',
    modeLabel: 'Mode',
    layouts: 'Layouts',
    groups: {
      approved: 'Approved: the console today',
      kept: 'Selected: kept from rounds one and two',
      redesigned: 'Selected: redesigned in round three',
      new: 'Selected: new in round three',
    },
    layoutsLead:
      '{count} layouts, each with its own colours and the twelve console themes. Choose a layout, a theme and a mode in Settings, UX.',
    themeDefaultSuffix: '(Default)',
    menu: 'Review',
    system: 'System',
  },
  /** Words only the Blueprint layout needs (LOOK79): the names of controls that are drawn as glyphs. */
  blueprint: {
    saving: 'Saving',
    smaller: 'Smaller text',
    larger: 'Larger text',
    index: 'Sheet index',
    /** The status of a join step, for assistive technology next to its glyph. */
    progress: {
      done: 'Done',
      active: 'Working',
      later: 'Waiting',
      failed: 'Failed',
    },
  },
  /** Words of the Broadsheet layout (LOOK79) that no shared key holds. */
  broadsheet: {
    saving: 'Saving',
    smaller: 'Smaller text',
    larger: 'Larger text',
    contents: 'Contents',
    pages: 'Pages',
  },
};

export type Ui = typeof ui;

// ---------------------------------------------------------------------------------------------- machines

const machines: readonly Machine[] = [
  {
    id: 'm-linux-1',
    name: 'build-linux-01',
    os: 'linux',
    arch: 'amd64',
    engine: null,
    cpu: 'AMD Ryzen 9 7950X',
    cores: 16,
    memoryGb: 64,
    pool: { cpus: 8, memoryGib: 24 },
    memoryBudget: 80,
    load: 62,
    loadBudget: 80,
    overBudget: false,
    slotsUsed: 4,
    slotsTotal: 6,
    state: 'busy',
    lastSeen: '2026-11-29 14:31:55',
  },
  {
    id: 'm-linux-2',
    name: 'build-linux-02',
    os: 'linux',
    arch: 'amd64',
    engine: null,
    cpu: 'Intel Xeon E-2388G',
    cores: 8,
    memoryGb: 32,
    pool: { cpus: 6, memoryGib: 20 },
    memoryBudget: 75,
    load: 91,
    loadBudget: 75,
    overBudget: true,
    slotsUsed: 4,
    slotsTotal: 4,
    state: 'busy',
    lastSeen: '2026-11-29 14:31:58',
  },
  {
    id: 'm-win-1',
    name: 'win-build-01',
    os: 'windows',
    arch: 'amd64',
    engine: 'linux',
    cpu: 'Intel Core i7-13700',
    cores: 16,
    memoryGb: 32,
    pool: { cpus: 6, memoryGib: 16 },
    memoryBudget: 80,
    load: 35,
    loadBudget: 80,
    overBudget: false,
    slotsUsed: 1,
    slotsTotal: 3,
    state: 'online',
    lastSeen: '2026-11-29 14:31:57',
  },
  {
    id: 'm-mac-1',
    name: 'mac-mini-01',
    os: 'macos',
    arch: 'arm64',
    engine: null,
    cpu: 'Apple M2 Pro',
    cores: 10,
    memoryGb: 16,
    pool: null,
    memoryBudget: 70,
    load: 12,
    loadBudget: 70,
    overBudget: false,
    slotsUsed: 0,
    slotsTotal: 2,
    state: 'drained',
    lastSeen: '2026-11-29 14:31:50',
  },
  {
    id: 'm-linux-3',
    name: 'build-linux-03',
    os: 'linux',
    arch: 'amd64',
    engine: null,
    cpu: 'AMD Ryzen 7 5800X',
    cores: 8,
    memoryGb: 32,
    pool: { cpus: 4, memoryGib: 12 },
    memoryBudget: 80,
    load: 0,
    loadBudget: 80,
    overBudget: false,
    slotsUsed: 0,
    slotsTotal: 4,
    state: 'offline',
    lastSeen: '2026-11-28 22:14:06',
  },
];

const machineById = (id: string): Machine => machines.find((m) => m.id === id)!;

// ---------------------------------------------------------------------------------------------- jobs

/** The minute of a stamp like `29 Nov 14:12`, counted from 29 Nov 00:00 (28 Nov is negative). */
export function minuteOf(stamp: string): number {
  const m = /^(\d+) Nov (\d+):(\d+)$/.exec(stamp);
  if (!m) return 0;
  return (Number(m[1]) - 29) * 1440 + Number(m[2]) * 60 + Number(m[3]);
}

/** `HH:MM` of a minute counted from 29 Nov 00:00. */
export function clockOf(minute: number): string {
  const t = ((minute % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

// [repository, workflow, job, branch, state, machine id, waited s, ran s, progress, wait reason, queued at, extra]
// `extra`: labels it asks for, the machine id and runner number the plan puts it on, the forecast start.
type JobExtra = { l?: readonly string[]; plan?: readonly [string, number]; at?: string };
type JobRow = readonly [
  string,
  string,
  string,
  string,
  JobState,
  string | null,
  number,
  number | null,
  number | null,
  WaitReason | null,
  string,
  JobExtra?,
];

const R = {
  web: 'octo/app',
  api: 'octo/api',
  ios: 'octo/mobile',
  infra: 'octo/infra',
  docs: 'octo/docs',
  data: 'octo/data',
} as const;

/** The routing labels a repository's jobs ask for. */
const REPO_LABELS: Record<string, readonly string[]> = {
  [R.web]: ['pool-main', 'linux'],
  [R.api]: ['pool-main', 'linux'],
  [R.ios]: ['pool-main', 'macos'],
  [R.infra]: ['pool-infra'],
  [R.docs]: ['pool-main', 'linux'],
  [R.data]: ['pool-main', 'linux'],
};

const L1 = 'm-linux-1';
const L2 = 'm-linux-2';
const W1 = 'm-win-1';
const M1 = 'm-mac-1';
const GPU = ['gpu', 'linux'] as const;
const INFRA = ['pool-infra'] as const;

const jobRows: readonly JobRow[] = [
  // waiting, in queue order: 11 (5 need a runner with a label no machine has, 1 waits on a machine that is not taking jobs)
  [
    R.web,
    'CI',
    'e2e (chromium)',
    'feat/billing-page',
    'queued',
    null,
    94,
    null,
    null,
    'free_slot',
    '29 Nov 14:30',
    { plan: [L1, 5], at: '14:36' },
  ],
  [
    R.infra,
    'Plan',
    'terraform plan',
    'chore/vpc',
    'queued',
    null,
    71,
    null,
    null,
    'no_runner_with_labels',
    '29 Nov 14:31',
    { l: INFRA },
  ],
  [
    R.api,
    'CI',
    'deploy check',
    'main',
    'reserved',
    null,
    66,
    null,
    null,
    'reserved',
    '29 Nov 14:31',
    { plan: [L1, 6], at: '14:39' },
  ],
  [
    R.api,
    'CI',
    'integration',
    'main',
    'queued',
    null,
    61,
    null,
    null,
    'load_over_budget',
    '29 Nov 14:31',
    { at: '14:41' },
  ],
  [
    R.data,
    'Nightly',
    'backfill',
    'main',
    'queued',
    null,
    44,
    null,
    null,
    'repository_parallel_limit',
    '29 Nov 14:31',
    { plan: [L1, 6], at: '14:47' },
  ],
  [
    R.ios,
    'Release',
    'archive',
    'release/3.2',
    'queued',
    null,
    58,
    null,
    null,
    'machine_drained',
    '29 Nov 14:31',
    { plan: [M1, 1] },
  ],
  [
    R.infra,
    'Plan',
    'tflint',
    'chore/vpc',
    'queued',
    null,
    31,
    null,
    null,
    'no_runner_with_labels',
    '29 Nov 14:31',
    { l: INFRA },
  ],
  [
    R.infra,
    'Plan',
    'terraform apply (dry run)',
    'chore/vpc',
    'queued',
    null,
    30,
    null,
    null,
    'no_runner_with_labels',
    '29 Nov 14:32',
    { l: INFRA },
  ],
  [
    R.data,
    'CI',
    'train (gpu)',
    'feat/embeddings',
    'queued',
    null,
    24,
    null,
    null,
    'no_runner_with_labels',
    '29 Nov 14:32',
    { l: GPU },
  ],
  [
    R.data,
    'CI',
    'eval (gpu)',
    'feat/embeddings',
    'queued',
    null,
    22,
    null,
    null,
    'no_runner_with_labels',
    '29 Nov 14:32',
    { l: GPU },
  ],
  [
    R.web,
    'CI',
    'lint',
    'feat/billing-page',
    'queued',
    null,
    12,
    null,
    null,
    'free_slot',
    '29 Nov 14:32',
    { plan: [L1, 5], at: '14:52' },
  ],
  // starting: 1
  [
    R.web,
    'CI',
    'typecheck',
    'feat/billing-page',
    'starting',
    L1,
    4,
    null,
    null,
    null,
    '29 Nov 14:32',
  ],
  // running: 8 (3 on linux-1, 4 on linux-2, 1 on windows)
  [
    R.web,
    'CI',
    'unit (node 24)',
    'feat/billing-page',
    'running',
    L1,
    8,
    161,
    72,
    null,
    '29 Nov 14:28',
  ],
  [
    R.web,
    'CI',
    'build',
    'feat/billing-page',
    'running',
    L1,
    5,
    204,
    88,
    null,
    '29 Nov 14:27',
  ],
  [R.api, 'CI', 'unit', 'main', 'running', L1, 3, 97, 41, null, '29 Nov 14:29'],
  [R.api, 'CI', 'lint', 'main', 'running', L2, 2, 133, 64, null, '29 Nov 14:28'],
  [R.api, 'CI', 'migrations', 'main', 'running', L2, 14, 182, 77, null, '29 Nov 14:27'],
  [
    R.data,
    'CI',
    'dbt test',
    'fix/late-orders',
    'running',
    L2,
    22,
    249,
    53,
    null,
    '29 Nov 14:26',
  ],
  [
    R.data,
    'CI',
    'python 3.14',
    'fix/late-orders',
    'running',
    L2,
    19,
    88,
    30,
    null,
    '29 Nov 14:29',
  ],
  [
    R.ios,
    'CI',
    'build (Windows helper)',
    'release/3.2',
    'running',
    W1,
    37,
    140,
    46,
    null,
    '29 Nov 14:27',
    { l: ['pool-main', 'windows'] },
  ],
  // finished: 18 succeeded, 5 failed, 3 cancelled, 1 timed out, 1 lost
  [
    R.web,
    'CI',
    'unit (node 24)',
    'main',
    'succeeded',
    L1,
    6,
    152,
    100,
    null,
    '29 Nov 14:12',
  ],
  [R.web, 'CI', 'build', 'main', 'succeeded', L1, 4, 198, 100, null, '29 Nov 14:12'],
  [R.web, 'CI', 'lint', 'main', 'succeeded', L1, 3, 41, 100, null, '29 Nov 14:12'],
  [
    R.api,
    'CI',
    'unit',
    'feat/invoices',
    'succeeded',
    L2,
    9,
    118,
    100,
    null,
    '29 Nov 14:05',
  ],
  [
    R.api,
    'CI',
    'integration',
    'feat/invoices',
    'succeeded',
    L2,
    15,
    412,
    100,
    null,
    '29 Nov 14:05',
  ],
  [
    R.api,
    'CI',
    'lint',
    'feat/invoices',
    'succeeded',
    L1,
    2,
    38,
    100,
    null,
    '29 Nov 14:05',
  ],
  [
    R.ios,
    'CI',
    'unit tests',
    'main',
    'succeeded',
    M1,
    20,
    305,
    100,
    null,
    '29 Nov 13:48',
    { l: ['pool-main', 'macos'] },
  ],
  [R.ios, 'CI', 'lint', 'main', 'succeeded', M1, 11, 52, 100, null, '29 Nov 13:48'],
  [
    R.infra,
    'Plan',
    'terraform plan',
    'main',
    'succeeded',
    L1,
    7,
    64,
    100,
    null,
    '29 Nov 13:40',
    { l: ['pool-main', 'linux'] },
  ],
  [
    R.infra,
    'Plan',
    'tflint',
    'main',
    'succeeded',
    L1,
    5,
    23,
    100,
    null,
    '29 Nov 13:40',
    { l: ['pool-main', 'linux'] },
  ],
  [
    R.data,
    'Nightly',
    'extract',
    'main',
    'succeeded',
    L2,
    13,
    1318,
    100,
    null,
    '29 Nov 03:00',
  ],
  [
    R.data,
    'Nightly',
    'transform',
    'main',
    'succeeded',
    L2,
    4,
    2204,
    100,
    null,
    '29 Nov 03:22',
  ],
  [R.data, 'Nightly', 'load', 'main', 'succeeded', L1, 2, 877, 100, null, '29 Nov 03:59'],
  [
    R.web,
    'CI',
    'e2e (chromium)',
    'main',
    'succeeded',
    L1,
    10,
    536,
    100,
    null,
    '29 Nov 13:20',
  ],
  [
    R.web,
    'CI',
    'e2e (firefox)',
    'main',
    'succeeded',
    L1,
    12,
    601,
    100,
    null,
    '29 Nov 13:20',
  ],
  [R.api, 'CI', 'build', 'main', 'succeeded', L2, 3, 171, 100, null, '29 Nov 13:02'],
  [
    R.web,
    'Deploy',
    'preview',
    'feat/billing-page',
    'succeeded',
    L1,
    5,
    93,
    100,
    null,
    '29 Nov 12:41',
  ],
  [
    R.ios,
    'CI',
    'build (Windows helper)',
    'main',
    'succeeded',
    W1,
    26,
    288,
    100,
    null,
    '29 Nov 12:30',
    { l: ['pool-main', 'windows'] },
  ],
  [
    R.web,
    'CI',
    'unit (node 24)',
    'fix/cart-total',
    'failed',
    L1,
    7,
    88,
    61,
    null,
    '29 Nov 12:55',
  ],
  [
    R.api,
    'CI',
    'integration',
    'fix/rate-limit',
    'failed',
    L2,
    18,
    244,
    80,
    null,
    '29 Nov 12:20',
  ],
  [
    R.ios,
    'Release',
    'archive',
    'release/3.1',
    'failed',
    M1,
    33,
    412,
    90,
    null,
    '28 Nov 17:40',
  ],
  [
    R.infra,
    'Plan',
    'terraform plan',
    'chore/vpc',
    'failed',
    L1,
    6,
    29,
    20,
    null,
    '28 Nov 16:12',
    { l: ['pool-main', 'linux'] },
  ],
  [R.data, 'CI', 'dbt test', 'main', 'failed', L2, 21, 301, 70, null, '28 Nov 15:03'],
  [
    R.web,
    'CI',
    'build',
    'feat/billing-page',
    'cancelled',
    L1,
    5,
    47,
    25,
    null,
    '29 Nov 12:10',
  ],
  [
    R.api,
    'CI',
    'unit',
    'feat/invoices',
    'cancelled',
    L2,
    4,
    33,
    18,
    null,
    '29 Nov 11:58',
  ],
  [R.docs, 'Docs', 'build site', 'main', 'cancelled', L1, 9, 12, 8, null, '28 Nov 11:25'],
  [
    R.data,
    'CI',
    'dbt run',
    'fix/late-orders',
    'timed_out',
    L2,
    12,
    1800,
    100,
    null,
    '29 Nov 13:35',
  ],
  [R.ios, 'CI', 'ui tests', 'release/3.2', 'lost', M1, 18, 220, 55, null, '29 Nov 13:55'],
];

const isWaiting = (s: JobState) => s === 'queued' || s === 'reserved';

const jobs: readonly Job[] = (() => {
  let position = 0;
  return jobRows.map((r, i): Job => {
    const extra = r[11] ?? {};
    const waiting = isWaiting(r[4]);
    if (waiting) position += 1;
    const plan = extra.plan
      ? {
          machine: machineById(extra.plan[0]).name,
          runner: `${machineById(extra.plan[0]).name}-${extra.plan[1]}`,
        }
      : null;
    return {
      id: `j-${4120 - i}`,
      repository: r[0],
      workflow: r[1],
      name: r[2],
      branch: r[3],
      state: r[4],
      machine: r[5] ? machineById(r[5]).name : null,
      runId: 28400 + i * 7,
      labels: extra.l ?? REPO_LABELS[r[0]] ?? [],
      queuePosition: waiting ? position : null,
      plan,
      startsAt: extra.at ?? null,
      waited: r[6],
      ran: r[7],
      progress: r[8],
      waitReason: r[9],
      queuedAt: r[10],
    };
  });
})();

// ---------------------------------------------------------------------------------------------- runners

const RUNNER_SETUP: Record<
  string,
  { backend: RunnerBackend; persistence: 'persistent' | 'ephemeral'; age: number }
> = {
  'm-linux-1': { backend: 'docker', persistence: 'ephemeral', age: 3 * 3600 + 40 * 60 },
  'm-linux-2': { backend: 'docker', persistence: 'ephemeral', age: 26 * 3600 },
  'm-win-1': { backend: 'native', persistence: 'persistent', age: 9 * 86400 },
  'm-mac-1': { backend: 'native', persistence: 'persistent', age: 14 * 86400 },
  'm-linux-3': { backend: 'docker', persistence: 'ephemeral', age: 40 * 3600 },
};

const runners: readonly Runner[] = machines.flatMap((m) => {
  const setup = RUNNER_SETUP[m.id]!;
  const running = jobs.filter(
    (j) => (j.state === 'running' || j.state === 'starting') && j.machine === m.name,
  );
  return Array.from({ length: m.slotsTotal }, (_, i): Runner => {
    const job = running[i] ?? null;
    return {
      id: `${m.id}-r${i + 1}`,
      name: `${m.name}-${i + 1}`,
      machineId: m.id,
      os: m.os,
      backend: setup.backend,
      labels: ['self-hosted', m.os, m.os === 'macos' ? 'arm64' : 'x64', 'pool-main'],
      persistence: setup.persistence,
      jobId: job ? job.id : null,
      ageSeconds: setup.age + i * 420,
      online: m.state !== 'offline',
    };
  });
});

// ---------------------------------------------------------------------------------------------- repositories

const repoStats = (name: string) => {
  const own = jobs.filter((j) => j.repository === name);
  const waits = own.map((j) => j.waited).sort((a, b) => a - b);
  const runsOf = own
    .filter((j) => j.ran !== null)
    .map((j) => j.ran as number)
    .sort((a, b) => a - b);
  const mid = (a: number[]) => (a.length === 0 ? 0 : a[Math.floor(a.length / 2)]!);
  return { n: own.length, wait: mid(waits), run: mid(runsOf) };
};

const repoRow = (
  id: string,
  fullName: string,
  poolOn: boolean,
  labels: readonly string[],
  parallelLimit: number | null,
  priority: Priority,
  variables: VariableState,
  extraToday: number,
  leftInstallation = false,
): Repository => {
  const s = repoStats(fullName);
  return {
    id,
    fullName,
    poolOn,
    leftInstallation,
    labels,
    parallelLimit,
    priority,
    variables,
    jobsToday: s.n + extraToday,
    medianWait: s.wait,
    medianRun: s.run,
  };
};

const repositories: readonly Repository[] = [
  repoRow('r-web', R.web, true, ['pool-main', 'linux'], null, 'high', 'set', 34),
  repoRow('r-api', R.api, true, ['pool-main', 'linux'], 4, 'high', 'set', 41),
  repoRow('r-ios', R.ios, true, ['pool-main', 'macos'], 2, 'normal', 'set', 12),
  repoRow('r-infra', R.infra, true, ['pool-infra'], 1, 'low', 'missing', 9),
  repoRow('r-docs', R.docs, false, [], null, 'low', 'missing', 0),
  repoRow('r-data', R.data, true, ['pool-main', 'linux'], 2, 'normal', 'differs', 28),
  repoRow('r-site', 'octo/site', false, [], null, 'low', 'missing', 0, true),
];

// ---------------------------------------------------------------------------------------------- doctor

const findings: readonly DoctorFinding[] = [
  {
    id: 'f-load',
    severity: 'problem',
    title: 'build-linux-02 is over its load budget',
    text: 'Its load is 91%, its budget is 75%. It takes no new job until the load falls.',
    fix: 'Stop new jobs',
    scope: 'm-linux-2',
  },
  {
    id: 'f-offline',
    severity: 'needs-you',
    title: 'build-linux-03 is offline',
    text: 'The controller last heard from its agent at 2026-11-28 22:14. Its 4 slots are not counted.',
    fix: 'Open',
    scope: 'm-linux-3',
  },
  {
    id: 'f-label',
    severity: 'needs-you',
    title: 'No runner has the label pool-infra',
    text: "octo/infra waits for a runner with its label. Check the repository's runs-on variable.",
    fix: 'Open',
    scope: 'r-infra',
  },
  {
    id: 'f-disk',
    severity: 'note',
    title: 'The Rust build cache of build-linux-02 is near its cap',
    text: '46.8 GB of 50 GB (94%). Wipe it when its running jobs end.',
    fix: 'Wipe',
    scope: 'm-linux-2',
  },
];

const needsYou: readonly NeedsYouItem[] = [
  {
    id: 'n-offline',
    text: 'build-linux-03 is offline since 2026-11-28 22:14. Open it to bring it back.',
    action: 'Open',
    screen: 'machines',
  },
  {
    id: 'n-labels',
    text: 'octo/infra waits for a runner with the label pool-infra. Open the repository to fix its runs-on variable.',
    action: 'Open',
    screen: 'repositories',
  },
];

// ---------------------------------------------------------------------------------------------- machine detail

const detailMachine = machineById('m-linux-2');

const machineDetail: MachineDetail = {
  machine: detailMachine,
  osVersion: 'Ubuntu 24.04.3 LTS',
  diskGb: 1000,
  diskFreeGb: 412,
  agentVersion: '0.1.27',
  uptime: '12 d 4 h',
  runners: runners.filter((r) => r.machineId === detailMachine.id),
  recentJobs: jobs.filter((j) => j.machine === detailMachine.name),
  caches: [
    {
      id: 'c-tool',
      name: 'Tool cache',
      sizeGb: 8.4,
      capGb: null,
      lastWiped: '2026-11-20 09:12',
    },
    {
      id: 'c-rust',
      name: 'Rust build cache',
      sizeGb: 46.8,
      capGb: 50,
      lastWiped: '2026-11-22 18:40',
    },
    { id: 'c-actions', name: 'Actions cache', sizeGb: 21.3, capGb: 40, lastWiped: null },
    { id: 'c-git', name: 'Git mirror', sizeGb: 5.2, capGb: null, lastWiped: null },
    {
      id: 'c-dep',
      name: 'Dependency cache',
      sizeGb: 17.9,
      capGb: 30,
      lastWiped: '2026-11-25 07:05',
    },
  ],
  findings: findings.filter((f) => f.scope === detailMachine.id),
};

// ---------------------------------------------------------------------------------------------- add machine

// A planted code is built at run time, never written whole (AGENTS.md, secret scan).
const oneTimeCode = ['7QK2', 'M9FX', 'T4VD'].join('-');
const joinHost = ['https://controller', 'example', 'test'].join('.');

const wizard: WizardData = {
  steps: [
    { id: 'system', name: 'System', line: 'Choose the system of the machine.' },
    { id: 'how', name: 'How to join', line: 'Choose how the machine gets the agent.' },
    { id: 'review', name: 'Review', line: 'What will happen. Nothing has changed yet.' },
    {
      id: 'joining',
      name: 'Joining the machine',
      line: 'Waiting for the agent to reach the controller.',
    },
    { id: 'done', name: 'Done', line: 'What really happened.' },
  ],
  systems: [
    { id: 'linux', label: 'Linux' },
    { id: 'windows', label: 'Windows' },
    { id: 'macos', label: 'macOS' },
  ],
  methods: [
    { id: 'copy', label: 'Copy a command' },
    { id: 'ssh', label: 'I have SSH' },
    { id: 'download', label: 'Download an installer' },
  ],
  joinCommand: {
    linux: `curl -fsSL ${joinHost}/join.sh | sh -s -- --code ${oneTimeCode}`,
    windows: `irm ${joinHost}/join.ps1 | iex; Join-Crsp -Code ${oneTimeCode}`,
    macos: `curl -fsSL ${joinHost}/join.sh | sh -s -- --code ${oneTimeCode}`,
  },
  oneTimeCode,
  codeLine: 'The code works once and ends after 30 min.',
  states: {
    'first-run': {
      id: 'first-run',
      label: 'First run',
      current: 0,
      line: 'No machine has joined yet. Choose a system to start.',
      primary: 'Next',
      stop: null,
      progress: [
        { name: 'Waiting for the agent', status: 'later' },
        { name: 'Agent connected', status: 'later' },
        { name: 'Machine ready', status: 'later' },
      ],
    },
    running: {
      id: 'running',
      label: 'Running',
      current: 3,
      line: 'Waiting for the agent. Run the command on the machine; this page goes on by itself.',
      primary: 'Joining the machine',
      stop: 'Stop',
      progress: [
        { name: 'Waiting for the agent', status: 'done' },
        { name: 'Agent connected', status: 'active' },
        { name: 'Machine ready', status: 'later' },
      ],
    },
    done: {
      id: 'done',
      label: 'Done',
      current: 4,
      line: 'build-linux-04 joined the pool with 4 slots and 4 runners.',
      primary: 'Open Machines',
      stop: null,
      progress: [
        { name: 'Waiting for the agent', status: 'done' },
        { name: 'Agent connected', status: 'done' },
        { name: 'Machine ready', status: 'done' },
      ],
    },
    failed: {
      id: 'failed',
      label: 'Failed',
      current: 3,
      line: 'No agent reached the controller in 30 min. The code has ended. Make a new code, then try again.',
      primary: 'Try again',
      stop: null,
      progress: [
        { name: 'Waiting for the agent', status: 'failed' },
        { name: 'Agent connected', status: 'later' },
        { name: 'Machine ready', status: 'later' },
      ],
    },
  },
};

// ---------------------------------------------------------------------------------------------- summary

const online = machines.filter((m) => m.state !== 'offline');
const minutesSaved = 1384;

const summary: PoolSummary = {
  machinesOnline: online.length,
  machinesTotal: machines.length,
  slotsBusy: online.reduce((n, m) => n + m.slotsUsed, 0),
  slotsTotal: online.reduce((n, m) => n + m.slotsTotal, 0),
  queueLength: jobs.filter((j) => isWaiting(j.state)).length,
  jobsToday: repositories.reduce((n, r) => n + r.jobsToday, 0),
  minutesSaved,
  savedCents: Math.round(minutesSaved * 0.8),
};

// ---------------------------------------------------------------------------------------------- navigation
// Read from the real console: AREAS in apps/controller-console/src/shell/Shell.tsx, SETUP_TABS in
// screens/setup/SetupLayout.tsx, POOL_TABS in screens/pool/PoolSection.tsx, the routes in src/App.tsx and
// screens/jobs/routes.tsx. Labels and order are copied, never edited.

const sub = (
  id: string,
  label: string,
  path: string,
  screen: NavScreen | null,
  cli: string | null = null,
): NavSub => ({ id, label, path, screen, cli });

const nav: DemoNav = {
  areas: [
    {
      id: 'overview',
      label: 'Overview',
      path: '/',
      end: true,
      screen: 'overview',
      subLabel: '',
      sub: [],
      cli: null,
    },
    {
      id: 'setup',
      label: 'Setup',
      path: '/setup',
      end: false,
      screen: null,
      subLabel: 'Setup sections',
      sub: [
        sub('summary', 'Summary', '/setup/summary', null),
        sub('machines', 'Machines', '/setup/machines', 'machines', 'crsp machine list'),
        sub('runners', 'Runners', '/setup/runners', null, 'crsp runner list'),
        sub('images', 'Images and caches', '/setup/images', null),
        sub('size', 'Size and backends', '/setup/size', null),
        sub('pool', 'Pool setup', '/setup/pool', 'repositories', 'crsp repo list'),
      ],
      cli: null,
    },
    {
      id: 'pool',
      label: 'Pool',
      path: '/pool',
      end: false,
      screen: 'pool',
      subLabel: 'Pool sections',
      sub: [
        sub('overview', 'Overview', '/pool', 'pool'),
        sub('live', 'Live', '/pool/live', null),
        sub('queue', 'Queue Analysis', '/pool/queue', null),
        sub('jobs', 'Jobs', '/pool/jobs', 'jobs', 'crsp job list'),
        sub('machines', 'Machines', '/pool/machines', null, 'crsp machine list'),
      ],
      cli: null,
    },
    {
      id: 'doctor',
      label: 'Doctor',
      path: '/doctor',
      end: false,
      screen: null,
      subLabel: '',
      sub: [],
      cli: 'crsp doctor',
    },
    {
      id: 'analytics',
      label: 'Analytics',
      path: '/analytics',
      end: false,
      screen: 'suggestions',
      subLabel: 'Analytics sections',
      sub: [
        sub('suggestions', 'Suggestions', '/analytics', 'suggestions'),
        sub('insights', 'Insights', '/analytics/insights', null),
        sub('savings', 'Savings', '/analytics/savings', null),
        sub('compare', 'Compare', '/analytics/compare', null),
        sub('charts', 'Charts', '/analytics/charts', null),
        sub('elsewhere', 'Run elsewhere', '/analytics/elsewhere', null),
      ],
      cli: null,
    },
    {
      id: 'settings',
      label: 'Settings',
      path: '/settings',
      end: false,
      screen: null,
      subLabel: 'Settings',
      sub: [
        sub('access', 'Access', '/settings/access', null),
        sub('repositories', 'Repositories', '/settings/repositories', null),
        sub('ux', 'UX', '/settings/ux', 'ux'),
        sub('networking', 'Networking', '/settings/networking', null),
        sub('updates', 'Updates', '/settings/updates', null),
        sub('data', 'Data', '/settings/data', null),
        sub('audit', 'Audit log', '/settings/audit', null),
      ],
      cli: null,
    },
    {
      id: 'help',
      label: 'Help',
      path: '/help',
      end: false,
      screen: null,
      subLabel: '',
      sub: [],
      cli: null,
    },
  ],
  // The key-hint bar at the foot of the real window (shell/shortcuts.ts, packages/ui KeyHints, Table).
  keys: [
    { key: '/', label: 'search' },
    { key: 'Enter', label: 'open' },
    { key: '?', label: 'keys' },
    { key: 'j / k', label: 'Move' },
  ],
  // The command palette (Shell.tsx): the areas, then the commands for an admin.
  commands: [
    {
      id: 'area-overview',
      label: 'Overview',
      hint: 'area',
      realPath: '/',
      screen: 'overview',
    },
    {
      id: 'area-setup',
      label: 'Setup',
      hint: 'area',
      realPath: '/setup',
      screen: 'machines',
    },
    { id: 'area-pool', label: 'Pool', hint: 'area', realPath: '/pool', screen: 'pool' },
    {
      id: 'area-doctor',
      label: 'Doctor',
      hint: 'area',
      realPath: '/doctor',
      screen: null,
    },
    {
      id: 'area-analytics',
      label: 'Analytics',
      hint: 'area',
      realPath: '/analytics',
      screen: 'suggestions',
    },
    {
      id: 'area-settings',
      label: 'Settings',
      hint: 'area',
      realPath: '/settings',
      screen: null,
    },
    { id: 'area-help', label: 'Help', hint: 'area', realPath: '/help', screen: null },
    {
      id: 'add-machine',
      label: 'Add a machine',
      hint: 'command',
      realPath: '/setup/machines/add',
      screen: 'add-machine',
    },
    {
      id: 'add-runners',
      label: 'Add runners',
      hint: 'command',
      realPath: '/setup/runners/add',
      screen: null,
    },
    {
      id: 'turn-on-pool',
      label: 'Turn on the pool',
      hint: 'command',
      realPath: '/setup/pool',
      screen: 'repositories',
    },
  ],
  places: {
    overview: { area: 'overview', sub: null, realPath: '/', trail: [] },
    machines: { area: 'setup', sub: 'machines', realPath: '/setup/machines', trail: [] },
    machine: {
      area: 'setup',
      sub: 'machines',
      realPath: '/setup/machines/:id',
      trail: [
        { label: 'Machines', path: '/setup/machines' },
        { label: machineDetail.machine.name, path: null },
      ],
    },
    pool: { area: 'pool', sub: 'overview', realPath: '/pool', trail: [] },
    jobs: { area: 'pool', sub: 'jobs', realPath: '/pool/jobs', trail: [] },
    repositories: { area: 'setup', sub: 'pool', realPath: '/setup/pool', trail: [] },
    suggestions: {
      area: 'analytics',
      sub: 'suggestions',
      realPath: '/analytics',
      trail: [],
    },
    'add-machine': {
      area: 'setup',
      sub: 'machines',
      realPath: '/setup/machines/add',
      trail: [
        { label: 'Machines', path: '/setup/machines' },
        { label: 'Add a machine', path: null },
      ],
    },
    ux: { area: 'settings', sub: 'ux', realPath: '/settings/ux', trail: [] },
    run: {
      area: 'pool',
      sub: 'jobs',
      realPath: '/pool/jobs/:run',
      trail: [
        { label: 'Jobs', path: '/pool/jobs' },
        { label: 'Run', path: null },
      ],
    },
    runner: {
      area: 'pool',
      sub: 'machines',
      realPath: '/pool/machines/:machine/:runner',
      trail: [
        { label: 'Machines', path: '/pool/machines' },
        { label: 'Runner', path: null },
      ],
    },
  },
  user: { login: 'demo-admin', role: 'admin' },
};

/** The pool status words of the header, as the real console writes them: `4 of 5 machines online`. */
export function poolStatusWords(sum: PoolSummary): string {
  const w = ui.shell.machinesOnline;
  return `${sum.machinesOnline} ${ui.shell.of} ${sum.machinesTotal} ${sum.machinesTotal === 1 ? w[0] : w[1]}`;
}

/** The real place of a screen as words: `Pool > Jobs`, `Setup > Machines > <machine name>`. */
export function placeWords(n: DemoNav, screen: NavScreen): string {
  const place = n.places[screen];
  const area = n.areas.find((a) => a.id === place.area);
  const sub = area?.sub.find((x) => x.id === place.sub);
  const parts = [area?.label, sub?.label, ...place.trail.slice(1).map((c) => c.label)];
  return parts.filter((x): x is string => !!x).join(` ${ui.shell.placeSeparator} `);
}

// ---------------------------------------------------------------------------------------------- graph
// The pool as a graph (LOOK77, POOL-GRAPH.md). Built by code from the machines, runners, repositories and jobs
// above, so the picture and the screens cannot drift. Eight scripted jobs and a looped script of live events
// bring change to the same pool.

const GATE_KEYS: readonly GateKey[] = [
  'labels',
  'machine',
  'room',
  'reservation',
  'queue_order',
  'slot',
  'runner',
];
const REASON_GATE: Record<GraphReason, GateId> = {
  no_runner_with_labels: 1,
  machine_drained: 2,
  paused: 2,
  on_battery: 2,
  load_over_budget: 3,
  load_not_measured: 3,
  over_memory: 3,
  reserved: 4,
  repository_parallel_limit: 5,
  free_slot: 6,
  starting: 7,
};
const REASONS = Object.keys(REASON_GATE) as GraphReason[];

const gateOrder: readonly GateInfo[] = GATE_KEYS.map((key, i) => ({
  id: (i + 1) as GateId,
  key,
  name: ui.graph.gates[key].name,
  passes: ui.graph.gates[key].passes,
  reasons: REASONS.filter((r) => REASON_GATE[r] === i + 1),
}));
const reasonInfo = Object.fromEntries(
  REASONS.map((r): [GraphReason, ReasonInfo] => [
    r,
    {
      gate: REASON_GATE[r],
      short: ui.graph.reasons[r].short,
      long: ui.graph.reasons[r].long,
    },
  ]),
) as Record<GraphReason, ReasonInfo>;

const systemWords = (os: OsKind, arch: string) => `${ui.os[os]} ${arch}`;
const osOfLabels = (labels: readonly string[]): OsKind | null =>
  (['linux', 'windows', 'macos'] as const).find((o) => labels.includes(o)) ?? null;
const machineByName = (name: string) => machines.find((m) => m.name === name)!;

const RESULT_OF: Partial<Record<JobState, GraphResult>> = {
  succeeded: 'success',
  failed: 'failure',
  cancelled: 'cancelled',
  timed_out: 'timed_out',
  lost: 'lost',
};

const runnerSize = (m: Machine): RunnerSize | null => {
  if (!m.pool) return null;
  const per = m.pool.cpus / m.slotsTotal;
  return per <= 2 ? 'small' : per <= 4 ? 'medium' : per <= 8 ? 'large' : 'xl';
};

/** The jobs of the screens, as graph source rows. */
const sourceJobs: readonly SrcJob[] = (() => {
  const held = new Map<string, number>();
  return jobs.map((j): SrcJob => {
    const repo = repositories.find((r) => r.fullName === j.repository)!;
    const waiting = isWaiting(j.state);
    const holds = j.state === 'running' || j.state === 'starting';
    const m = j.machine ? machineByName(j.machine) : null;
    let slot: number | null = null;
    if (holds && m) {
      slot = (held.get(m.id) ?? 0) + 1;
      held.set(m.id, slot);
    }
    const reason = waiting ? (j.waitReason as GraphReason) : null;
    let ticket: string | null = null;
    if (waiting && reason !== 'no_runner_with_labels') {
      ticket = j.plan
        ? machineByName(j.plan.machine).id
        : (machines.find((x) => x.overBudget && x.os === osOfLabels(j.labels))?.id ??
          null);
    }
    const state: GraphJobState = waiting
      ? 'queued'
      : j.state === 'starting' || j.state === 'running'
        ? j.state
        : 'done';
    return {
      id: j.id,
      name: j.name,
      repoId: repo.id,
      workflow: j.workflow,
      runId: j.runId,
      labels: j.labels,
      branch: j.branch,
      state,
      result: RESULT_OF[j.state] ?? null,
      reason,
      machineId: waiting ? ticket : (m?.id ?? null),
      slot,
      order: j.queuePosition ?? 0,
      scripted: false,
      needs: [],
    };
  });
})();

// [id, name, repository, workflow, run, labels, state at time 0, reason, machine, queue order, needs]
type ScriptJob = readonly [
  string,
  string,
  string,
  string,
  number,
  readonly string[],
  'queued' | 'absent',
  GraphReason | null,
  string | null,
  number,
  readonly string[],
];
const MAC = REPO_LABELS[R.ios]!;
const scriptJobs: readonly ScriptJob[] = [
  [
    'j-4121',
    'lint',
    R.web,
    'CI',
    28800,
    REPO_LABELS[R.web]!,
    'queued',
    'free_slot',
    L1,
    12,
    [],
  ],
  [
    'j-4125',
    'e2e (firefox)',
    R.web,
    'CI',
    28800,
    REPO_LABELS[R.web]!,
    'queued',
    'over_memory',
    L1,
    13,
    ['j-4121'],
  ],
  ['j-4122', 'build ios', R.ios, 'CI', 28801, MAC, 'absent', null, null, 101, []],
  [
    'j-4123',
    'terraform apply',
    R.infra,
    'Plan',
    28802,
    INFRA,
    'absent',
    null,
    null,
    102,
    [],
  ],
  ['j-4124', 'train model', R.data, 'CI', 28803, GPU, 'absent', null, null, 103, []],
  [
    'j-4126',
    'build windows',
    R.ios,
    'CI',
    28804,
    ['pool-main', 'windows'],
    'absent',
    null,
    null,
    104,
    [],
  ],
  [
    'j-4127',
    'ui tests (ios)',
    R.ios,
    'CI',
    28801,
    MAC,
    'absent',
    null,
    null,
    105,
    ['j-4122'],
  ],
  [
    'j-4128',
    'integration',
    R.api,
    'CI',
    28805,
    REPO_LABELS[R.api]!,
    'absent',
    null,
    null,
    106,
    [],
  ],
];

const graphSource: GraphSource = {
  pool: { name: ui.product, label: 'pool-main' },
  systemName: systemWords,
  reasonGate: REASON_GATE,
  machines: machines.map((m) => ({
    id: m.id,
    name: m.name,
    os: m.os,
    arch: m.arch,
    state: m.state,
    battery: false,
    load: m.load,
    loadBudget: m.loadBudget,
    poolSize: m.pool,
    slots: m.slotsTotal,
    backend: runners.find((r) => r.machineId === m.id)!.backend,
  })),
  runners: runners.map((r) => {
    const m = machines.find((x) => x.id === r.machineId)!;
    const job = jobs.find((j) => j.id === r.jobId);
    return {
      id: r.id,
      name: r.name,
      machineId: r.machineId,
      labels: r.labels,
      persistence: r.persistence,
      backend: r.backend,
      size: runnerSize(m),
      state: !r.online
        ? ('offline' as const)
        : job
          ? job.state === 'starting'
            ? ('starting' as const)
            : ('busy' as const)
          : ('idle' as const),
      slot: Number(/-r(\d+)$/.exec(r.id)![1]),
    };
  }),
  repos: repositories.map((r) => ({
    id: r.id,
    name: r.fullName,
    poolOn: r.poolOn,
    leftInstallation: r.leftInstallation,
    priority: r.priority,
    parallelLimit: r.parallelLimit,
  })),
  jobs: [
    ...sourceJobs,
    ...scriptJobs.map((x): SrcJob => ({
      id: x[0],
      name: x[1],
      repoId: repositories.find((r) => r.fullName === x[2])!.id,
      workflow: x[3],
      runId: x[4],
      labels: x[5],
      branch: 'main',
      state: x[6],
      result: null,
      reason: x[7],
      machineId: x[8],
      slot: null,
      order: x[9],
      scripted: true,
      needs: x[10],
    })),
  ],
};

// The looped script, 60 seconds. Ids: machine `m-*`, runner `m-*-rN`, slot `m-*-sN`, job `j-*`.
const L3 = 'm-linux-3';
const slotOf = slotId;
const rn = (m: string, n: number) => `${m}-r${n}`;
const queuedAt = (
  t: number,
  job: string,
  reason: GraphReason,
  machine: string | null,
): GraphEvent => ({ t, kind: 'queued', job, reason, machine });
const waitAt = (
  t: number,
  job: string,
  reason: GraphReason,
  machine: string | null,
): GraphEvent => ({ t, kind: 'waiting', job, reason, machine });
const startAt = (t: number, job: string, machine: string, n: number): GraphEvent => ({
  t,
  kind: 'started',
  job,
  machine,
  slot: slotOf(machine, n),
  runner: rn(machine, n),
});
const doneAt = (t: number, job: string, result: GraphResult): GraphEvent => ({
  t,
  kind: 'finished',
  job,
  result,
});
const loadAt = (t: number, machine: string, load: number | null): GraphEvent => ({
  t,
  kind: 'load',
  machine,
  load,
});
const machineAt = (
  t: number,
  machine: string,
  state: GraphMachineState,
  battery: boolean,
): GraphEvent => ({ t, kind: 'machine', machine, state, battery });
const runnerAt = (t: number, runner: string, state: RunnerState): GraphEvent => ({
  t,
  kind: 'runner',
  runner,
  state,
});

const graphEvents: readonly GraphEvent[] = [
  doneAt(4, 'j-4108', 'success'),
  startAt(5, 'j-4120', L1, 5),
  doneAt(6, 'j-4101', 'success'),
  queuedAt(7, 'j-4122', 'machine_drained', M1),
  queuedAt(8, 'j-4123', 'no_runner_with_labels', null),
  waitAt(8, 'j-4121', 'starting', L1),
  startAt(9, 'j-4121', L1, 6),
  queuedAt(10, 'j-4124', 'no_runner_with_labels', null),
  runnerAt(11, rn(W1, 3), 'failed'),
  loadAt(12, L2, 74),
  waitAt(12, 'j-4117', 'free_slot', L2),
  doneAt(14, 'j-4105', 'success'),
  startAt(15, 'j-4117', L2, 1),
  loadAt(16, W1, null),
  queuedAt(17, 'j-4126', 'load_not_measured', W1),
  queuedAt(19, 'j-4128', 'reserved', L1),
  machineAt(20, M1, 'paused', false),
  waitAt(20, 'j-4115', 'paused', M1),
  waitAt(20, 'j-4122', 'paused', M1),
  doneAt(20, 'j-4107', 'failure'),
  waitAt(22, 'j-4118', 'free_slot', L1),
  doneAt(24, 'j-4104', 'cancelled'),
  runnerAt(24, rn(W1, 3), 'idle'),
  startAt(25, 'j-4118', L1, 3),
  loadAt(26, W1, 30),
  waitAt(26, 'j-4126', 'free_slot', W1),
  startAt(27, 'j-4126', W1, 1),
  startAt(28, 'j-4110', L1, 2),
  machineAt(30, M1, 'online', true),
  waitAt(30, 'j-4115', 'on_battery', M1),
  waitAt(30, 'j-4122', 'on_battery', M1),
  doneAt(32, 'j-4103', 'timed_out'),
  waitAt(33, 'j-4116', 'free_slot', L1),
  doneAt(34, 'j-4120', 'success'),
  startAt(35, 'j-4116', L1, 5),
  machineAt(36, M1, 'online', false),
  waitAt(36, 'j-4115', 'free_slot', M1),
  waitAt(36, 'j-4122', 'free_slot', M1),
  startAt(38, 'j-4115', M1, 1),
  startAt(39, 'j-4122', M1, 2),
  doneAt(40, 'j-4121', 'success'),
  waitAt(41, 'j-4125', 'free_slot', L1),
  startAt(42, 'j-4125', L1, 6),
  machineAt(46, L3, 'online', false),
  waitAt(46, 'j-4128', 'free_slot', L1),
  runnerAt(47, rn(L1, 4), 'offline'),
  doneAt(48, 'j-4106', 'lost'),
  runnerAt(50, rn(L1, 4), 'idle'),
  startAt(52, 'j-4128', L1, 4),
  doneAt(56, 'j-4126', 'success'),
];

const bigWords = {
  pool: graphSource.pool,
  systemName: systemWords,
  reasonGate: REASON_GATE,
  machinePrefix: { linux: 'build-linux', windows: 'win-build', macos: 'mac-mini' },
  owner: 'octo',
  repoNames: [
    'app',
    'api',
    'mobile',
    'infra',
    'docs',
    'data',
    'site',
    'web',
    'billing',
    'search',
    'auth',
    'edge',
    'ml',
    'tools',
  ],
  workflows: ['CI', 'Plan', 'Release', 'Nightly'],
  jobNames: [
    'build',
    'unit tests',
    'lint',
    'e2e (chromium)',
    'deploy check',
    'integration',
    'package',
  ],
  branches: ['main', 'feat/search', 'fix/cache', 'release/3.2'],
  labelMain: 'pool-main',
  labelsLoose: ['gpu', 'pool-infra'],
} as const;

const graphBody = buildBody(graphSource);
let bigBody: ReturnType<typeof buildBody> | null = null;

const graph: PoolGraph = {
  ...graphBody,
  gates: { order: gateOrder, stops: graphBody.stops, reasons: reasonInfo },
  loop: 60,
  savedMinutes: minutesSaved,
  events: graphEvents,
  get big() {
    bigBody ??= buildBody(bigSource(bigWords));
    return bigBody;
  },
};

const base: PagesBase = {
  nav,
  summary,
  machines,
  runners,
  jobs,
  repositories,
  machineDetail,
  wizard,
  findings,
  needsYou,
  asOf: '2026-11-29 14:32',
};

const layouts: readonly LayoutDef[] = [
  {
    slug: 'current',
    name: 'Terminal',
    description: 'The console as it ships today.',
  },
  {
    slug: 'bulletin',
    name: 'Bulletin',
    description: 'A dial-up board: ANSI blocks, a numbered menu, big banner titles.',
  },
  {
    slug: 'mission',
    name: 'Mission Control',
    description: 'One status sentence, then a wall of telemetry in simple colours.',
  },
  {
    slug: 'phosphor',
    name: 'Phosphor',
    description:
      'An old terminal: one glowing ink, a function-key legend along the bottom.',
  },
  {
    slug: 'radar',
    name: 'Radar',
    description: 'The pool as a radar: machines on a ring, waiting jobs falling inward.',
  },
  {
    slug: 'poolmap',
    name: 'Pool Map',
    description: 'The pool as a map of machines and their slots.',
  },
  {
    slug: 'pulse',
    name: 'Pulse',
    description: 'A live strip of pulses along the top, then the pool.',
  },
  {
    slug: 'classic',
    name: 'Frames',
    description:
      'Every pane in a titled frame, a Needs-you strip on top and count tiles with coloured edges.',
  },
  {
    slug: 'neon',
    name: 'Neon',
    description: 'Deep purple-black with flat fills and a glow on live things only.',
  },
  {
    slug: 'gates',
    name: 'Gate Board',
    description: 'The seven gates as columns: each waiting job sits where it is stopped.',
  },
  {
    slug: 'pixel',
    name: 'Pixel',
    description: '8-bit and playful: chunky pixels, game-like badges and bars.',
  },
  {
    slug: 'sheet',
    name: 'Sheet',
    description: 'A keyboard-first spreadsheet: rows, cells, and a cursor.',
  },
  {
    slug: 'ledger',
    name: 'Ledger',
    description: 'A thermal receipt roll: a narrow strip of lines, newest at the bottom.',
  },
  {
    slug: 'greenhouse',
    name: 'Greenhouse',
    description: 'Machines as planters and runners as plants.',
  },
  {
    slug: 'tree',
    name: 'Tree',
    description:
      'Two outlines side by side: the work that waits and the pool that runs it.',
  },
  {
    slug: 'prompt',
    name: 'Prompt',
    description:
      'A shell session: the place is a prompt line, each section the output of a command.',
  },
];

export const data: DemoData = {
  layouts,
  ...base,
  ...buildPages(base, { ui, fmt, minuteOf, clockOf }),
  graph,
};
