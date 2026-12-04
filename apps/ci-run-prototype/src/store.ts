// LOOK122: the prototype's own memory. The simulated clock (sim.tsx) says what the pool does; this store says what the
// person did to it in this session: settings saved, fixes run, runners added or paused, repositories added, the
// Analytics range. Every action takes a moment (a timer) so the page can show its busy state and then its result.
// Review only, never shipped; it never calls a controller.
import { useSyncExternalStore } from 'react';
import { clock } from './data';

// ---------------------------------------------------------------------------------------------------------------
// Analytics range (D167): one value for Analytics and all its sub-pages.

export type RangeId = '24h' | '7d' | '14d' | '30d' | '90d';
export const RANGES: readonly {
  id: RangeId;
  label: string;
  days: number;
  words: string;
}[] = [
  { id: '24h', label: '24 h', days: 1, words: 'the last 24 hours' },
  { id: '7d', label: '7 days', days: 7, words: 'the last 7 days' },
  { id: '14d', label: '14 days', days: 14, words: 'the last 14 days' },
  { id: '30d', label: '30 days', days: 30, words: 'the last 30 days' },
  { id: '90d', label: '90 days', days: 90, words: 'the last 90 days' },
];

// ---------------------------------------------------------------------------------------------------------------
// Settings (D168)

export type SettingGroup = 'Pool' | 'You' | 'System' | 'Advanced';
export type SettingField =
  | { t: 'number'; unit: string; min: number; max: number }
  | {
      t: 'choice';
      options: readonly { value: string; label: string; description?: string }[];
    }
  | { t: 'text'; mono?: boolean; hint: string; pattern?: RegExp; error?: string }
  | { t: 'switch'; on: string; off: string };

export interface SettingDef {
  key: string;
  group: SettingGroup;
  name: string;
  why: string;
  /** What changes after Save, in one sentence. */
  effect: string;
  field: SettingField;
  value: string;
  /** The value as the list shows it. */
  show: (v: string) => string;
}

const pct = (v: string) => `${v}% of each machine`;
const choiceLabel = (f: SettingField, v: string) =>
  f.t === 'choice' ? (f.options.find((o) => o.value === v)?.label ?? v) : v;

function def(d: Omit<SettingDef, 'show'> & { show?: (v: string) => string }): SettingDef {
  return { ...d, show: d.show ?? ((v) => choiceLabel(d.field, v)) };
}

