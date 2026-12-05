// LOOK122: the prototype's own memory. The simulated clock (sim.tsx) says what the pool does; this store says what the
// person did to it in this session: settings saved, fixes run, runners added or paused, repositories added, the
// Analytics range. Every action takes a moment (a timer) so the page can show its busy state and then its result.
// Review only, never shipped; it never calls a controller.
import { useSyncExternalStore } from 'react';
import { clock } from './data';
import { demoOn } from './demo';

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
    kind: 'machine',
    text: 'crsp installed v0.1.28 in the update window.',
    code: 'update.install version=0.1.28 window=night actor=system evt=evt_9a20',
  },
  {
    id: 'evt_9a1e',
    at: 'Today 07:45:12',
    who: 'crsp',
    kind: 'machine',
    text: 'crsp cleared 3.2 GB of old Go build cache on Linux server to keep 20% of the disk free.',
    code: 'cache.evict machine=linuxsrv kind=go freed=3.2GB reason=low_disk actor=system',
  },
  {
    id: 'evt_9a1d',
    at: 'Today 07:42:31',
    who: 'crsp',
    kind: 'machine',
    text: 'crsp made 2 runners on Mac mini and registered them with GitHub.',
    code: 'runner.create machine=macmini count=2 backend=tart-vm actor=system',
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
    id: 'evt_98c8',
    at: 'Yesterday 23:12',
    who: 'crsp',
    kind: 'machine',
    text: 'crsp rebuilt the crsp-linux image after Node 22 changed in a workflow.',
    code: 'image.build image=crsp-linux tag=24.04 reason=layer_changed actor=system',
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
  /** Suggestions the person hid for 7 days. */
  hidden: Readonly<Record<string, true>>;
  /** Actions settings fixed by asking for the App permission (repo -> phase). */
  perm: Readonly<Record<string, 'asking' | 'ok'>>;
  /** LOOK138: on/off states the person flipped in Setup (a machine stopped, a repository off, a drain waited longer). */
  flags: Readonly<Record<string, boolean>>;
  poolName: string;
}

