// LOOK217 part B: the demo model and the small store behind the GitHub App, Images and Cloud connectors pages
// (docs/features/github-integration, registry IMG1/IMG3, caches, aws-overflow). Same pattern as registry217.ts: every
// action is busy, then done, and writes one audit line. `?show=github=problem|empty`, `images=problem|many`,
// `cloud=on|problem` pick a state; `?show=viewer` locks every action. Demo data only; it never calls a controller.
import { useSyncExternalStore } from 'react';
import { demoOn, demoValue } from './demo';
import { VIEWER } from './registry217';
import { log, runFix, saveSetting } from './store';
import { hasProblem } from './setup8';

export { VIEWER };

const GH = demoValue('github');
const IM = demoValue('images');
const CL = demoValue('cloud');
export const GH_PROBLEM = GH === 'problem';
export const GH_EMPTY = GH === 'empty';
export const IM_PROBLEM = IM === 'problem' || hasProblem('image');
export const IM_MANY = IM === 'many';
export const CLOUD_ON = CL === 'on' || CL === 'problem';
export const CLOUD_PROBLEM = CL === 'problem';

// ---------------------------------------------------------------------------------------------------------------
// Types

export interface Perm {
  id: string;
  level: 'Repository' | 'Organization';
  name: string;
  access: string;
  use: string;
  granted: boolean;
}
export type Result = 'ok' | 'failed' | 'missed';
export interface Delivery {
  id: string;
  /** Simulated second of the delivery. */
  at: number;
  event: string;
  repo: string;
  result: Result;
  ms: number | null;
}
export interface Person {
  login: string;
  role: 'owner' | 'admin' | 'viewer';
  added: string;
  seen: string;
}
export interface Token {
  id: string;
  login: string;
  role: 'admin' | 'viewer';
  made: string;
  expires: string;
}
export interface Build {
  id: string;
  /** The registry name of the image it builds (registry217 `RegImage.name`): one name for one image everywhere. */
  image: string;
  arch: 'amd64' | 'arm64';
  profile: string;
  machine: string;
  reason: string;
  state: 'done' | 'running' | 'failed';
  of: number;
  /** Seconds the build took (a finished one) or typical seconds. */
  secs: number;
  typical: number;
  failure?: string | undefined;
  /** The step a failed build stopped at. */
  at?: number | undefined;
  why?: string | undefined;
  when: string;
  steps: readonly string[];
  tail: readonly string[];
}
export interface Profile {
  id: string;
  name: string;
  base: string;
  layers: readonly string[];
  toolchains: readonly string[];
  labels: readonly string[];
  repos: readonly string[];
}
export interface Cache {
  id: string;
  name: string;
  gb: number;
  entries: number;
  hits: number;
  misses: number;
  evicted: string;
}
export interface Download {
  id: string;
  name: string;
  version: string;
  mb: number;
  state: 'imported' | 'missing';
}
export interface Sent {
  id: string;
  /** A second of today (shown when the sim clock passed it), or null for an earlier day. */
  at: number | null;
  when: string;
  repo: string;
  job: string;
  waited: number;
  ranOn: string;
  minutes: number;
  cost: number;
}

export interface GhSettings {
  publicRepos: boolean;
  hostedFallback: boolean;
  runsOn: 'pr' | 'copy';
  poolName: string;
}
export const GH_DEFAULTS: GhSettings = {
  publicRepos: false,
  hostedFallback: false,
  runsOn: 'pr',
  poolName: 'crsp-home',
};
export interface CloudRules {
  limit: number;
  most: number;
  longest: number;
}
export const CLOUD_DEFAULTS: CloudRules = { limit: 20, most: 2, longest: 30 };
export const CACHE_BUDGET_DEFAULT = 60;
export const HOSTED_PER_MIN = 0.008;

// ---------------------------------------------------------------------------------------------------------------
// Demo data