export const SETTING_DEFS: readonly SettingDef[] = [
  def({
    key: 'memory',
    group: 'Pool',
    name: 'Memory jobs may use',
    why: "The share of each machine's memory that CI jobs may fill. At the limit, new jobs wait for a job to end.",
    effect: 'New jobs start only while a machine is under this share.',
    field: { t: 'number', unit: '%', min: 30, max: 95 },
    value: '85',
    show: pct,
  }),
  def({
    key: 'cpu',
    group: 'Pool',
    name: 'CPU jobs may use',
    why: "The share of each machine's processor that CI jobs may use. At the limit, new jobs wait.",
    effect: 'Takes effect for the next job that starts; jobs already running keep going.',
    field: { t: 'number', unit: '%', min: 20, max: 95 },
    value: '60',
    show: pct,
  }),
  def({
    key: 'public',
    group: 'Pool',
    name: 'Public repositories',
    why: 'Code from strangers can run on your machines in a public repository. The pool serves private repositories only unless you turn this on.',
    effect: 'Public repositories may or may not send jobs to the pool.',
    field: {
      t: 'switch',
      on: 'On: public repositories may use the pool',
      off: 'Off: private repositories only',
    },
    value: 'off',
    show: (v) => (v === 'on' ? 'On' : 'Off'),
  }),
  def({
    key: 'look',
    group: 'You',
    name: 'Look',
    why: 'The colours of this console on this computer.',
    effect: 'The console changes at once for you only.',
    field: {
      t: 'choice',
      options: [
        { value: 'radar-dark', label: 'Radar, dark' },
        { value: 'radar-light', label: 'Radar, light' },
        { value: 'terminal', label: 'Terminal green' },
      ],
    },
    value: 'radar-dark',
  }),
  def({
    key: 'signin',
    group: 'You',
    name: 'Stay signed in',
    why: 'How long this browser stays signed in before crsp asks for your sign-in again.',
    effect: 'Applies from your next sign-in.',
    field: {
      t: 'choice',
      options: [
        { value: '4', label: '4 hours' },
        { value: '12', label: '12 hours' },
        { value: '24', label: '24 hours' },
        { value: '168', label: '7 days' },
      ],
    },
    value: '12',
  }),
  def({
    key: 'updates',
    group: 'System',
    name: 'Update window',
    why: 'When crsp installs a new version. It waits for running jobs to end first.',
    effect: 'The next version installs inside this window.',
    field: {
      t: 'choice',
      options: [
        {
          value: 'night',
          label: 'Nights, 02:00 to 05:00',
          description: 'Jobs rarely run then.',
        },
        { value: 'idle', label: 'Whenever the pool is idle' },
        { value: 'manual', label: 'Only when I press Update' },
      ],
    },
    value: 'night',
  }),
  def({
    key: 'notify',
    group: 'System',
    name: 'Notices',
    why: 'Where a failed job or an offline machine is told to you.',
    effect: 'Notices go to the place you pick.',
    field: {
      t: 'choice',
      options: [
        { value: 'tray', label: 'Tray icon' },
        { value: 'tray-mail', label: 'Tray icon and email' },
        { value: 'none', label: 'Nowhere (I look here)' },
      ],
    },
    value: 'tray',
  }),
  def({
    key: 'history',
    group: 'System',
    name: 'Keep job history',
    why: 'How many days of finished jobs crsp keeps. Older jobs are removed; Analytics cannot reach back further.',
    effect: 'Jobs older than this are removed in the next nightly clean-up.',
    field: { t: 'number', unit: 'days', min: 7, max: 365 },
    value: '90',
    show: (v) => `${v} days, backup daily`,
  }),
  def({
    key: 'users',
    group: 'System',
    name: 'Users',
    why: 'Who may open this console. One person per line, a GitHub login each.',
    effect: 'Only these people can sign in.',
    field: {
      t: 'text',
      mono: true,
      hint: 'luis-mc',
      pattern: /^[A-Za-z0-9-]+(, ?[A-Za-z0-9-]+)*$/,
      error: 'Use GitHub logins separated by commas, for example luis-mc, sam-t.',
    },
    value: 'luis-mc',
    show: (v) => `${v.split(',').length} admin${v.includes(',') ? 's' : ''}: ${v}`,
  }),
  def({
    key: 'timeout',
    group: 'Advanced',
    name: 'Job timeout',
    why: 'A job that runs longer than this is stopped, so a stuck job cannot hold a slot for ever.',
    effect: 'Applies to jobs that start after you save.',
    field: { t: 'number', unit: 'min', min: 10, max: 1440 },
    value: '360',
    show: (v) => `${v} minutes`,
  }),
  def({
    key: 'logs',
    group: 'Advanced',
    name: 'Log retention',
    why: 'How long the full log of a job is kept. The summary line stays as long as the job history.',
    effect: 'Older logs are removed in the next clean-up.',
    field: { t: 'number', unit: 'days', min: 1, max: 90 },
    value: '30',
    show: (v) => `${v} days`,
  }),
  def({
    key: 'order',
    group: 'Advanced',
    name: 'Queue order',
    why: 'Which waiting job gets the next free slot when several wait.',
    effect: 'Applies to the jobs that wait from now on.',
    field: {
      t: 'choice',
      options: [
        {
          value: 'oldest',
          label: 'Oldest first',
          description: 'The job that waited longest goes first.',
        },
        {
          value: 'short',
          label: 'Shortest first',
          description: 'Jobs that usually end fast go first.',
        },
        {
          value: 'fair',
          label: 'Fair between repositories',
          description: 'Each repository gets a turn.',
        },
      ],
    },
    value: 'oldest',
  }),
  def({
    key: 'cloud',
    group: 'Advanced',
    name: 'Cloud overflow',
    why: 'When a job waits very long, crsp can let GitHub-hosted runners take it (this costs money per minute). Off keeps every job on your machines.',
    effect: 'Jobs that wait longer than this go to GitHub-hosted runners.',
    field: {
      t: 'choice',
      options: [
        { value: 'off', label: 'Off, never' },
        { value: '10', label: 'After 10 minutes of waiting' },
        { value: '30', label: 'After 30 minutes of waiting' },
      ],
    },
    value: 'off',
  }),
  def({
    key: 'port',
    group: 'Advanced',
    name: 'Network ports',
    why: 'The port this console listens on. The machines connect to the agent port, 8444, set in the installer.',
    effect: 'The console restarts on the new port; the address in your browser changes.',
    field: {
      t: 'text',
      mono: true,
      hint: '8443',
      pattern: /^\d{4,5}$/,
      error: 'Use a number of 4 or 5 digits, for example 8443.',
    },
    value: '8443',
    show: (v) => `Console ${v}, agents 8444`,
  }),
  def({
    key: 'channel',
    group: 'Advanced',
    name: 'Update channel',
    why: 'Stable gets a version after it has run elsewhere for a week. Beta gets it first and may have rough edges.',
    effect: 'You see versions of this channel in Updates.',
    field: {
      t: 'choice',
      options: [
        { value: 'stable', label: 'Stable' },
        { value: 'beta', label: 'Beta' },
      ],
    },
    value: 'stable',
    show: (v) => (v === 'beta' ? 'Beta, v0.1.29-beta.2' : 'Stable, v0.1.28 up to date'),
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Audit log (D173)

export interface AuditEntry {
  id: string;
  at: string;
  who: string;
  /** A person's change, or a report from a machine. */
  kind: 'person' | 'machine';
  text: string;
  /** The code and IDs; shown only under Details. */
  code: string;
}

const INITIAL_AUDIT: readonly AuditEntry[] = [
  {
    id: 'evt_9a31',
    at: 'Today 08:02:10',
    who: 'luis-mc',
    kind: 'person',
    text: 'luis-mc set CPU jobs may use from 50% to 60%.',
    code: 'settings.set key=cpu old=50 new=60 actor=luis-mc evt=evt_9a31',
  },
  {
    id: 'evt_9a2f',
    at: 'Today 07:58:44',
    who: 'GameRoomPC',
    kind: 'machine',
    text: 'GameRoomPC reported 6 runners online.',
    code: 'agent.report machine=gameroompc runners=6 version=0.1.28 evt=evt_9a2f',
  },
  {
    id: 'evt_9a20',
    at: 'Today 07:41:55',
    who: 'crsp',
    kind: 'person',
    text: 'crsp installed v0.1.28 in the update window.',
    code: 'update.install version=0.1.28 window=night actor=system evt=evt_9a20',
  },
  {
    id: 'evt_9a1c',
    at: 'Today 07:41:50',
    who: 'Mac mini',
    kind: 'machine',
    text: 'Mac mini reported its Tart VM image is current.',
    code: 'agent.report machine=macmini image=macos15-xcode16 digest=sha256:3be1 evt=evt_9a1c',
  },
  {
    id: 'evt_98c4',
    at: 'Yesterday 22:10',
    who: 'luis-mc',
    kind: 'person',
    text: 'luis-mc turned the pool on for lan-link.',
    code: 'repo.enable repo=luis-mc/lan-link mode=self actor=luis-mc evt=evt_98c4',
  },
  {
    id: 'evt_98b0',
    at: 'Yesterday 21:55',
    who: 'Windows build box',
    kind: 'machine',
    text: 'Windows build box reported a restart for Windows updates.',
    code: 'agent.report machine=winbuild reason=reboot kb=KB5048652 evt=evt_98b0',
  },
];

// ---------------------------------------------------------------------------------------------------------------
// State

export type RunnerPhase =
  | 'creating'
  | 'registering'
  | 'online'
  | 'paused'
  | 'draining'
  | 'drained'
  | 'removing'
  | 'removed';

export interface AddedRunner {
  name: string;
  machineId: string;
  labels: readonly string[];
  phase: RunnerPhase;
}

export interface RepoPool {
  repo: string;
  /** How runs-on gets changed: by crsp with a pull request, or by the person. */
  how: 'pr' | 'self';
  pr?: {
    n: number;
    phase: 'reading' | 'branch' | 'commit' | 'opening' | 'open' | 'merging' | 'merged';
  };
  added: boolean;
}

export type LeftoverPhase = 'idle' | 'confirm' | 'running' | 'gone';

export interface Store {
  range: RangeId;
  settings: Record<string, string>;
  audit: readonly AuditEntry[];
  /** Fix ids that were run (a fix is done when its id is here). */
  fixed: Readonly<Record<string, true>>;
  busy: Readonly<Record<string, true>>;
  checking: boolean;
  checkedAt: string;
  leftover: { phase: LeftoverPhase; done: number };
  repos: Readonly<Record<string, RepoPool>>;
  runners: Readonly<Record<string, RunnerPhase>>;
  added: readonly AddedRunner[];
  machinesAdded: readonly {
    id: string;
    name: string;
    os: string;
    phase: 'waiting' | 'connected' | 'runners' | 'ready';
  }[];
  applied: Readonly<Record<string, true>>;
  /** Actions settings fixed by asking for the App permission (repo -> phase). */
  perm: Readonly<Record<string, 'asking' | 'ok'>>;
}

let state: Store = {
  range: '14d',
  settings: Object.fromEntries(SETTING_DEFS.map((d) => [d.key, d.value])),
  audit: INITIAL_AUDIT,
  fixed: {},
  busy: {},
  checking: false,
  checkedAt: '',
  leftover: { phase: 'idle', done: 0 },
  repos: {},
  runners: {},
  added: [],
  machinesAdded: [],
  applied: {},
  perm: {},
};

const listeners = new Set<() => void>();
function set(patch: Partial<Store> | ((s: Store) => Partial<Store>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
}
const after = (ms: number, fn: () => void) => void window.setTimeout(fn, ms);

export function useStore(): Store {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

let evt = 0x9b00;
/** The simulated clock is not known to the store, so the audit time is the browser's own. */
function now(): string {
  const d = new Date();
  return `Today ${[d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(':')}`;
}
export function log(entry: Omit<AuditEntry, 'id' | 'at'>) {
  evt += 1;
  const id = `evt_${evt.toString(16)}`;
  set((s) => ({
    audit: [{ ...entry, id, at: now(), code: `${entry.code} evt=${id}` }, ...s.audit],
  }));
}

// ---------------------------------------------------------------------------------------------------------------
// Actions

export const setRange = (range: RangeId) => set({ range });

export function saveSetting(key: string, value: string) {
  const d = SETTING_DEFS.find((x) => x.key === key);
  if (!d) return;
  const old = state.settings[key] ?? '';
  set((s) => ({ settings: { ...s.settings, [key]: value } }));
  if (old !== value)
    log({
      kind: 'person',
      who: 'luis-mc',
      text: `luis-mc set ${d.name} from ${d.show(old)} to ${d.show(value)}.`,
      code: `settings.set key=${key} old=${old} new=${value} actor=luis-mc`,
    });
}

/** Run a fix: busy for a moment, then it is done and its check is green. */
export function runFix(id: string, ms: number, audit?: Omit<AuditEntry, 'id' | 'at'>) {
  if (state.busy[id] || state.fixed[id]) return;
  set((s) => ({ busy: { ...s.busy, [id]: true } }));
  after(ms, () => {
    set((s) => {
      const busy = { ...s.busy };
      delete busy[id];
      return { busy, fixed: { ...s.fixed, [id]: true } };
    });
    if (audit) log(audit);
  });
}

export function runChecks() {
  if (state.checking) return;
  set({ checking: true });
  after(1400, () => set({ checking: false, checkedAt: now().replace('Today ', '') }));
}

export const LEFTOVER_COUNT = 22;
export function leftoverStep(phase: LeftoverPhase) {
  set((s) => ({ leftover: { ...s.leftover, phase } }));
}
export function removeLeftovers() {
  set({ leftover: { phase: 'running', done: 0 } });
  const tick = () => {
    if (state.leftover.phase !== 'running') return;
    const done = state.leftover.done + 1;
    if (done >= LEFTOVER_COUNT) {
      set({ leftover: { phase: 'gone', done } });
      log({
        kind: 'person',
        who: 'luis-mc',
        text: `luis-mc removed ${LEFTOVER_COUNT} runner services and folders left by an older install.`,
        code: `runner.cleanup items=${LEFTOVER_COUNT} actor=luis-mc`,
      });
      return;
    }
    set({ leftover: { phase: 'running', done } });
    after(230, tick);
  };
  after(300, tick);
}

// runners ------------------------------------------------------------------------------------------------------

export function setRunnerPhase(name: string, phase: RunnerPhase) {
  const isAdded = state.added.some((r) => r.name === name);
  const apply = (p: RunnerPhase) =>
    set((s) =>
      isAdded
        ? { added: s.added.map((r) => (r.name === name ? { ...r, phase: p } : r)) }
        : { runners: { ...s.runners, [name]: p } },
    );
  apply(phase);
  if (phase === 'draining') after(2600, () => apply('drained'));
  if (phase === 'removing')
    after(1100, () => {
      apply('removed');
    });
}

let runnerSeq = 7;
export function addRunners(machineId: string, count: number, labels: readonly string[]) {
  const made: AddedRunner[] = Array.from({ length: count }, () => {
    runnerSeq += 1;
    return {
      name: `${machineId}-pool-${runnerSeq}-r${1298241000 + runnerSeq * 17}`,
      machineId,
      labels,
      phase: 'creating' as const,
    };
  });
  set((s) => ({ added: [...s.added, ...made] }));
  made.forEach((r, i) => {
    after(700 * (i + 1), () => setRunnerPhase(r.name, 'registering'));
    after(700 * (i + 1) + 800, () => setRunnerPhase(r.name, 'online'));
  });
  log({
    kind: 'person',
    who: 'luis-mc',
    text: `luis-mc added ${count} runner${count > 1 ? 's' : ''} to ${machineId}.`,
    code: `runner.create machine=${machineId} count=${count} labels=${labels.join('+')} actor=luis-mc`,
  });
}

export function addMachine(id: string, name: string, os: string) {
  set((s) => ({
    machinesAdded: [
      ...s.machinesAdded.filter((m) => m.id !== id),
      { id, name, os, phase: 'waiting' as const },
    ],
  }));
  const go = (phase: 'connected' | 'runners' | 'ready', ms: number) =>
    after(ms, () =>
      set((s) => ({
        machinesAdded: s.machinesAdded.map((m) => (m.id === id ? { ...m, phase } : m)),
      })),
    );
  go('connected', 1600);
  go('runners', 3000);
  go('ready', 4600);
  after(4700, () =>
    log({
      kind: 'machine',
      who: name,
      text: `${name} joined the pool with 2 runners.`,
      code: `agent.join machine=${id} os=${os} runners=2`,
    }),
  );
}

// repositories -------------------------------------------------------------------------------------------------

let prSeq = 30;
export function addRepo(repo: string, how: 'pr' | 'self') {
  const n = how === 'pr' ? ++prSeq : undefined;
  set((s) => ({
    repos: {
      ...s.repos,
      [repo]: {
        repo,
        how,
        added: true,
        ...(n ? { pr: { n, phase: 'reading' as const } } : {}),
      },
    },
  }));
  log({
    kind: 'person',
    who: 'luis-mc',
    text: `luis-mc turned the pool on for ${repo.replace(/^[^/]+\//, '')}${how === 'pr' ? ' and let crsp change runs-on with a pull request' : ' and will change runs-on by hand'}.`,
    code: `repo.enable repo=${repo} mode=${how} actor=luis-mc`,
  });
  if (how !== 'pr') return;
  const phases = ['branch', 'commit', 'opening', 'open'] as const;
  phases.forEach((p, i) => after(800 * (i + 1), () => setPr(repo, p)));
}
function setPr(repo: string, phase: NonNullable<RepoPool['pr']>['phase']) {
  set((s) => {
    const r = s.repos[repo];
    if (!r?.pr) return {};
    return { repos: { ...s.repos, [repo]: { ...r, pr: { ...r.pr, phase } } } };
  });
}
export function mergePr(repo: string) {
  setPr(repo, 'merging');
  after(1400, () => setPr(repo, 'merged'));
}
export function setHow(repo: string, how: 'pr' | 'self') {
  set((s) => {
    const r = s.repos[repo];
    return {
      repos: {
        ...s.repos,
        [repo]: { repo, added: r?.added ?? false, ...(r?.pr ? { pr: r.pr } : {}), how },
      },
    };
  });
  log({
    kind: 'person',
    who: 'luis-mc',
    text: `luis-mc set how runs-on changes for ${repo.replace(/^[^/]+\//, '')} to ${how === 'pr' ? 'crsp, with a pull request' : 'by hand'}.`,
    code: `repo.runs_on_mode repo=${repo} mode=${how} actor=luis-mc`,
  });
}
/** Open the pull request for a repository that was set to "by hand" earlier, from its page. */
export function openPrFor(repo: string) {
  setHow(repo, 'pr');
  const n = ++prSeq;
  set((s) => {
    const r = s.repos[repo];
    return {
      repos: {
        ...s.repos,
        [repo]: {
          repo,
          added: r?.added ?? false,
          how: 'pr' as const,
          pr: { n, phase: 'reading' as const },
        },
      },
    };
  });
  (['branch', 'commit', 'opening', 'open'] as const).forEach((p, i) =>
    after(800 * (i + 1), () => setPr(repo, p)),
  );
}

export function askPermission(repo: string) {
  set((s) => ({ perm: { ...s.perm, [repo]: 'asking' as const } }));
  after(1800, () => {
    set((s) => ({ perm: { ...s.perm, [repo]: 'ok' as const } }));
    log({
      kind: 'person',
      who: 'luis-mc',
      text: `luis-mc allowed the crsp App to read Actions settings of ${repo.replace(/^[^/]+\//, '')}.`,
      code: `app.permission repo=${repo} actions=read actor=luis-mc`,
    });
  });
}

export function applySuggestion(id: string, text: string) {
  set((s) => ({ busy: { ...s.busy, [id]: true } }));
  after(1500, () => {
    set((s) => {
      const busy = { ...s.busy };
      delete busy[id];
      return { busy, applied: { ...s.applied, [id]: true } };
    });
    log({
      kind: 'person',
      who: 'luis-mc',
      text: `luis-mc applied: ${text}`,
      code: `suggestion.apply id=${id} actor=luis-mc`,
    });
  });
}

export { clock };

// ---------------------------------------------------------------------------------------------------------------
// LOOK142: demo data of the run and job pages (runs7.tsx). Four runs, one per preset, and one commit with its checks.
// Presets (?preset=...): runfail, runlive, runwait, runok, checks. Times are local clock words, not the simulated clock.

export type R7State =
  'passed' | 'failed' | 'running' | 'waiting' | 'queued' | 'skipped' | 'cancelled';
export type R7Kind = 'plain' | 'error' | 'warn' | 'notice' | 'group' | 'noise' | 'debug';
export interface R7Line {
  text: string;
  kind: R7Kind;
}
export interface R7Step {
  n: number;
  name: string;
  state: 'passed' | 'failed' | 'running' | 'pending' | 'skipped';
  secs: number;
  /** Set up and clean-up steps: folded together, their lines are mostly noise. */
  quiet?: boolean;
  lines: readonly R7Line[];
}
/** The fixed list of reasons a job waits. The page shows the reason and its one next action. */
export type R7WaitId =
  | 'no_runner'
  | 'busy'
  | 'fork_approval'
  | 'reviewer'
  | 'concurrency'
  | 'layer'
  | 'drained';
export const R7_WAITS: Readonly<
  Record<
    R7WaitId,
    { word: string; sentence: string; next: string; done: string; external?: boolean }
  >
> = {
  no_runner: {
    word: 'No runner fits',
    sentence:
      'The job asks for the label crsp-gpu, and no machine in the pool has it. It will wait until one does.',
    next: 'Add the label to a machine',
    done: 'Opened Setup, runners. Add crsp-gpu to a machine and the job starts by itself.',
  },
  busy: {
    word: 'Machines busy',
    sentence:
      'Every slot that fits is in use: GameRoomPC runs 4 of 4 jobs. This job is third in line and should start in about 3 minutes.',
    next: 'Wait for a slot',
    done: 'You will get a notice when it starts. Nothing else to do.',
  },
  fork_approval: {
    word: 'Waits for approval',
    sentence:
      'The pull request comes from a fork (alice-w/moobable). GitHub does not run its code until a person with write access approves.',
    next: 'Approve on GitHub',
    done: 'GitHub opened. After you approve, this job queues within a second.',
    external: true,
  },
  reviewer: {
    word: 'Waits for a reviewer',
    sentence:
      'The environment production needs a review before this job runs. Reviewers: platform-team. Asked 12 minutes ago.',
    next: 'Review on GitHub',
    done: 'GitHub opened. After the review, this job queues within a second.',
    external: true,
  },
  concurrency: {
    word: 'Waits for another run',
    sentence:
      'The concurrency group deploy-main allows one run at a time. Run #8142 is deploying now; this run starts when it ends (about 4 minutes).',
    next: 'Open the run it waits for',
    done: 'Opened run #8142.',
  },
  layer: {
    word: 'Image layer being built',
    sentence:
      'The machine builds the node-24 layer for this job (3 of 5 steps, about 2 minutes left). It starts right after.',
    next: 'Wait for the layer',
    done: 'You will get a notice when it starts. Nothing else to do.',
  },
  drained: {
    word: 'Machine drained',
    sentence:
      'WinBuild is drained for a restart, and it is the only machine with the label windows. It is expected back at 09:40.',
    next: 'Resume the machine',
    done: 'Opened the machine. Press Resume there to take jobs again.',
  },
};

export interface R7Use {
  /** One sample per 20 s: cpu %, memory %, disk %. */
  cpu: readonly number[];
  mem: readonly number[];
  disk: readonly number[];
  /** The size label the job ran on, its capacity, and the peaks. */
  label: string;
  cpus: number;
  gb: number;
  peakCpu: number;
  peakMemGb: number;
}
export interface R7Job {
  id: string;
  name: string;
  /** Matrix group name when the job is one copy of a matrix. */
  group?: string;
  state: R7State;
  needs: readonly string[];
  /** Why it waits, when it waits. */
  wait?: R7WaitId;
  machine: string;
  size: string;
  bootSecs: number;
  queueSecs: number;
  runSecs: number;
  savedMin: number;
  steps: readonly R7Step[];
  use?: R7Use;
  summary?: string;
}
export interface R7Annotation {
  level: 'error' | 'warning' | 'notice';
  file: string;
  line: number;
  text: string;
  job: string;
}
export interface R7Artifact {
  name: string;
  size: string;
  expires: string;
}
export interface R7Run {
  id: number;
  repo: string;
  workflow: string;
  title: string;
  branch: string;
  trigger: string;
  by: string;
  attempt: number;
  sha: string;
  pr?: number;
  state: R7State;
  startedAt: string;
  endedAt?: string;
  jobs: readonly R7Job[];
  annotations: readonly R7Annotation[];
  artifacts: readonly R7Artifact[];
  cache: readonly { key: string; hit: boolean; size: string; job: string }[];
  /** Run summaries from the jobs, as lines of text (shown folded). */
  runningFor?: string;
}

const L = (text: string, kind: R7Kind = 'plain'): R7Line => ({ text, kind });
const noise = (n: number, what: string): R7Line[] =>
  Array.from({ length: n }, (_, i) =>
    L(
      `${what} ${Math.min(100, Math.round(((i + 1) / n) * 100))}%  ${((i + 1) * 1.3).toFixed(1)} MB/s`,
      'noise',
    ),
  );
const setUp = (n: number, runner: string): R7Step => ({
  n,
  name: 'Set up job',
  state: 'passed',
  secs: 2,
  quiet: true,
  lines: [
    L('Current runner version: 2.330.0'),
    L(`Runner name: ${runner}`, 'noise'),
    L('Runner group name: crsp-pool', 'noise'),
    L('Operating System: Ubuntu 24.04.2 LTS', 'noise'),
    L('Secret source: Actions', 'noise'),
    L('Prepare workflow directory', 'noise'),
    L('Prepare all required actions', 'noise'),
  ],
});
const checkout = (n: number, secs = 6): R7Step => ({
  n,
  name: 'Run actions/checkout@v5',
  state: 'passed',
  secs,
  lines: [
    L('Syncing repository: luis-mc/moobable'),
    L('Getting Git version info', 'noise'),
    L('Fetching the repository'),
    L('From https://github.com/luis-mc/moobable'),
    L(' * [new ref] 3fa91c2 -> pull/381/merge'),
    L('HEAD is now at 3fa91c2 Fix retry loop in checkout flow'),
  ],
});
const install = (n: number, secs = 31): R7Step => ({
  n,
  name: 'Install dependencies',
  state: 'passed',
  secs,
  lines: [
    L('Lockfile is up to date, resolution step is skipped'),
    L('Progress: resolved 0, reused 0, downloaded 0', 'noise'),
    ...noise(6, 'Downloading packages'),
    L('Packages: +1184'),
    L('Done in 29.6s'),
  ],
});
const post = (n: number): R7Step => ({
  n,
  name: 'Post Run actions/checkout@v5',
  state: 'passed',
  secs: 1,
  quiet: true,
  lines: [L('Post job cleanup.', 'noise'), L('Removing credentials', 'noise')],
});
const done = (n: number): R7Step => ({
  n,
  name: 'Complete job',
  state: 'passed',
  secs: 1,
  quiet: true,
  lines: [L('Cleaning up orphan processes', 'noise')],
});
const testLines = (failAt: number | null): R7Line[] => {
  const out: R7Line[] = [
    L('> moobable-web@0.42.0 test', 'group'),
    L('> vitest run --reporter=default'),
  ];
  const files = [
    'cart',
    'checkout',
    'retry',
    'coupons',
    'orders',
    'tax',
    'shipping',
    'session',
  ];
  files.forEach((f, i) => {
    out.push(L(` ✓ src/${f}/${f}.test.ts (${12 + i * 3} tests) ${40 + i * 17}ms`));
  });
  if (failAt === null) {
    out.push(
      L('Test Files  8 passed (8)'),
      L('Tests  125 passed (125)'),
      L('Duration  18.4s'),
    );
    return out;
  }
  out.push(
    L(' ❯ src/checkout/retry.test.ts (9 tests | 2 failed) 5012ms', 'warn'),
    L('   × retries a declined card twice, then stops 5003ms', 'error'),
    L('   × keeps the cart after the third decline 12ms', 'error'),
    L(''),
    L(
      ' FAIL  src/checkout/retry.test.ts > retries a declined card twice, then stops',
      'error',
    ),
    L('Error: Test timed out in 5000ms.', 'error'),
    L(
      'If this is a long-running test, pass a timeout value as the last argument or configure it globally.',
    ),
    L(' ❯ src/checkout/retry.test.ts:41:3', 'error'),
    L(''),
    L(
      ' FAIL  src/checkout/retry.test.ts > keeps the cart after the third decline',
      'error',
    ),
    L('AssertionError: expected 0 to be 3 // Object.is equality', 'error'),
    L(' ❯ src/checkout/retry.test.ts:58:25', 'error'),
    L(''),
    L('Test Files  1 failed | 7 passed (8)'),
    L('Tests  2 failed | 123 passed (125)'),
    L('Duration  21.9s'),
    L('##[error]Process completed with exit code 1.', 'error'),
  );
  return out;
};
const wave = (n: number, base: number, amp: number, phase = 0): number[] =>
  Array.from({ length: n }, (_, i) =>
    Math.max(
      2,
      Math.min(
        98,
        Math.round(base + amp * Math.sin((i + phase) / 2.3) + ((i * 7919) % 11) - 5),
      ),
    ),
  );
const use = (
  label: string,
  cpus: number,
  gb: number,
  cpu: number,
  mem: number,
  disk: number,
): R7Use => {
  const c = wave(24, cpu, 18);
  const m = wave(24, mem, 8, 3);
  return {
    cpu: c,
    mem: m,
    disk: wave(24, disk, 3, 5),
    label,
    cpus,
    gb,
    peakCpu: Math.max(...c),
    peakMemGb: Math.round((Math.max(...m) / 100) * gb * 10) / 10,
  };
};
const job = (
  id: string,
  name: string,
  state: R7State,
  needs: string[],
  steps: R7Step[],
  more: Partial<R7Job> = {},
): R7Job => ({
  id,
  name,
  state,
  needs,
  machine: 'GameRoomPC',
  size: 'medium',
  bootSecs: 4,
  queueSecs: 9,
  runSecs: steps.reduce((a, s) => a + s.secs, 0),
  savedMin: Math.max(1, Math.round(steps.reduce((a, s) => a + s.secs, 0) / 60)),
  steps,
  ...more,
});
const okSteps = (secs: number, name = 'Build'): R7Step[] => [
  setUp(1, 'gameroompc-pool-2'),
  checkout(2),
  install(3),
  {
    n: 4,
    name,
    state: 'passed',
    secs,
    lines: [L(`> ${name.toLowerCase()}`, 'group'), L('built in 41s'), L('0 warnings')],
  },
  post(5),
  done(6),
];

const BASE = { repo: 'luis-mc/moobable', workflow: 'CI', sha: '3fa91c2' } as const;

const failJobs: R7Job[] = [
  job('lint', 'lint', 'passed', [], okSteps(14, 'Lint'), { size: 'small' }),
  job('build-linux', 'build (linux, x64)', 'passed', ['lint'], okSteps(52), {
    group: 'build',
  }),
  job('build-windows', 'build (windows, x64)', 'passed', ['lint'], okSteps(88), {
    group: 'build',
    machine: 'WinBuild',
    size: 'large',
  }),
  job('build-macos', 'build (macos, arm64)', 'passed', ['lint'], okSteps(71), {
    group: 'build',
    machine: 'Mac mini',
  }),
  job(
    'test-22',
    'test (node 22)',
    'passed',
    ['build-linux', 'build-windows', 'build-macos'],
    [
      setUp(1, 'gameroompc-pool-1'),
      checkout(2),
      install(3),
      { n: 4, name: 'Unit tests', state: 'passed', secs: 24, lines: testLines(null) },
      post(5),
      done(6),
    ],
    { group: 'test', use: use('medium', 2, 4, 54, 41, 22) },
  ),
  job(
    'test-24',
    'test (node 24)',
    'failed',
    ['build-linux', 'build-windows', 'build-macos'],
    [
      setUp(1, 'gameroompc-pool-3'),
      checkout(2),
      install(3),
      { n: 4, name: 'Unit tests', state: 'failed', secs: 22, lines: testLines(1) },
      { n: 5, name: 'Upload coverage', state: 'skipped', secs: 0, lines: [] },
      post(6),
      done(7),
    ],
    {
      group: 'test',
      use: use('large', 4, 8, 22, 24, 21),
      summary:
        '### Unit tests\n2 failed, 123 passed (node 24)\n- retries a declined card twice, then stops (timed out)\n- keeps the cart after the third decline',
    },
  ),
  job('e2e', 'e2e', 'skipped', ['test-22', 'test-24'], [], {}),
  job('preview', 'deploy preview', 'skipped', ['e2e'], [], {}),
];

const liveJobs: R7Job[] = [
  job('lint', 'lint', 'passed', [], okSteps(14, 'Lint'), { size: 'small' }),
  job('build', 'build', 'passed', ['lint'], okSteps(52)),
  job(
    'e2e',
    'e2e (chromium)',
    'running',
    ['build'],
    [
      setUp(1, 'gameroompc-pool-2'),
      checkout(2),
      install(3),
      {
        n: 4,
        name: 'Install browsers',
        state: 'passed',
        secs: 19,
        lines: [
          L('Downloading Chromium 141.0', 'noise'),
          ...noise(8, 'Downloading Chromium'),
          L('Chromium 141.0 downloaded'),
        ],
      },
      {
        n: 5,
        name: 'Run end-to-end specs',
        state: 'running',
        secs: 74,
        lines: [
          L('> playwright test --project=chromium', 'group'),
          L('Running 96 tests using 4 workers'),
          ...Array.from({ length: 38 }, (_, i) =>
            i === 17
              ? L(
                  '  ! [chromium] › cart.spec.ts:44 › coupon code is applied (retry #1)',
                  'warn',
                )
              : L(
                  `  ✓ [chromium] › ${['cart', 'search', 'login', 'orders'][i % 4]}.spec.ts:${10 + i} › step ${i + 1} (${400 + i * 23} ms)`,
                ),
          ),
        ],
      },
      { n: 6, name: 'Upload report', state: 'pending', secs: 0, lines: [] },
      {
        n: 7,
        name: 'Post Run actions/checkout@v5',
        state: 'pending',
        secs: 0,
        quiet: true,
        lines: [],
      },
    ],
    {
      size: 'large',
      use: use('large', 4, 8, 63, 52, 24),
      runSecs: 118,
      summary: '### End-to-end\n38 of 96 specs done, 1 retried',
    },
  ),
  job(
    'e2e-firefox',
    'e2e (firefox)',
    'running',
    ['build'],
    [
      setUp(1, 'gameroompc-pool-4'),
      checkout(2),
      {
        n: 3,
        name: 'Run end-to-end specs',
        state: 'running',
        secs: 61,
        lines: [
          L('Running 96 tests using 4 workers'),
          L('  ✓ [firefox] › cart.spec.ts:10 › step 1 (512 ms)'),
        ],
      },
    ],
    { group: 'e2e', size: 'large' },
  ),
  job('preview', 'deploy preview', 'queued', ['e2e', 'e2e-firefox'], [], {}),
];

const waitIds: R7WaitId[] = [
  'busy',
  'no_runner',
  'fork_approval',
  'reviewer',
  'concurrency',
  'layer',
  'drained',
];
const waitJobs: R7Job[] = [
  job('lint', 'lint', 'passed', [], okSteps(14, 'Lint'), { size: 'small' }),
  ...waitIds.map((w, i) =>
    job(
      `w-${w}`,
      [
        'build',
        'gpu render',
        'fork tests',
        'deploy production',
        'release notes',
        'image build',
        'windows build',
      ][i] ?? w,
      'waiting',
      ['lint'],
      [],
      {
        wait: w,
        queueSecs: 40 + i * 70,
        size: w === 'no_runner' ? 'xl' : 'medium',
      },
    ),
  ),
];

const okJobs: R7Job[] = [
  job('lint', 'lint', 'passed', [], okSteps(14, 'Lint'), { size: 'small' }),
  job('build', 'build', 'passed', ['lint'], okSteps(52), {
    use: use('large', 4, 8, 28, 18, 20),
    summary: '### Build\nBundle size 412 kB (down 3 kB)',
  }),
  job(
    'test',
    'test',
    'passed',
    ['build'],
    [
      setUp(1, 'gameroompc-pool-1'),
      checkout(2),
      install(3),
      { n: 4, name: 'Unit tests', state: 'passed', secs: 24, lines: testLines(null) },
      post(5),
      done(6),
    ],
    { use: use('medium', 2, 4, 71, 74, 22) },
  ),
  job('e2e', 'e2e', 'passed', ['test'], okSteps(96, 'End-to-end specs')),
];

const runUse = (cacheJob: string) => [
  { key: 'pnpm-store-linux-3fa91', hit: true, size: '412 MB', job: cacheJob },
  { key: 'playwright-1.57-linux', hit: true, size: '188 MB', job: cacheJob },
  { key: 'vite-build-linux-3fa91', hit: false, size: '0 MB', job: cacheJob },
];

export const R7_RUNS: readonly R7Run[] = [
  {
    ...BASE,
    id: 8141,
    title: 'Fix retry loop in checkout flow',
    branch: 'feature/retry-loop',
    trigger: 'pull request #381',
    pr: 381,
    by: 'mira-d',
    attempt: 2,
    state: 'failed',
    startedAt: '09:02',
    endedAt: '09:14',
    jobs: failJobs,
    annotations: [
      {
        level: 'error',
        file: 'src/checkout/retry.test.ts',
        line: 41,
        text: 'Test timed out in 5000ms.',
        job: 'test-24',
      },
      {
        level: 'error',
        file: 'src/checkout/retry.test.ts',
        line: 58,
        text: 'expected 0 to be 3 (Object.is equality)',
        job: 'test-24',
      },
      {
        level: 'warning',
        file: 'src/checkout/retry.ts',
        line: 12,
        text: 'Unused variable lastError.',
        job: 'lint',
      },
      {
        level: 'warning',
        file: 'src/checkout/retry.ts',
        line: 77,
        text: 'Prefer const over let.',
        job: 'lint',
      },
      {
        level: 'notice',
        file: 'package.json',
        line: 1,
        text: 'Node 24 is used for this job.',
        job: 'test-24',
      },
    ],
    artifacts: [
      { name: 'coverage-node22', size: '3.1 MB', expires: 'deleted in 6 days' },
      { name: 'build-linux', size: '41 MB', expires: 'deleted in 6 days' },
      { name: 'build-windows', size: '58 MB', expires: 'deleted in 6 days' },
    ],
    cache: runUse('build (linux, x64)'),
  },
  {
    ...BASE,
    id: 8142,
    title: 'Speed up the product search',
    branch: 'main',
    trigger: 'push',
    by: 'luis-mc',
    attempt: 1,
    sha: '9b3d0e7',
    state: 'running',
    startedAt: '10:31',
    runningFor: '3 min 12 s',
    jobs: liveJobs,
    annotations: [
      {
        level: 'warning',
        file: 'e2e/cart.spec.ts',
        line: 44,
        text: 'Passed on retry 1: coupon code is applied.',
        job: 'e2e',
      },
    ],
    artifacts: [],
    cache: runUse('build'),
  },
  {
    ...BASE,
    id: 8143,
    title: 'Release 0.43.0',
    branch: 'release/0.43',
    trigger: 'pull request #384 from a fork',
    pr: 384,
    by: 'alice-w',
    attempt: 1,
    sha: 'c71e4a8',
    state: 'waiting',
    startedAt: '09:31',
    runningFor: '9 min',
    jobs: waitJobs,
    annotations: [],
    artifacts: [],
    cache: [],
  },
  {
    ...BASE,
    id: 8144,
    title: 'Update the shipping rates table',
    branch: 'main',
    trigger: 'push',
    by: 'mira-d',
    attempt: 1,
    sha: 'e4402b9',
    state: 'passed',
    startedAt: '08:11',
    endedAt: '08:17',
    jobs: okJobs,
    annotations: [
      {
        level: 'notice',
        file: 'src/shipping/rates.ts',
        line: 3,
        text: 'Rates updated for 2027.',
        job: 'build',
      },
    ],
    artifacts: [
      { name: 'playwright-report', size: '9.4 MB', expires: 'deleted in 29 days' },
    ],
    cache: runUse('build'),
  },
];
export const r7Run = (id: number | string): R7Run =>
  R7_RUNS.find((r) => String(r.id) === String(id)) ?? (R7_RUNS[0] as R7Run);

export interface R7Check {
  id: string;
  name: string;
  where: string;
  state: R7State;
  secs: number;
  required: boolean;
  /** Where it opens in crsp: a job page, a run page, or nothing (a check from outside GitHub Actions). */
  run?: number;
  job?: string;
  note: string;
}
export const R7_COMMIT = {
  sha: '3fa91c2',
  repo: 'luis-mc/moobable',
  message: 'Fix retry loop in checkout flow',
  pr: 381,
  branch: 'feature/retry-loop',
};
export const R7_CHECKS: readonly R7Check[] = [
  {
    id: 'c1',
    name: 'CI / test (node 24)',
    where: 'GitHub Actions on crsp',
    state: 'failed',
    secs: 138,
    required: true,
    run: 8141,
    job: 'test-24',
    note: 'Failed at Unit tests: 2 tests failed',
  },
  {
    id: 'c2',
    name: 'CI / e2e',
    where: 'GitHub Actions on crsp',
    state: 'skipped',
    secs: 0,
    required: true,
    run: 8141,
    job: 'e2e',
    note: 'Skipped because test failed',
  },
  {
    id: 'c3',
    name: 'Docs / links',
    where: 'GitHub Actions on crsp',
    state: 'waiting',
    secs: 0,
    required: false,
    run: 8143,
    note: 'Waits for a machine with the label windows',
  },
  {
    id: 'c4',
    name: 'CI / lint',
    where: 'GitHub Actions on crsp',
    state: 'passed',
    secs: 31,
    required: true,
    run: 8141,
    job: 'lint',
    note: 'Passed',
  },
  {
    id: 'c5',
    name: 'CI / build (linux, x64)',
    where: 'GitHub Actions on crsp',
    state: 'passed',
    secs: 94,
    required: true,
    run: 8141,
    job: 'build-linux',
    note: 'Passed',
  },
  {
    id: 'c6',
    name: 'CI / build (windows, x64)',
    where: 'GitHub Actions on crsp',
    state: 'passed',
    secs: 131,
    required: true,
    run: 8141,
    job: 'build-windows',
    note: 'Passed',
  },
  {
    id: 'c7',
    name: 'CI / build (macos, arm64)',
    where: 'GitHub Actions on crsp',
    state: 'passed',
    secs: 112,
    required: true,
    run: 8141,
    job: 'build-macos',
    note: 'Passed',
  },
  {
    id: 'c8',
    name: 'CI / test (node 22)',
    where: 'GitHub Actions on crsp',
    state: 'passed',
    secs: 121,
    required: true,
    run: 8141,
    job: 'test-22',
    note: 'Passed',
  },
  {
    id: 'c9',
    name: 'CodeQL',
    where: 'GitHub-hosted runner',
    state: 'passed',
    secs: 402,
    required: false,
    note: 'Runs on GitHub, not on the pool',
  },
];

/** Notices of the run pages (D224): one per run, the failures of one run batched, back to green only after a failure. */
export const R7_NOTICES = [
  {
    id: 'n2',
    at: 'Today 09:14',
    kind: 'failed' as const,
    title: 'CI on feature/retry-loop failed',
    text: 'moobable run #8141: 1 of 8 jobs failed: test (node 24) at step Unit tests, 2 tests failed.',
    run: 8141,
    job: 'test-24',
    step: 4,
  },
  {
    id: 'n1',
    at: 'Today 08:17',
    kind: 'green' as const,
    title: 'CI on main is green again',
    text: 'moobable run #8144 passed. The last failure on main was run #8130 at 07:48.',
    run: 8144,
    job: 'e2e',
    step: 4,
  },
] as const;

/** Failures ranked by repository and workflow (Analytics > Run failures). */
export const R7_FAILURES = [
  { repo: 'luis-mc/moobable', workflow: 'CI', runs: 212, failed: 31, flaky: 9 },
  {
    repo: 'luis-mc/personal-finances-management',
    workflow: 'CI',
    runs: 148,
    failed: 17,
    flaky: 11,
  },
  { repo: 'luis-mc/moobable', workflow: 'Release', runs: 24, failed: 5, flaky: 0 },
  {
    repo: 'luis-mc/shared-product-framework',
    workflow: 'Build',
    runs: 96,
    failed: 7,
    flaky: 2,
  },
  { repo: 'luis-mc/home-automation', workflow: 'Lint', runs: 61, failed: 1, flaky: 0 },
] as const;
export const R7_FLAKE_TREND = [9, 11, 8, 12, 14, 10, 9, 7, 8, 11, 13, 12, 9, 8];

/** `?preset=` opens one of these (runs7.tsx redirects). */
export const R7_PRESETS = [
  {
    id: 'runfail',
    label: 'Run failed',
    to: '/pool/runs7/8141',
    note: 'Failure first, job graph with matrix, re-run and stop',
  },
  {
    id: 'runlive',
    label: 'Job running',
    to: '/pool/runs7/8142/jobs/e2e',
    note: 'Live log that follows the tail, steps with live timers',
  },
  {
    id: 'runwait',
    label: 'Jobs waiting',
    to: '/pool/runs7/8143',
    note: 'Seven jobs, one for each reason a job waits',
  },
  {
    id: 'runok',
    label: 'Run passed',
    to: '/pool/runs7/8144',
    note: 'Everything green; artifacts, summaries, cache',
  },
  {
    id: 'checks',
    label: 'Checks',
    to: '/pool/runs7/checks/3fa91c2',
    note: 'Every check of one commit, failures first',
  },
] as const;

/** The job of a run by id; the first job when the id is unknown (a stale link). */
export function r7Job(run: R7Run, id: string): R7Job {
  const j = run.jobs.find((x) => x.id === id) ?? run.jobs[0];
  if (!j) throw new Error(`run ${run.id} has no jobs`);
  return j;
}
