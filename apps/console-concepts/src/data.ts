// The one data and words layer of the ten console concepts (LOOK76). A concept holds no copy of its own:
// every word it shows, and every number, comes from here. The pool below is fixed, realistic and consistent:
// the summary, the runners and the queue are all derived from the machines and the jobs.
// The words follow the real console (docs/design-system/v4/content.md and apps/controller-console/src screens).

// ---------------------------------------------------------------------------------------------- types

export type OsKind = 'linux' | 'windows' | 'macos';
export type MachineState = 'online' | 'busy' | 'drained' | 'offline';
export type JobState = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type WaitReason =
  | 'free_slot'
  | 'load_over_budget'
  | 'no_runner_with_labels'
  | 'repository_parallel_limit'
  | 'machine_drained';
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
  cpu: string;
  cores: number;
  memoryGb: number;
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
  screen: 'machines' | 'machine' | 'jobs' | 'repositories' | 'add-machine';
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
  'overview' | 'machines' | 'machine' | 'jobs' | 'repositories' | 'add-machine';

/** A sub-page of an area, as the real second menu row lists it (Setup and Pool only). */
export interface NavSub {
  id: string;
  label: string;
  /** The real path in apps/controller-console. */
  path: string;
  /** The prototype screen that shows this page, or null when the prototype has no such page. */
  screen: NavScreen | null;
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
  /** The sub-pages in the real order; empty for an area without a second row. */
  sub: readonly NavSub[];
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

export interface DemoNav {
  areas: readonly NavArea[];
  places: Readonly<Record<NavScreen, NavPlace>>;
  /** The signed-in user the header shows. */
  user: { login: string; role: string };
}

export interface DemoData {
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
    machinesOnline: ['machine online', 'machines online'],
    of: 'of',
    placeSeparator: '>',
    realPage: 'Real page',
  },
  screens: {
    overview: 'Overview',
    machines: 'Machines',
    machine: 'Machine',
    jobs: 'Jobs',
    repositories: 'Repositories',
    'add-machine': 'Add a machine',
  },
  /** The page heading of each screen (a headline says where the user is). */
  headings: {
    overview: 'Overview',
    machines: 'Machines',
    machine: 'Machine',
    jobs: 'Jobs',
    repositories: 'Repositories',
    'add-machine': 'Add a machine',
  },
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
    online: 'Online',
    busy: 'Busy',
    drained: 'Not taking new jobs',
    offline: 'Offline',
  } satisfies Record<MachineState, string>,
  overBudget: 'over its load budget',
  jobState: {
    queued: 'Queued',
    running: 'Running',
    succeeded: 'Succeeded',
    failed: 'Failed',
    cancelled: 'Cancelled',
  } satisfies Record<JobState, string>,
  waitReason: {
    free_slot: 'waits for a free slot',
    load_over_budget: 'waits until the machine load is under its budget',
    no_runner_with_labels: 'waits for a runner with its labels',
    repository_parallel_limit: "waits for the repository's parallel limit",
    machine_drained: 'waits because its machine is not taking jobs',
  } satisfies Record<WaitReason, string>,
  waitShort: {
    free_slot: 'waits for a slot',
    load_over_budget: 'machine load too high',
    no_runner_with_labels: 'no runner with its labels',
    repository_parallel_limit: 'repository limit',
    machine_drained: 'machine not taking jobs',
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
  review: {
    bar: 'Review bar',
    gallery: 'Gallery',
    previous: 'Previous concept',
    next: 'Next concept',
    screens: 'Screens',
    dark: 'Dark',
    light: 'Light',
    themeSwitch: 'Theme',
    skip: 'Skip to the screen',
    title: 'Console concepts (review)',
    lead: 'One data layer, ten designs. Same pool, same words, six screens each. Pick the direction, not the copy.',
    keys: 'Keys: [ and ] change concept, G gallery, 1 to 6 screens.',
    open: 'Open',
    range: {
      'look only': 'Look only',
      'look and layout': 'Look and layout',
      free: 'Free',
    },
    baseline: 'Plain baseline with the real menu',
    placesTitle: 'The six screens and their real pages',
    bet: 'The bet',
    rangeLabel: 'Range',
    notFound: 'There is no such concept.',
    loading: 'Loading the concept',
  },
};

export type Ui = typeof ui;

// ---------------------------------------------------------------------------------------------- machines