const PERMS: readonly Perm[] = [
  {
    id: 'admin',
    level: 'Repository',
    name: 'Administration',
    access: 'Read and write',
    use: 'Runner registration, remove tokens, fork approval',
    granted: true,
  },
  {
    id: 'actions',
    level: 'Repository',
    name: 'Actions',
    access: 'Write',
    use: 'Runs and jobs, cancel and re-run',
    granted: true,
  },
  {
    id: 'variables',
    level: 'Repository',
    name: 'Variables',
    access: 'Read and write',
    use: 'The runs-on variables',
    granted: !GH_PROBLEM,
  },
  {
    id: 'contents',
    level: 'Repository',
    name: 'Contents',
    access: 'Read',
    use: 'The runs-on check of workflow files',
    granted: true,
  },
  {
    id: 'metadata',
    level: 'Repository',
    name: 'Metadata',
    access: 'Read',
    use: 'Required by GitHub',
    granted: true,
  },
  {
    id: 'runners',
    level: 'Organization',
    name: 'Self-hosted runners',
    access: 'Read and write',
    use: 'Organization runners and runner groups',
    granted: true,
  },
];

const PEOPLE: readonly Person[] = [
  { login: 'luis-mc', role: 'owner', added: '02 Nov 2026', seen: 'now' },
  { login: 'mara-dev', role: 'admin', added: '09 Nov 2026', seen: 'yesterday' },
  { login: 'tomas-ops', role: 'viewer', added: '21 Nov 2026', seen: '4 d ago' },
];
const TOKENS: readonly Token[] = [
  {
    id: 'tok-1',
    login: 'luis-mc',
    role: 'admin',
    made: '28 Nov 2026',
    expires: '28 Dec 2026',
  },
  {
    id: 'tok-2',
    login: 'mara-dev',
    role: 'admin',
    made: '03 Dec 2026',
    expires: '02 Jan 2027',
  },
];

const BUILDS: readonly Build[] = [
  {
    id: 'b-linux',
    image: 'crsp/std/linux-base',
    arch: 'amd64',
    profile: 'linux-base',
    machine: 'GameRoomPC',
    reason: 'base_changed',
    state: 'running',
    of: 6,
    secs: 0,
    typical: 432,
    when: 'now',
    steps: [
      'Pull base',
      'Add layers',
      'Install Node and pnpm',
      'Install Go',
      'Install Docker CLI',
      'Push to the registry',
    ],
    tail: [
      '#7 [4/6] RUN install-node 22',
      '#7 resolving versions',
      '#7 fetching archive',
      '#7 unpacking',
    ],
  },
  {
    id: 'b-rust',
    image: 'crsp/std/rust-cross',
    arch: 'amd64',
    profile: 'rust-cross',
    machine: 'Linux server',
    reason: IM_PROBLEM ? 'stale_image' : 'toolchain_changed',
    state: IM_PROBLEM ? 'failed' : 'done',
    of: 7,
    secs: IM_PROBLEM ? 1500 : 2940,
    typical: 2820,
    failure: IM_PROBLEM ? 'download_timeout' : undefined,
    at: IM_PROBLEM ? 3 : undefined,
    why: IM_PROBLEM
      ? 'The LLVM download timed out at step 3 of 7. The last good image, from 5 days ago, is still used.'
      : undefined,
    when: IM_PROBLEM ? 'today 08:01' : '5 d ago',
    steps: [
      'Pull base',
      'Add layers',
      'Download LLVM',
      'Install Rust',
      'Install cargo-xwin',
      'Scan',
      'Push to the registry',
    ],
    tail: IM_PROBLEM
      ? [
          '#3 [3/7] RUN fetch-llvm 19',
          'fetching 2.1 GB',
          'received 0.9 GB',
          'no data for 300 s',
          'error: download timed out',
        ]
      : ['#7 pushing layers', '#7 pushed 4 of 4', 'build done'],
  },
  {
    id: 'b-node',
    image: 'crsp/custom/luis-mc-moobable/node22',
    arch: 'amd64',
    profile: 'moobable/node22',
    machine: 'Linux server',
    reason: 'not_in_registry',
    state: 'done',
    of: 5,
    secs: 288,
    typical: 300,
    when: '2 d ago',
    steps: ['Pull base', 'Add layers', 'Install Node 22', 'Scan', 'Push to the registry'],
    tail: ['#5 pushing layers', '#5 pushed 3 of 3', 'build done'],
  },
  {
    id: 'b-py',
    image: 'crsp/custom/luis-mc-personal-finances-management/python312',
    arch: 'amd64',
    profile: 'finance/python312',
    machine: 'Linux server',
    reason: 'profile_changed',
    state: 'done',
    of: 5,
    secs: 351,
    typical: 330,
    when: '4 d ago',
    steps: [
      'Pull base',
      'Add layers',
      'Install Python 3.12',
      'Scan',
      'Push to the registry',
    ],
    tail: ['#5 pushing layers', '#5 pushed 3 of 3', 'build done'],
  },
];

