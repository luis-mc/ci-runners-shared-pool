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

/** LOOK215 (owner, 07 Dec): the four sections of Settings; `Setup` settings live in Setup, one place each. */
export type SettingGroup =
  'Appearance and sign-in' | 'Updates' | 'Notices and history' | 'Advanced' | 'Setup';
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
    key: 'public',
    group: 'Setup',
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
    group: 'Appearance and sign-in',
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
    group: 'Appearance and sign-in',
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
    group: 'Updates',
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
    // LOOK143: Nights carries its own times, "night HH:MM-HH:MM".
    value: 'night 02:00-05:00',
    show: (v) => {
      const m = /^night (\d\d:\d\d)-(\d\d:\d\d)$/.exec(v);
      if (m) return `Nights, ${m[1]} to ${m[2]}`;
      if (v === 'night') return 'Nights, 02:00 to 05:00';
      return v === 'idle' ? 'Whenever the pool is idle' : 'Only when I press Update';
    },
  }),
  def({
    key: 'notify',
    group: 'Notices and history',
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
    group: 'Notices and history',
    name: 'Keep job history',
    why: 'How many days of finished jobs crsp keeps. Older jobs are removed; Analytics cannot reach back further.',
    effect: 'Jobs older than this are removed in the next nightly clean-up.',
    field: { t: 'number', unit: 'days', min: 7, max: 365 },
    value: '90',
    show: (v) => `${v} days, backup daily`,
  }),
  def({
    key: 'users',
    group: 'Appearance and sign-in',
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
    group: 'Setup',
    name: 'Job timeout',
    why: 'A job that runs longer than this is stopped, so a stuck job cannot hold a slot for ever.',
    effect: 'Applies to jobs that start after you save.',
    field: { t: 'number', unit: 'min', min: 10, max: 1440 },
    value: '360',
    show: (v) => `${v} minutes`,
  }),
  def({
    key: 'logs',
    group: 'Notices and history',
    name: 'Log retention',
    why: 'How long the full log of a job is kept. The summary line stays as long as the job history.',
    effect: 'Older logs are removed in the next clean-up.',
    field: { t: 'number', unit: 'days', min: 1, max: 90 },
    value: '30',
    show: (v) => `${v} days`,
  }),
  def({
    key: 'order',
    group: 'Setup',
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
    group: 'Setup',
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
    key: 'viewers',
    group: 'Appearance and sign-in',
    name: 'Viewers',
    why: 'People who may look but not change anything.',
    effect: 'These people can sign in and look.',
    field: {
      t: 'text',
      mono: true,
      hint: 'sam-t',
      pattern: /^([A-Za-z0-9-]+(, ?[A-Za-z0-9-]+)*)?$/,
      error: 'Use GitHub logins separated by commas, for example sam-t.',
    },
    value: 'sam-t',
    show: (v) => (v.trim() ? v : 'none'),
  }),
  def({
    key: 'address',
    group: 'Appearance and sign-in',
    name: 'Sign-in address',
    why: 'The address people open to sign in.',
    effect: 'Sign-in links use this address.',
    field: {
      t: 'text',
      mono: true,
      hint: 'crsp.home.lan',
      pattern: /^[a-z0-9.-]+$/,
      error: 'Use a host name, for example crsp.home.lan.',
    },
    value: 'crsp.home.lan',
  }),
  def({
    key: 'backup',
    group: 'Advanced',
    name: 'Backups',
    why: 'A copy of the settings and history, made every night.',
    effect: 'The next backup follows this choice.',
    field: {
      t: 'choice',
      options: [
        { value: '7', label: 'Daily, keep 7' },
        { value: '30', label: 'Daily, keep 30' },
        { value: 'off', label: 'Off' },
      ],
    },
    // LOOK218 (D349): a daily backup carries its time, "<keep> HH:MM", set with the one TimePicker.
    value: '7 03:00',
    show: (v) => {
      const m = /^(7|30) (\d\d:\d\d)$/.exec(v);
      return m ? `Daily ${m[2]}, keep ${m[1]}` : v === 'off' ? 'Off' : v;
    },
  }),
  def({
    key: 'tokens',
    group: 'Advanced',
    name: 'CLI tokens end after',
    why: 'How long a new token for the crsp command line works.',
    effect: 'New tokens end after this time.',
    field: {
      t: 'choice',
      options: [
        { value: '30', label: '30 days' },
        { value: '90', label: '90 days' },
        { value: '365', label: '1 year' },
      ],
    },
    value: '90',
  }),
  def({
    key: 'metrics',
    group: 'Advanced',
    name: 'Metrics address',
    why: 'A Prometheus address with the pool numbers.',
    effect: 'The address answers or stops answering.',
    field: { t: 'switch', on: 'On', off: 'Off' },
    value: 'off',
    show: (v) => (v === 'on' ? 'On' : 'Off'),
  }),
  def({
    key: 'tray',
    group: 'Advanced',
    name: 'Tray links',
    why: 'The tray icon menu links to this console.',
    effect: 'The tray menu shows or hides its links.',
    field: { t: 'switch', on: 'On', off: 'Off' },
    value: 'on',
    show: (v) => (v === 'on' ? 'On' : 'Off'),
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
  // LOOK413 (D769, D771): what crsp does by itself on GameRoomPC shows in its Events, not in a field of the page.
  {
    id: 'evt_9a35',
    at: 'Today 07:12:30',
    who: 'crsp',
    kind: 'machine',
    text: 'crsp set the WSL memory cap on GameRoomPC to 37 GB (.wslconfig saved with a backup). WSL restarts when no Linux job runs.',
    code: 'wsl.cap machine=gameroompc cap=37GB actor=system evt=evt_9a35',
  },
  {
    id: 'evt_9a34',
    at: 'Today 07:10:08',
    who: 'crsp',
    kind: 'machine',
    text: 'Cleaned 14 GB of old images on GameRoomPC, because free space was low.',
    code: 'disk.cleanup machine=gameroompc freed=14GB reason=low_disk actor=system evt=evt_9a34',
  },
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
  // LOOK388: every demo machine has something on its Events tab.
  {
    id: 'evt_9a10',
    at: 'Today 06:50',
    who: 'luis-mc',
    kind: 'person',
    text: 'luis-mc added 1 runner on Windows build box.',
    code: 'runner.create machine=winbuild count=1 labels=windows+x64 actor=luis-mc evt=evt_9a10',
  },
  {
    id: 'evt_9890',
    at: 'Yesterday 19:20',
    who: 'luis-mc',
    kind: 'person',
    text: 'luis-mc resumed Raspberry Pi 5.',
    code: 'machine.resume machine=rpi5 actor=luis-mc evt=evt_9890',
  },
  {
    id: 'evt_988e',
    at: 'Yesterday 18:20',
    who: 'luis-mc',
    kind: 'person',
    text: 'luis-mc paused Raspberry Pi 5 for an hour.',
    code: 'machine.pause machine=rpi5 for=1h actor=luis-mc evt=evt_988e',
  },
  {
    id: 'evt_9870',
    at: 'Yesterday 11:05',
    who: 'luis-mc',
    kind: 'person',
    text: 'luis-mc saved the settings of GameRoomPC (CI budget memory from 54 GB to 48 GB).',
    code: 'machine.settings machine=gameroompc key=budget_memory old=54 new=48 actor=luis-mc evt=evt_9870',
  },
  {
    id: 'evt_9860',
    at: 'Yesterday 10:30',
    who: 'luis-mc',
    kind: 'person',
    text: 'luis-mc restarted the crsp service on Linux server.',
    code: 'machine.restart machine=linuxsrv actor=luis-mc evt=evt_9860',
  },
  {
    id: 'evt_9850',
    at: 'Yesterday 08:16',
    who: 'crsp',
    kind: 'machine',
    text: 'crsp made 2 runners on Raspberry Pi 5 and registered them with GitHub.',
    code: 'runner.create machine=rpi5 count=2 backend=host actor=system evt=evt_9850',
  },
  {
    id: 'evt_9840',
    at: 'Yesterday 08:15',
    who: 'Raspberry Pi 5',
    kind: 'machine',
    text: 'Raspberry Pi 5 joined the pool.',
    code: 'agent.join machine=rpi5 os=linux evt=evt_9840',
  },
  // LOOK470 (compare 112): the console names who made a change: agent, controller, recovery and tray, and keeps going past one page.
  {
    id: 'evt_9b01',
    at: 'Yesterday 21:40:00',
    who: 'agent',
    kind: 'machine',
    text: 'The agent on GameRoomPC reported 6 runners online.',
    code: 'agent.report machine=gameroompc runners=6 actor=agent evt=evt_9b01',
  },
  {
    id: 'evt_9b02',
    at: 'Yesterday 21:12:00',
    who: 'controller',
    kind: 'machine',
    text: 'crsp restored a variable: CRSP_RUNS_ON_LINUX was missing.',
    code: 'variable.restore key=CRSP_RUNS_ON_LINUX actor=controller evt=evt_9b02',
  },
  {
    id: 'evt_9b03',
    at: 'Yesterday 20:55:00',
    who: 'recovery',
    kind: 'machine',
    text: 'Recovery put a lost job back in the line after its runner went away.',
    code: 'job.requeue reason=runner_lost actor=recovery evt=evt_9b03',
  },
  {
    id: 'evt_9b04',
    at: 'Yesterday 20:30:00',
    who: 'tray',
    kind: 'machine',
    text: 'The tray on GameRoomPC paused taking jobs for 10 minutes.',
    code: 'machine.pause machine=gameroompc actor=tray evt=evt_9b04',
  },
  ...Array.from({ length: 104 }, (_, i): AuditEntry => ({
    id: `evt_8f${String(i).padStart(2, '0')}`,
    at: `Yesterday ${String(19 - Math.floor(i / 12)).padStart(2, '0')}:${String(59 - ((i * 5) % 60)).padStart(2, '0')}:00`,
    who: 'luis-mc',
    kind: 'person',
    text: `luis-mc ran an update step: check ${i + 1} ok.`,
    code: `update.step n=${i + 1} actor=luis-mc evt=evt_8f${i}`,
  })),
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
export function addRunners(
  machineId: string,
  count: number,
  labels: readonly string[],
  names: readonly string[] = [],
) {
  const made: AddedRunner[] = Array.from({ length: count }, (_, i) => {
    runnerSeq += 1;
    return {
      name: `${names[i] ?? `${machineId}-pool-${runnerSeq}`}-r${1298241000 + runnerSeq * 17}`,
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
    flags: { ...s.flags, [`removed-${repo}`]: false },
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
/** LOOK198 (D305): take a repository off the pool; its runs on GitHub-hosted runners stay as they are. */
export function removeRepo(repo: string) {
  set((s) => {
    const r = s.repos[repo];
    return {
      flags: { ...s.flags, [`removed-${repo}`]: true },
      ...(r ? { repos: { ...s.repos, [repo]: { ...r, added: false } } } : {}),
    };
  });
  log({
    kind: 'person',
    who: 'luis-mc',
    text: `luis-mc removed ${repo.replace(/^[^/]+\//, '')} from the pool.`,
    code: `repo.remove repo=${repo} actor=luis-mc`,
  });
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
    next: 'Approve here',
    done: 'Approved from crsp. This job queues within a second.',
  },
  reviewer: {
    word: 'Waits for a reviewer',
    sentence:
      'The environment production needs a review before this job runs. Reviewers: platform-team. Asked 12 minutes ago.',
    next: 'Approve the deployment here',
    done: 'Reviewed from crsp. This job queues within a second.',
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