let state: Store = {
  range: '14d',
  settings: Object.fromEntries(SETTING_DEFS.map((d) => [d.key, d.value])),
  audit: INITIAL_AUDIT,
  fixed: {},
  busy: {},
  checking: false,
  checkedAt: '',
  leftover: { phase: demoOn('leftovers') ? 'confirm' : 'idle', done: 0 },
  repos: {},
  runners: {},
  added: [],
  machinesAdded: [],
  applied: {},
  hidden: {},
  perm: {},
  flags: {},
  poolName: 'crsp-home',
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

/** LOOK138: flip a Setup on/off state after a moment (busy while it runs), and write the audit line. */
export function flip(
  key: string,
  value: boolean,
  ms: number,
  audit?: Omit<AuditEntry, 'id' | 'at'>,
) {
  if (state.busy[key]) return;
  set((s) => ({ busy: { ...s.busy, [key]: true } }));
  after(ms, () => {
    set((s) => {
      const busy = { ...s.busy };
      delete busy[key];
      return { busy, flags: { ...s.flags, [key]: value } };
    });
    if (audit) log(audit);
  });
}

export function renamePool(name: string) {
  const old = state.poolName;
  const next = name.trim();
  if (!next || next === old) return;
  set({ poolName: next });
  log({
    kind: 'person',
    who: 'luis-mc',
    text: `luis-mc renamed the pool from ${old} to ${next}.`,
    code: `pool.rename old=${old} new=${next} actor=luis-mc`,
  });
}

export function runChecks() {
  if (state.checking) return;
  set({ checking: true });
  after(1400, () => set({ checking: false, checkedAt: now().replace('Today ', '') }));
}

/** The Windows runner service on the build box (demo flag `service`): down until Start is pressed. */
export function serviceOf(s: Store): 'down' | 'starting' | 'up' {
  if (!demoOn('service') || s.fixed.service) return 'up';
  return s.busy.service ? 'starting' : 'down';
}

/** Press Start on the header banner (or Fix it in Doctor): the service starts, the banner goes. */
export function startService() {
  runFix('service', 2200, {
    kind: 'person',
    who: 'luis-mc',
    text: 'luis-mc started the runner service on Windows build box.',
    code: 'service.start machine=winbuild name=crsp-runner actor=luis-mc',
  });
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

export function hideSuggestion(id: string, title: string) {
  set((s) => ({ hidden: { ...s.hidden, [id]: true } }));
  log({
    kind: 'person',
    who: 'luis-mc',
    text: `luis-mc hid the suggestion "${title}" for 7 days.`,
    code: `suggestion.hide id=${id} days=7 actor=luis-mc`,
  });
}
export function showSuggestion(id: string) {
  set((s) => {
    const hidden = { ...s.hidden };
    delete hidden[id];
    return { hidden };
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

// ---------------------------------------------------------------------------------------------------------------
// LOOK137 (owner D214): what a machine reports about itself, as the live console machine page shows it. Demo values
// only. A value a system cannot report is left out (undefined) and the page says "unknown on <system>" once.

export interface DemoVolume {
  role: 'system' | 'data' | 'docker';
  /** The drive it lives on: volumes with the same drive are one row of the Disks table. */
  drive: string;
  path: string;
  sizeGb: number;
  freeGb: number;
  /** Days until it is full at today's pace; absent when free space is not falling. */
  days?: number | undefined;
}

export interface MachineHealth {
  reported: boolean;
  /** Set when the last report is old: the time it came. */
  reportAge?: string | undefined;
  uptime?: string | undefined;
  lastBoot?: string | undefined;
  unexpectedRestart: boolean;
  restartPending?: boolean | undefined;
  restartReasons: readonly string[];
  mayRestartNow?: boolean | undefined;
  mayHitJobs?: boolean | undefined;
  updatesWaiting?: number | undefined;
  activeHours?: string | undefined;
  autoUpdates?: string | undefined;
  onBattery?: boolean | undefined;
  sleep?: string | undefined;
  lastWake?: string | undefined;
  swapUsedGb?: number | undefined;
  swapTotalGb?: number | undefined;
  memoryKills?: number | undefined;
  memoryKillRecent?: boolean | undefined;
  lastMemoryKill?: string | undefined;
  killScopes: readonly { scope: 'Pool' | 'Job'; name: string; kills: number }[];
  rttMs?: number | undefined;
  lastHeartbeat?: string | undefined;
  reconnects24h?: number | undefined;
  github?:
    { ok: boolean; ms?: number | undefined; error?: string | undefined } | undefined;
  dns?: { ok: boolean; error?: string | undefined } | undefined;
  clockSkewS?: number | undefined;
  agent?: string | undefined;
  agentOld?: boolean | undefined;
  controller?: string | undefined;
  runnerApp?: string | undefined;
  runnerAppOld?: boolean | undefined;
  docker?: string | undefined;
  wsl?: string | undefined;
  /** What Docker uses on disk, in GB. */
  dockerUse?:
    { images: number; cache: number; volumes: number; containers: number } | undefined;
  tempC?: number | undefined;
  throttled?: boolean | undefined;
  load?: readonly [number, number, number] | undefined;
  stealPct?: number | undefined;
  volumes: readonly DemoVolume[];
}

const GOOD_NET = {
  rttMs: 14,
  reconnects24h: 0,
  github: { ok: true, ms: 62 },
  dns: { ok: true },
  clockSkewS: 0.4,
} as const;

const HEALTH_BASE: Record<string, MachineHealth> = {
  // Windows, all three disks on C:. Heat, load and CPU taken by the host are not reported by Windows here.
  gameroompc: {
    reported: true,
    uptime: '9 days 4 h',
    lastBoot: '25 Nov 2026, 03:41',
    unexpectedRestart: false,
    restartPending: false,
    restartReasons: [],
    mayRestartNow: false,
    mayHitJobs: false,
    updatesWaiting: 0,
    activeHours: '08:00 to 23:00',
    autoUpdates: 'on',
    onBattery: false,
    sleep: 'never goes to sleep',
    lastWake: '25 Nov 2026, 03:42',
    swapUsedGb: 2.1,
    swapTotalGb: 16,
    killScopes: [],
    lastHeartbeat: '07:53:30',
    agent: '1.14.2',
    controller: '1.14.2',
    runnerApp: '2.330.0',
    docker: '27.3.1',
    wsl: '2.4.8',
    dockerUse: { images: 21.4, cache: 9.8, volumes: 3.1, containers: 0.7 },
    ...GOOD_NET,
    volumes: [
      { role: 'system', drive: 'C:\\', path: 'C:\\Windows', sizeGb: 1863, freeGb: 702 },
      {
        role: 'data',
        drive: 'C:\\',
        path: 'C:\\ProgramData\\crsp',
        sizeGb: 1863,
        freeGb: 702,
      },
      {
        role: 'docker',
        drive: 'C:\\',
        path: 'C:\\Users\\luis\\AppData\\Local\\Docker\\wsl',
        sizeGb: 1863,
        freeGb: 702,
      },
    ],
  },
  macmini: {
    reported: true,
    uptime: '21 days 2 h',
    lastBoot: '13 Nov 2026, 05:12',
    unexpectedRestart: false,
    restartPending: false,
    restartReasons: [],
    mayRestartNow: false,
    mayHitJobs: false,
    updatesWaiting: 1,
    autoUpdates: 'download only',
    onBattery: false,
    sleep: 'never goes to sleep',
    lastWake: '13 Nov 2026, 05:13',
    swapUsedGb: 0.4,
    swapTotalGb: 4,
    memoryKills: 0,
    killScopes: [],
    lastHeartbeat: '07:53:31',
    agent: '1.14.2',
    controller: '1.14.2',
    runnerApp: '2.330.0',
    tempC: 52.3,
    throttled: false,
    load: [1.4, 1.2, 1.1],
    stealPct: 0,
    ...GOOD_NET,
    volumes: [
      { role: 'system', drive: '/', path: '/', sizeGb: 460, freeGb: 214, days: 61 },
      {
        role: 'data',
        drive: '/',
        path: '/Users/luis/crsp',
        sizeGb: 460,
        freeGb: 214,
        days: 61,
      },
    ],
  },
  // Linux with a separate data disk: crsp data and Docker live on /mnt/data, the system on /.
  linuxsrv: {
    reported: true,
    uptime: '48 days 11 h',
    lastBoot: '16 Oct 2026, 20:30',
    unexpectedRestart: false,
    restartPending: false,
    restartReasons: [],
    mayRestartNow: false,
    mayHitJobs: false,
    updatesWaiting: 3,
    autoUpdates: 'security updates only',
    onBattery: false,
    sleep: 'never goes to sleep',
    swapUsedGb: 0.2,
    swapTotalGb: 8,
    memoryKills: 1,
    memoryKillRecent: false,
    lastMemoryKill: '29 Nov 2026, 14:07',
    killScopes: [{ scope: 'Job', name: 'e2e-web (moobable)', kills: 1 }],
    lastHeartbeat: '07:53:31',
    agent: '1.14.2',
    controller: '1.14.2',
    runnerApp: '2.330.0',
    docker: '27.3.1',
    dockerUse: { images: 18.2, cache: 11.5, volumes: 2.4, containers: 0.4 },
    tempC: 61.8,
    throttled: false,
    load: [3.2, 2.9, 2.4],
    stealPct: 0,
    ...GOOD_NET,
    volumes: [
      { role: 'system', drive: '/', path: '/', sizeGb: 500, freeGb: 311 },
      {
        role: 'data',
        drive: '/mnt/data',
        path: '/mnt/data/crsp',
        sizeGb: 128,
        freeGb: 71,
        days: 38,
      },
      {
        role: 'docker',
        drive: '/mnt/data',
        path: '/var/lib/docker',
        sizeGb: 128,
        freeGb: 71,
        days: 38,
      },
    ],
  },
  winbuild: {
    reported: true,
    uptime: '6 days 9 h',
    lastBoot: '28 Nov 2026, 22:40',
    unexpectedRestart: false,
    restartPending: false,
    restartReasons: [],
    mayRestartNow: false,
    mayHitJobs: false,
    updatesWaiting: 0,
    activeHours: '07:00 to 22:00',
    autoUpdates: 'on',
    onBattery: false,
    sleep: 'never goes to sleep',
    lastWake: '28 Nov 2026, 22:42',
    swapUsedGb: 1.2,
    swapTotalGb: 6,
    killScopes: [],
    lastHeartbeat: '07:53:29',
    agent: '1.14.2',
    controller: '1.14.2',
    runnerApp: '2.330.0',
    ...GOOD_NET,
    volumes: [
      {
        role: 'system',
        drive: 'C:\\',
        path: 'C:\\Windows',
        sizeGb: 476,
        freeGb: 288,
        days: 54,
      },
      {
        role: 'data',
        drive: 'D:\\',
        path: 'D:\\crsp',
        sizeGb: 953,
        freeGb: 612,
        days: 90,
      },
    ],
  },
  rpi5: {
    reported: true,
    uptime: '33 days 6 h',
    lastBoot: '01 Nov 2026, 16:20',
    unexpectedRestart: false,
    restartPending: false,
    restartReasons: [],
    mayRestartNow: false,
    mayHitJobs: false,
    updatesWaiting: 0,
    autoUpdates: 'security updates only',
    onBattery: false,
    sleep: 'never goes to sleep',
    swapUsedGb: 0.9,
    swapTotalGb: 2,
    memoryKills: 0,
    killScopes: [],
    lastHeartbeat: '07:53:28',
    agent: '1.14.2',
    controller: '1.14.2',
    runnerApp: '2.330.0',
    tempC: 58.4,
    throttled: false,
    load: [0.6, 0.5, 0.5],
    stealPct: 0,
    ...GOOD_NET,
    volumes: [
      { role: 'system', drive: '/', path: '/', sizeGb: 931, freeGb: 702 },
      { role: 'data', drive: '/', path: '/mnt/nvme/crsp', sizeGb: 931, freeGb: 702 },
    ],
  },
};

/**
 * What a machine reports at second `t`. The presets bend it: Disk full (the Linux data disk, until Clean up now),
 * Offline (the Pi stops reporting), Draining (the Windows box has a restart pending, then restarts), Docker down.
 */
export function machineHealthAt(machineId: string, t: number, s: Store): MachineHealth {
  const b = HEALTH_BASE[machineId] ?? (HEALTH_BASE.gameroompc as MachineHealth);
  const q = new URLSearchParams(window.location.search).get('problem') ?? '';
  if (
    machineId === 'linuxsrv' &&
    !s.fixed.disk &&
    (q.includes('disk') || (t >= 300 && t < 325))
  ) {
    return {
      ...b,
      swapUsedGb: 6.1,
      volumes: b.volumes.map((v) =>
        v.drive === '/mnt/data' ? { ...v, freeGb: 8, days: 2 } : v,
      ),
    };
  }
  if (machineId === 'rpi5' && t >= 450 && t < 780) {
    return {
      ...b,
      reportAge: '07:57',
      lastHeartbeat: '07:53:28',
      github: undefined,
      dns: undefined,
      rttMs: undefined,
    };
  }
  if (machineId === 'winbuild' && t >= 640 && t < 790) {
    return {
      ...b,
      restartPending: true,
      restartReasons: ['Windows update'],
      mayRestartNow: true,
      mayHitJobs: t < 730,
      updatesWaiting: 2,
    };
  }
  if (machineId === 'winbuild' && t >= 790) {
    return {
      ...b,
      uptime: '3 min',
      lastBoot: '04 Dec 2026, 08:06',
      unexpectedRestart: false,
    };
  }
  if (machineId === 'gameroompc' && t >= 265 && t < 300 && !s.fixed.docker) {
    return { ...b, docker: undefined };
  }
  return b;
}

/** Job counts before the recording started, per window; the running pool adds its own jobs on top. */
export const STATS_BEFORE: Record<
  '24h' | '7d',
  {
    ok: number;
    failed: number;
    cancelled: number;
    timedOut: number;
    overMemory: number;
    stopped: number;
    busy: number;
  }
> = {
  '24h': {
    ok: 31,
    failed: 2,
    cancelled: 1,
    timedOut: 0,
    overMemory: 0,
    stopped: 0,
    busy: 38,
  },
  '7d': {
    ok: 212,
    failed: 14,
    cancelled: 6,
    timedOut: 2,
    overMemory: 1,
    stopped: 1,
    busy: 34,
  },
};

export { clock };