function manyBuilds(): Build[] {
  const out: Build[] = [...BUILDS];
  for (let i = 0; i < 24; i += 1)
    out.push({
      id: `b-old-${i}`,
      image: `crsp/custom/luis-mc-app${i % 6}/node${20 + (i % 3) * 2}`,
      arch: 'amd64',
      profile: `app${i % 6}/node${20 + (i % 3) * 2}`,
      machine: i % 2 ? 'Linux server' : 'GameRoomPC',
      reason: i % 4 ? 'not_in_registry' : 'base_changed',
      state: 'done',
      of: 5,
      secs: 260 + i * 7,
      typical: 300,
      when: `${5 + i} d ago`,
      steps: ['Pull base', 'Add layers', 'Install', 'Scan', 'Push to the registry'],
      tail: ['#5 pushing layers', 'build done'],
    });
  return out;
}

export const PROFILES: readonly Profile[] = [
  {
    id: 'p-linux',
    name: 'linux-base',
    base: 'ubuntu 24.04',
    layers: ['base', 'docker'],
    toolchains: ['Node 22', 'pnpm 10', 'Go 1.27'],
    labels: ['self-hosted', 'linux', 'x64', 'docker'],
    repos: ['luis-mc/home-automation', 'luis-mc/ci-runners-shared-pool'],
  },
  {
    id: 'p-rust',
    name: 'rust-cross',
    base: 'linux-base',
    layers: ['llvm'],
    toolchains: ['Rust 1.91', 'LLVM 19', 'cargo-xwin 0.18'],
    labels: ['self-hosted', 'linux', 'x64'],
    repos: ['luis-mc/ci-runners-shared-pool'],
  },
  {
    id: 'p-node',
    name: 'moobable/node22',
    base: 'linux-base',
    layers: [],
    toolchains: ['Node 22'],
    labels: ['self-hosted', 'linux', 'x64'],
    repos: ['luis-mc/moobable'],
  },
  {
    id: 'p-py',
    name: 'finance/python312',
    base: 'linux-base',
    layers: [],
    toolchains: ['Python 3.12', 'uv 0.9'],
    labels: ['self-hosted', 'linux', 'x64'],
    repos: ['luis-mc/personal-finances-management'],
  },
];

const CACHES: readonly Cache[] = [
  {
    id: 'actions',
    name: 'Actions cache',
    gb: 1.4,
    entries: 212,
    hits: 640,
    misses: 41,
    evicted: 'Sun 06 Dec',
  },
  {
    id: 'pnpm',
    name: 'pnpm store',
    gb: 4.2,
    entries: 9120,
    hits: 2210,
    misses: 190,
    evicted: 'Sat 05 Dec',
  },
  {
    id: 'go',
    name: 'Go build cache',
    gb: 2.6,
    entries: 3480,
    hits: 770,
    misses: 120,
    evicted: 'Fri 04 Dec',
  },
  {
    id: 'docker',
    name: 'Docker layers',
    gb: 3.1,
    entries: 148,
    hits: 410,
    misses: 66,
    evicted: 'Sun 06 Dec',
  },
  {
    id: 'git',
    name: 'Git mirrors',
    gb: 1.9,
    entries: 11,
    hits: 980,
    misses: 3,
    evicted: 'never',
  },
  {
    id: 'tool',
    name: 'Tool cache',
    gb: 0.8,
    entries: 26,
    hits: 330,
    misses: 12,
    evicted: 'Mon 30 Nov',
  },
];

const DOWNLOADS: readonly Download[] = [
  {
    id: 'd-lx',
    name: 'Actions runner, Linux x64',
    version: '2.329.0',
    mb: 188,
    state: 'imported',
  },
  {
    id: 'd-la',
    name: 'Actions runner, Linux arm64',
    version: '2.329.0',
    mb: 181,
    state: 'missing',
  },
  {
    id: 'd-wx',
    name: 'Actions runner, Windows x64',
    version: '2.329.0',
    mb: 117,
    state: 'imported',
  },
  {
    id: 'd-ma',
    name: 'Actions runner, macOS arm64',
    version: '2.329.0',
    mb: 172,
    state: 'missing',
  },
];