const machines: readonly Machine[] = [
  {
    id: 'm-linux-1',
    name: 'build-linux-01',
    os: 'linux',
    cpu: 'AMD Ryzen 9 7950X',
    cores: 16,
    memoryGb: 64,
    load: 62,
    loadBudget: 80,
    overBudget: false,
    slotsUsed: 3,
    slotsTotal: 6,
    state: 'busy',
    lastSeen: '2026-11-29 14:31:55',
  },
  {
    id: 'm-linux-2',
    name: 'build-linux-02',
    os: 'linux',
    cpu: 'Intel Xeon E-2388G',
    cores: 8,
    memoryGb: 32,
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
    cpu: 'Intel Core i7-13700',
    cores: 16,
    memoryGb: 32,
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
    cpu: 'Apple M2 Pro',
    cores: 10,
    memoryGb: 16,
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
    cpu: 'AMD Ryzen 7 5800X',
    cores: 8,
    memoryGb: 32,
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

// [repository, workflow, job, branch, state, machine id, waited s, ran s, progress, wait reason, queued at]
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
];

const R = {
  web: 'acme/web-app',
  api: 'acme/api',
  ios: 'acme/mobile-ios',
  infra: 'acme/infra',
  docs: 'acme/docs-site',
  data: 'acme/data-pipeline',
} as const;

const L1 = 'm-linux-1';
const L2 = 'm-linux-2';
const W1 = 'm-win-1';
const M1 = 'm-mac-1';

const jobRows: readonly JobRow[] = [
  // queued: 6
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
  ],
  [
    R.api,
    'CI',
    'integration',
    'main',
    'queued',
    null,
    71,
    null,
    null,
    'load_over_budget',
    '29 Nov 14:30',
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
  ],
  [
    R.infra,
    'Plan',
    'terraform plan',
    'chore/vpc',
    'queued',
    null,
    31,
    null,
    null,
    'no_runner_with_labels',
    '29 Nov 14:31',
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
  ],
  // succeeded: 18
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
  ],
  [R.infra, 'Plan', 'tflint', 'main', 'succeeded', L1, 5, 23, 100, null, '29 Nov 13:40'],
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
  ],
  // failed: 5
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
  ],
  [R.data, 'CI', 'dbt test', 'main', 'failed', L2, 21, 301, 70, null, '28 Nov 15:03'],
  // cancelled: 3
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
];

const jobs: readonly Job[] = jobRows.map((r, i) => ({
  id: `j-${4120 - i}`,
  repository: r[0],
  workflow: r[1],
  name: r[2],
  branch: r[3],
  state: r[4],
  machine: r[5] ? machineById(r[5]).name : null,
  waited: r[6],
  ran: r[7],
  progress: r[8],
  waitReason: r[9],
  queuedAt: r[10],
}));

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
  const running = jobs.filter((j) => j.state === 'running' && j.machine === m.name);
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
): Repository => {
  const s = repoStats(fullName);
  return {
    id,
    fullName,
    poolOn,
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
    text: "acme/infra waits for a runner with its label. Check the repository's runs-on variable.",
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
    text: 'acme/infra waits for a runner with the label pool-infra. Open the repository to fix its runs-on variable.',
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
  queueLength: jobs.filter((j) => j.state === 'queued').length,
  jobsToday: repositories.reduce((n, r) => n + r.jobsToday, 0),
  minutesSaved,
  savedCents: Math.round(minutesSaved * 0.8),
};

// ---------------------------------------------------------------------------------------------- navigation
// Read from the real console: AREAS in apps/controller-console/src/shell/Shell.tsx, SETUP_TABS in
// screens/setup/SetupLayout.tsx, POOL_TABS in screens/pool/PoolSection.tsx, the routes in src/App.tsx and
// screens/jobs/routes.tsx. Labels and order are copied, never edited.

const nav: DemoNav = {
  areas: [
    {
      id: 'overview',
      label: 'Overview',
      path: '/',
      end: true,
      screen: 'overview',
      sub: [],
    },
    {
      id: 'setup',
      label: 'Setup',
      path: '/setup',
      end: false,
      screen: null,
      sub: [
        { id: 'summary', label: 'Summary', path: '/setup/summary', screen: null },
        {
          id: 'machines',
          label: 'Machines',
          path: '/setup/machines',
          screen: 'machines',
        },
        { id: 'runners', label: 'Runners', path: '/setup/runners', screen: null },
        { id: 'images', label: 'Images and caches', path: '/setup/images', screen: null },
        { id: 'size', label: 'Size and backends', path: '/setup/size', screen: null },
        { id: 'pool', label: 'Pool setup', path: '/setup/pool', screen: 'repositories' },
      ],
    },
    {
      id: 'pool',
      label: 'Pool',
      path: '/pool',
      end: false,
      screen: null,
      sub: [
        { id: 'overview', label: 'Overview', path: '/pool', screen: null },
        { id: 'live', label: 'Live', path: '/pool/live', screen: null },
        { id: 'queue', label: 'Queue Analysis', path: '/pool/queue', screen: null },
        { id: 'jobs', label: 'Jobs', path: '/pool/jobs', screen: 'jobs' },
        { id: 'machines', label: 'Machines', path: '/pool/machines', screen: null },
      ],
    },
    { id: 'doctor', label: 'Doctor', path: '/doctor', end: false, screen: null, sub: [] },
    {
      id: 'analytics',
      label: 'Analytics',
      path: '/analytics',
      end: false,
      screen: null,
      sub: [],
    },
    {
      id: 'settings',
      label: 'Settings',
      path: '/settings',
      end: false,
      screen: null,
      sub: [],
    },
    { id: 'help', label: 'Help', path: '/help', end: false, screen: null, sub: [] },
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
    jobs: { area: 'pool', sub: 'jobs', realPath: '/pool/jobs', trail: [] },
    repositories: { area: 'setup', sub: 'pool', realPath: '/setup/pool', trail: [] },
    'add-machine': {
      area: 'setup',
      sub: 'machines',
      realPath: '/setup/machines/add',
      trail: [
        { label: 'Machines', path: '/setup/machines' },
        { label: 'Add a machine', path: null },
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

export const data: DemoData = {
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