const SENT: readonly Sent[] = [
  {
    id: 's1',
    at: 120,
    when: 'today',
    repo: 'luis-mc/moobable',
    job: 'ios / build',
    waited: 31,
    ranOn: 'GitHub-hosted macOS',
    minutes: 14,
    cost: 0.31,
  },
  {
    id: 's2',
    at: 410,
    when: 'today',
    repo: 'luis-mc/padevia',
    job: 'e2e / chromium',
    waited: 30,
    ranOn: 'GitHub-hosted Linux',
    minutes: 11,
    cost: 0.25,
  },
  {
    id: 's3',
    at: 700,
    when: 'today',
    repo: 'luis-mc/lan-link',
    job: 'test / go',
    waited: 32,
    ranOn: 'GitHub-hosted Linux',
    minutes: 9,
    cost: 0.4,
  },
  {
    id: 's4',
    at: null,
    when: '04 Dec',
    repo: 'luis-mc/moobable',
    job: 'ios / build',
    waited: 33,
    ranOn: 'GitHub-hosted macOS',
    minutes: 18,
    cost: CLOUD_PROBLEM ? 9.2 : 0.82,
  },
  {
    id: 's5',
    at: null,
    when: '02 Dec',
    repo: 'luis-mc/padevia',
    job: 'unit / node',
    waited: 30,
    ranOn: 'GitHub-hosted Linux',
    minutes: 8,
    cost: CLOUD_PROBLEM ? 9.92 : 0.18,
  },
];

// ---------------------------------------------------------------------------------------------------------------
// The store

export interface SvcStore {
  busy: Readonly<Record<string, true>>;
  repoOn: Readonly<Record<string, boolean>>;
  perms: readonly Perm[];
  polling: boolean;
  people: readonly Person[];
  tokens: readonly Token[];
  gh: GhSettings;
  rotated: string;
  checked: Readonly<Record<string, true>>;
  builds: readonly Build[];
  /** Repository -> profile id; absent: let crsp decide. */
  profileFor: Readonly<Record<string, string>>;
  caches: readonly Cache[];
  cacheBudget: number;
  downloads: readonly Download[];
  rules: CloudRules;
  /** Repositories that never send a job away. */
  never: Readonly<Record<string, true>>;
}

let state: SvcStore = {
  busy: {},
  repoOn: {},
  perms: PERMS,
  polling: GH_PROBLEM,
  people: GH_EMPTY ? PEOPLE.slice(0, 1) : PEOPLE,
  tokens: GH_EMPTY ? [] : TOKENS,
  gh: GH_DEFAULTS,
  rotated: '12 Oct 2026',
  checked: {},
  builds: IM_MANY ? manyBuilds() : BUILDS,
  profileFor: {},
  caches: CACHES,
  cacheBudget: CACHE_BUDGET_DEFAULT,
  downloads: DOWNLOADS,
  rules: CLOUD_DEFAULTS,
  never: {},
};

const listeners = new Set<() => void>();
function set(patch: Partial<SvcStore> | ((s: SvcStore) => Partial<SvcStore>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
}
export function useServices(): SvcStore {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

const who = 'luis-mc';
const say = (text: string, code: string) =>
  log({ kind: 'person', who, text: `${who} ${text}`, code: `${code} actor=${who}` });

function work(
  key: string,
  ms: number,
  done: (s: SvcStore) => Partial<SvcStore>,
  text: string,
  code: string,
) {
  if (state.busy[key] || VIEWER) return;
  set((s) => ({ busy: { ...s.busy, [key]: true } }));
  window.setTimeout(() => {
    set((s) => {
      const busy = { ...s.busy };
      delete busy[key];
      return { ...done(s), busy };
    });
    say(text, code);
  }, ms);
}

/** A change that is instant (a switch, a field): no busy time, one audit line. */
function change(patch: (s: SvcStore) => Partial<SvcStore>, text: string, code: string) {
  if (VIEWER) return;
  set(patch);
  say(text, code);
}

// GitHub App ----------------------------------------------------------------------------------------------------

export function setRepoPool(repo: string, was: boolean, on: boolean) {
  if (was === on) return;
  change(
    (s) => ({ repoOn: { ...s.repoOn, [repo]: on } }),
    `turned the pool ${on ? 'on' : 'off'} for ${repo}.`,
    `repo.pool repo=${repo} enabled=${on}`,
  );
}
export function checkRepo(repo: string) {
  work(
    `check-${repo}`,
    1400,
    (s) => ({ checked: { ...s.checked, [repo]: true } }),
    `checked the runs-on files of ${repo}.`,
    `repo.check_runs_on repo=${repo}`,
  );
}
export function grantPerm(id: string) {
  const p = state.perms.find((x) => x.id === id);
  if (!p) return;
  work(
    `grant-${id}`,
    1800,
    (s) => ({ perms: s.perms.map((x) => (x.id === id ? { ...x, granted: true } : x)) }),
    `granted the ${p.name} permission to the App.`,
    `github.grant permission=${id}`,
  );
}
export function switchToWebhooks() {
  if (VIEWER) return;
  runFix('webhook', 1800);
  work(
    'webhooks',
    1800,
    () => ({ polling: false }),
    'switched back to webhooks; GitHub answered 200.',
    'github.webhook mode=webhook',
  );
}
export function addPerson(login: string, role: 'admin' | 'viewer') {
  const name = login.trim();
  if (!name || state.people.some((p) => p.login === name)) return;
  work(
    'add-person',
    1200,
    (s) => ({
      people: [...s.people, { login: name, role, added: '07 Dec 2026', seen: 'never' }],
    }),
    `added ${name} as ${role}.`,
    `users.add login=${name} role=${role}`,
  );
}
export function removePerson(login: string) {
  work(
    `rm-${login}`,
    1000,
    (s) => ({
      people: s.people.filter((p) => p.login !== login),
      tokens: s.tokens.filter((t) => t.login !== login),
    }),
    `removed ${login} from the allowed users.`,
    `users.remove login=${login}`,
  );
}
export function revokeToken(id: string) {
  const t = state.tokens.find((x) => x.id === id);
  if (!t) return;
  work(
    `tok-${id}`,
    1000,
    (s) => ({ tokens: s.tokens.filter((x) => x.id !== id) }),
    `revoked the CLI token of ${t.login}.`,
    `cli_token.revoke id=${id}`,
  );
}
export function rotateKey() {
  work(
    'rotate',
    2200,
    () => ({ rotated: '07 Dec 2026' }),
    'rotated the App key; GitHub accepted the new key.',
    'app.rotate_key',
  );
}
export function setGh<K extends keyof GhSettings>(key: K, value: GhSettings[K]) {
  if (state.gh[key] === value) return;
  change(
    (s) => ({ gh: { ...s.gh, [key]: value } }),
    `set ${key} to ${String(value)}.`,
    `settings.set key=${key} new=${String(value)}`,
  );
}

// Images --------------------------------------------------------------------------------------------------------

export function buildAgain(id: string) {
  const b = state.builds.find((x) => x.id === id);
  if (!b) return;
  work(
    `build-${id}`,
    2400,
    (s) => ({
      builds: s.builds.map((x) =>
        x.id === id
          ? {
              ...x,
              state: 'done' as const,
              failure: undefined,
              why: undefined,
              reason: 'owner_request',
              secs: x.typical,
              when: 'just now',
              tail: ['build done'],
            }
          : x,
      ),
    }),
    `built ${b.image} again.`,
    `image.build image=${b.profile}`,
  );
}
export function setProfileFor(repo: string, id: string) {
  change(
    (s) => {
      const next = { ...s.profileFor };
      if (id) next[repo] = id;
      else delete next[repo];
      return { profileFor: next };
    },
    `set the image profile of ${repo} to ${id || 'let crsp decide'}.`,
    `repo.profile repo=${repo} profile=${id || 'auto'}`,
  );
}
export function wipeCache(id: string) {
  const c = state.caches.find((x) => x.id === id);
  if (!c) return;
  work(
    `wipe-${id}`,
    1600,
    (s) => ({
      caches: s.caches.map((x) =>
        x.id === id
          ? { ...x, gb: 0, entries: 0, evicted: 'just now', hits: 0, misses: 0 }
          : x,
      ),
    }),
    `wiped the ${c.name}.`,
    `cache.wipe cache=${id}`,
  );
}
export function setCacheBudget(gb: number) {
  if (gb === state.cacheBudget) return;
  change(
    () => ({ cacheBudget: gb }),
    `set the cache budget to ${gb} GB.`,
    `settings.set key=cache_budget new=${gb}`,
  );
}
export function importDownload(id: string) {
  const d = state.downloads.find((x) => x.id === id);
  if (!d) return;
  work(
    `import-${id}`,
    1800,
    (s) => ({
      downloads: s.downloads.map((x) =>
        x.id === id ? { ...x, state: 'imported' as const } : x,
      ),
    }),
    `imported ${d.name} ${d.version}.`,
    `download.import id=${id}`,
  );
}

// Cloud ---------------------------------------------------------------------------------------------------------

export function setRule<K extends keyof CloudRules>(key: K, value: number) {
  if (state.rules[key] === value) return;
  change(
    (s) => ({ rules: { ...s.rules, [key]: value } }),
    `set the cloud ${key} to ${value}.`,
    `settings.set key=cloud_${key} new=${value}`,
  );
}
export function setNever(repo: string, never: boolean) {
  change(
    (s) => {
      const next = { ...s.never };
      if (never) next[repo] = true;
      else delete next[repo];
      return { never: next };
    },
    `${never ? 'stopped' : 'allowed'} sending jobs of ${repo} away.`,
    `repo.cloud repo=${repo} allowed=${!never}`,
  );
}

// The demo starts with the cloud on when asked: the one setting lives in the shared store.
if (CLOUD_ON && !demoOn('viewer')) saveSetting('cloud', '30');

// ---------------------------------------------------------------------------------------------------------------
// Live values from the sim clock

/** Webhook deliveries newest first: one about every 20 s of the sim clock. `down`: nothing arrives, polling finds the jobs. */
export function deliveries(
  t: number,
  repos: readonly string[],
  down: boolean,
): Delivery[] {
  if (!repos.length) return [];
  const events = ['workflow_job', 'workflow_job', 'workflow_run', 'workflow_job'];
  const last = Math.floor(Math.max(t, 0) / 20);
  const out: Delivery[] = [];
  for (let k = last; k > last - 12 && k >= 0; k -= 1) {
    const repo = repos[((k % repos.length) + repos.length) % repos.length] ?? '';
    const ev = events[((k % 4) + 4) % 4] ?? 'workflow_job';
    const bad = down && k > last - 9;
    out.push({
      id: `dl-${k}`,
      at: k * 20,
      event: ev,
      repo,
      result: bad ? (k % 3 ? 'failed' : 'missed') : 'ok',
      ms: bad ? null : 28 + ((k * 7) % 31),
    });
  }
  return out;
}

/** The rate budget used this hour, live. */
export const rateUsed = (t: number) => 1240 + Math.max(0, Math.floor(t / 4));

/** The build in flight: its step from the sim clock, looping so the page always shows one. */
export function stepNow(b: Build, t: number): { step: number; secs: number } {
  const per = Math.round(b.typical / b.of);
  const phase = (((t + 25) % b.typical) + b.typical) % b.typical;
  return { step: Math.min(b.of, 1 + Math.floor(phase / per)), secs: phase };
}

/** Jobs sent away that count by now: today's rows appear as the clock passes them and stop at the limit. */
export function sentNow(
  s: SvcStore,
  t: number,
): { rows: Sent[]; spent: number; today: number } {
  if (!CLOUD_ON) return { rows: [], spent: 0, today: 0 };
  const limit = s.rules.limit;
  let spent = SENT.filter((x) => x.at === null).reduce((n, x) => n + x.cost, 0);
  const rows: Sent[] = [];
  let today = 0;
  for (const x of SENT.filter((y) => y.at !== null && y.at <= t)) {
    if (spent + x.cost > limit) continue;
    spent += x.cost;
    today += 1;
    rows.push(x);
  }
  return {
    rows: [...rows.reverse(), ...SENT.filter((x) => x.at === null)],
    spent: Math.round(spent * 100) / 100,
    today,
  };
}

export const cacheUsedGb = (s: SvcStore) =>
  Math.round(s.caches.reduce((n, c) => n + c.gb, 0) * 10) / 10;
