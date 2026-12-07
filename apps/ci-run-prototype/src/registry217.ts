// LOOK217: the image registry as the product holds it (docs/features/registry/spec.md, REG1 to REG9, IMG1, IMG3): images
// by content key with tags, sizes, pulls, users and scans; layers and SBOM; the pull-through mirror; retention with
// budgets and the next cleanup; vulnerabilities; the registry's own settings. Demo data with its own small store so the
// actions (replace, roll back, delete, clean up, scan again, mirror on/off, settings) change it live. `?show=registry=empty|
// many|problem|cleaning` picks a state; `?show=viewer` is the viewer role. Never calls a controller.
import { useSyncExternalStore } from 'react';
import { demoOn, demoValue } from './demo';
import { log } from './store';

export type Sev = 'critical' | 'high' | 'medium' | 'low';
export type ImgState = 'current' | 'variant' | 'superseded' | 'staged' | 'refused';
export type ScanState = 'done' | 'pending' | 'failed' | 'running';

export interface Layer {
  digest: string;
  mb: number;
  /** How many images hold this layer. */
  shared: number;
  from: string;
}

export interface RegImage {
  id: string;
  name: string;
  kind: 'standard' | 'custom';
  profile: string;
  arch: 'amd64' | 'arm64';
  /** The content key (R5.21); lists show 6 characters. */
  tag: string;
  state: ImgState;
  /** A variant's branch, a superseded image's keep date, a refused image's reason. */
  note?: string | undefined;
  gb: number;
  uniqueGb: number;
  pulls7: number;
  /** Minutes before the demo start of the last pull; null: never pulled. */
  lastPull: number | null;
  repos: readonly string[];
  jobs: readonly string[];
  /** Runners that use it now. */
  inUse: number;
  scan: ScanState;
  /** The reason a scan failed. */
  scanWhy?: string | undefined;
  vulns: Record<Sev, number>;
  packages: number;
  sbomTop: readonly string[];
  layers: readonly Layer[];
  /** An update waits for the owner's yes: the id of the newer image (R5.25). */
  updateBy?: string | undefined;
  /** A superseded image this one replaced, still inside its rollback days (R5.56). */
  rollbackTo?: string | undefined;
}

export interface Vuln {
  id: string;
  sev: Sev;
  pkg: string;
  have: string;
  fixed: string;
  images: readonly string[];
}

export interface Upstream {
  host: string;
  on: boolean;
  gb: number;
  hit: number;
  pulls7: number;
  savedGb: number;
}

export interface RegSettings {
  folder: string;
  stdBudget: number;
  customBudget: number;
  unusedDays: number;
  keepOldDays: number;
  variantDays: number;
  variantUnusedDays: number;
  cleanupDay: string;
  cleanupTime: string;
  mirrorFolder: string;
  mirrorBudget: number;
  recheckMin: number;
}

export const REG_DEFAULTS: RegSettings = {
  folder: '<data_dir>/registry',
  stdBudget: 40,
  customBudget: 30,
  unusedDays: 30,
  keepOldDays: 7,
  variantDays: 7,
  variantUnusedDays: 14,
  cleanupDay: 'Sunday',
  cleanupTime: '03:00',
  mirrorFolder: '<data_dir>/registry-mirror',
  mirrorBudget: 25,
  recheckMin: 60,
};

export const REG_SOFTWARE = 'Distribution 3.1.2';
export const REG_ADDRESS = 'crsp-home.lan:8443/v2/';
export const SCAN_TOOLS = 'Syft 1.38, Trivy 0.68 (pinned)';
/** The free disk of the registry folder's volume; both budgets together stay under half of it (R5.41). */
export const FREE_DISK_GB = 180;

const L = (digest: string, mb: number, shared: number, from: string): Layer => ({
  digest,
  mb,
  shared,
  from,
});
const BASE_LAYERS = [
  L('9c4e1a', 78, 6, 'ubuntu:24.04'),
  L('2b7f0d', 412, 6, 'crsp linux-base'),
  L('e1d92c', 36, 6, 'crsp agent'),
];
const v = (critical: number, high: number, medium: number, low: number) => ({
  critical,
  high,
  medium,
  low,
});

const PROBLEM = demoValue('registry') === 'problem';

function baseImages(): RegImage[] {
  return [
    {
      id: 'std-linux-amd64',
      name: 'crsp/std/linux-base',
      kind: 'standard',
      profile: 'linux-base',
      arch: 'amd64',
      tag: '3f9a1c04be71',
      state: 'current',
      gb: 3.1,
      uniqueGb: 0.4,
      pulls7: 212,
      lastPull: 2,
      repos: ['luis-mc/home-automation', 'luis-mc/ci-runners-shared-pool'],
      jobs: ['lint', 'unit', 'docs-check'],
      inUse: 3,
      scan: 'done',
      vulns: v(0, 1, 4, 9),
      packages: 412,
      sbomTop: ['glibc 2.39', 'openssl 3.0.13', 'git 2.43', 'node 22.12', 'go 1.27.4'],
      layers: [...BASE_LAYERS, L('5a0c3e', 1210, 1, 'toolchains')],
    },
    {
      id: 'std-linux-arm64',
      name: 'crsp/std/linux-base',
      kind: 'standard',
      profile: 'linux-base',
      arch: 'arm64',
      tag: '8b21e0f93a45',
      state: 'current',
      gb: 2.9,
      uniqueGb: 2.9,
      pulls7: 14,
      lastPull: 95,
      repos: ['luis-mc/home-automation'],
      jobs: ['arm-build'],
      inUse: 0,
      scan: 'done',
      vulns: v(0, 1, 3, 8),
      packages: 398,
      sbomTop: ['glibc 2.39', 'openssl 3.0.13', 'git 2.43', 'node 22.12'],
      layers: [L('77ab10', 74, 1, 'ubuntu:24.04'), L('0fe3c1', 1120, 1, 'toolchains')],
    },
    {
      id: 'std-rust-amd64',
      name: 'crsp/std/rust-cross',
      kind: 'standard',
      profile: 'rust-cross',
      arch: 'amd64',
      tag: 'c47d02a8e6b3',
      state: 'current',
      gb: 4.8,
      uniqueGb: 2.2,
      pulls7: 38,
      lastPull: 41,
      repos: ['luis-mc/ci-runners-shared-pool'],
      jobs: ['agent-windows', 'agent-linux'],
      inUse: 1,
      scan: 'done',
      vulns: v(0, 0, 2, 6),
      packages: 455,
      sbomTop: ['rust 1.91', 'llvm 19', 'cargo-xwin 0.18', 'glibc 2.39'],
      layers: [...BASE_LAYERS, L('d33a91', 2240, 1, 'layer llvm')],
    },
    {
      id: 'moobable-new',
      name: 'crsp/custom/luis-mc-moobable/node22',
      kind: 'custom',
      profile: 'node22',
      arch: 'amd64',
      tag: 'a90f3d77c210',
      state: 'current',
      note: 'Update of 51e6ab: package.json, pnpm-lock.yaml changed',
      gb: 3.7,
      uniqueGb: 0.6,
      pulls7: 0,
      lastPull: null,
      repos: [],
      jobs: [],
      inUse: 0,
      scan: 'done',
      vulns: v(0, 0, 3, 7),
      packages: 640,
      sbomTop: ['node 22.12', 'pnpm 10.34', 'playwright 1.57', 'openssl 3.0.15'],
      layers: [...BASE_LAYERS, L('41c7aa', 980, 2, 'node_modules')],
    },
    {
      id: 'moobable',
      name: 'crsp/custom/luis-mc-moobable/node22',
      kind: 'custom',
      profile: 'node22',
      arch: 'amd64',
      tag: '51e6ab09d4f8',
      state: 'current',
      gb: 3.6,
      uniqueGb: 0.5,
      pulls7: 57,
      lastPull: 6,
      repos: ['luis-mc/moobable'],
      jobs: ['web-e2e', 'build', 'unit'],
      inUse: 2,
      scan: 'done',
      vulns: PROBLEM ? v(1, 2, 5, 7) : v(0, 2, 5, 7),
      packages: 631,
      sbomTop: ['node 22.12', 'pnpm 10.30', 'playwright 1.55', 'openssl 3.0.13'],
      layers: [
        ...BASE_LAYERS,
        L('41c7aa', 980, 2, 'node_modules'),
        L('b2e8f0', 520, 1, 'playwright'),
      ],
      updateBy: 'moobable-new',
      rollbackTo: 'moobable-old',
    },
    {
      id: 'moobable-old',
      name: 'crsp/custom/luis-mc-moobable/node22',
      kind: 'custom',
      profile: 'node22',
      arch: 'amd64',
      tag: 'e03c58b1a7d2',
      state: 'superseded',
      note: 'Kept until Sat 12 Dec',
      gb: 3.5,
      uniqueGb: 0.9,
      pulls7: 3,
      lastPull: 4320,
      repos: [],
      jobs: [],
      inUse: 0,
      scan: 'done',
      vulns: PROBLEM ? v(1, 3, 6, 9) : v(0, 3, 6, 9),
      packages: 618,
      sbomTop: ['node 22.11', 'pnpm 10.28', 'openssl 3.0.13'],
      layers: [...BASE_LAYERS, L('8f1d2e', 1310, 1, 'node_modules')],
    },
    {
      id: 'finance',
      name: 'crsp/custom/luis-mc-personal-finances-management/python312',
      kind: 'custom',
      profile: 'python312',
      arch: 'amd64',
      tag: '2de4b7c0915e',
      state: 'current',
      gb: 2.4,
      uniqueGb: 1.1,
      pulls7: 26,
      lastPull: 33,
      repos: ['luis-mc/personal-finances-management'],
      jobs: ['pytest', 'typecheck'],
      inUse: 1,
      scan: PROBLEM ? 'failed' : 'done',
      scanWhy: PROBLEM
        ? 'Trivy timed out downloading its database on Linux server.'
        : undefined,
      vulns: PROBLEM ? v(0, 0, 0, 0) : v(0, 0, 1, 4),
      packages: 288,
      sbomTop: ['python 3.12.8', 'uv 0.9', 'numpy 2.3', 'glibc 2.39'],
      layers: [...BASE_LAYERS, L('6c2a7b', 640, 1, 'python deps')],
    },
    {
      id: 'crsp-variant',
      name: 'crsp/custom/luis-mc-ci-runners-shared-pool/go127',
      kind: 'custom',
      profile: 'go127',
      arch: 'amd64',
      tag: '6d1f90e2c3a8',
      state: 'variant',
      note: 'Branch cache-warm, merged 2 days ago',
      gb: 3.3,
      uniqueGb: 0.8,
      pulls7: 4,
      lastPull: 2880,
      repos: [],
      jobs: ['go-test'],
      inUse: 0,
      scan: 'pending',
      vulns: v(0, 0, 0, 0),
      packages: 0,
      sbomTop: [],
      layers: [...BASE_LAYERS, L('93fe0b', 820, 1, 'go modules')],
    },
  ];
}

function manyImages(): RegImage[] {
  const out = baseImages();
  const profiles = ['node22', 'python312', 'go127', 'dotnet9', 'java21'];
  for (let i = 0; i < 36; i += 1) {
    const p = profiles[i % profiles.length] ?? 'node22';
    out.push({
      id: `many-${i}`,
      name: `crsp/custom/luis-mc-repo-${String(i + 1).padStart(2, '0')}/${p}`,
      kind: 'custom',
      profile: p,
      arch: i % 4 === 0 ? 'arm64' : 'amd64',
      tag: `${(0x1a2b3c + i * 7919).toString(16)}0d9e`.slice(0, 12),
      state: i % 9 === 0 ? 'variant' : 'current',
      gb: 1.2 + (i % 7) * 0.4,
      uniqueGb: 0.2 + (i % 5) * 0.1,
      pulls7: (i * 13) % 70,
      lastPull: (i * 37) % 600,
      repos: [`luis-mc/repo-${String(i + 1).padStart(2, '0')}`],
      jobs: ['build', 'test'],
      inUse: i % 6 === 0 ? 1 : 0,
      scan: 'done',
      vulns: v(0, i % 3 === 0 ? 1 : 0, i % 4, (i * 3) % 9),
      packages: 200 + i * 7,
      sbomTop: [p],
      layers: BASE_LAYERS,
    });
  }
  return out;
}

const VULNS: readonly Vuln[] = [
  ...(PROBLEM
    ? [
        {
          id: 'CVE-2026-31412',
          sev: 'critical' as const,
          pkg: 'openssl',
          have: '3.0.13',
          fixed: '3.0.15',
          images: ['moobable', 'moobable-old'],
        },
      ]
    : []),
  {
    id: 'CVE-2026-22871',
    sev: 'high',
    pkg: 'git',
    have: '2.43.0',
    fixed: '2.43.6',
    images: ['std-linux-amd64', 'std-linux-arm64'],
  },
  {
    id: 'CVE-2026-19044',
    sev: 'high',
    pkg: 'undici',
    have: '6.19.2',
    fixed: '6.21.1',
    images: ['moobable', 'moobable-old'],
  },
  {
    id: 'CVE-2026-17730',
    sev: 'high',
    pkg: 'cross-spawn',
    have: '7.0.3',
    fixed: '7.0.5',
    images: ['moobable-old'],
  },
  {
    id: 'CVE-2026-11908',
    sev: 'medium',
    pkg: 'glibc',
    have: '2.39',
    fixed: '2.39-0ubuntu8.4',
    images: ['std-linux-amd64', 'std-linux-arm64', 'std-rust-amd64'],
  },
  {
    id: 'CVE-2026-10233',
    sev: 'medium',
    pkg: 'curl',
    have: '8.5.0',
    fixed: '8.5.0-2ubuntu10.6',
    images: ['std-linux-amd64', 'finance'],
  },
  {
    id: 'CVE-2026-08815',
    sev: 'low',
    pkg: 'tar',
    have: '1.35',
    fixed: '—',
    images: ['std-linux-amd64', 'std-rust-amd64'],
  },
];

const UPSTREAMS: readonly Upstream[] = [
  { host: 'docker.io', on: true, gb: 6.2, hit: 94, pulls7: 412, savedGb: 38.4 },
  { host: 'ghcr.io', on: true, gb: 1.8, hit: 88, pulls7: 96, savedGb: 7.9 },
  { host: 'mcr.microsoft.com', on: true, gb: 2.6, hit: 97, pulls7: 31, savedGb: 21.2 },
  { host: 'quay.io', on: false, gb: 0, hit: 0, pulls7: 0, savedGb: 0 },
];

// ---------------------------------------------------------------------------------------------------------------
// The store

export interface RegStore {
  images: readonly RegImage[];
  vulns: readonly Vuln[];
  upstreams: readonly Upstream[];
  mirrorOn: boolean;
  settings: RegSettings;
  /** Action key -> busy. */
  busy: Readonly<Record<string, true>>;
  /** The last cleanup's words. */
  cleaned: string;
  freedGb: number;
}

const MODE = demoValue('registry');
const EMPTY = MODE === 'empty';
let state: RegStore = {
  images: EMPTY ? [] : MODE === 'many' ? manyImages() : baseImages(),
  vulns: EMPTY ? [] : VULNS,
  upstreams: EMPTY
    ? UPSTREAMS.map((u) => ({ ...u, gb: 0, hit: 0, pulls7: 0, savedGb: 0 }))
    : UPSTREAMS,
  mirrorOn: true,
  settings: PROBLEM ? { ...REG_DEFAULTS } : REG_DEFAULTS,
  busy: MODE === 'cleaning' ? { clean: true } : {},
  cleaned: 'Sun 06 Dec 03:00, freed 3.9 GB',
  freedGb: 0,
};

const listeners = new Set<() => void>();
function set(patch: Partial<RegStore> | ((s: RegStore) => Partial<RegStore>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  listeners.forEach((l) => l());
}
export function useRegistry(): RegStore {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** The viewer role: every action is shown, locked, with its reason. */
export const VIEWER = demoOn('viewer');

const who = 'luis-mc';
function work(
  key: string,
  ms: number,
  done: (s: RegStore) => Partial<RegStore>,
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
    log({ kind: 'person', who, text, code });
  }, ms);
}

const short = (key: string) => key.slice(0, 6);
const byId = (s: RegStore, id: string) => s.images.find((i) => i.id === id);

/** REG7: move the repositories of `id` to its update; the old image is kept for the keep days. */
export function replaceImage(id: string) {
  const old = byId(state, id);
  const next = old?.updateBy ? byId(state, old.updateBy) : undefined;
  if (!old || !next) return;
  work(
    `replace-${id}`,
    2400,
    (s) => ({
      images: s.images.map((i) =>
        i.id === old.id
          ? {
              ...i,
              state: 'superseded',
              note: `Kept until ${keepDate(s.settings.keepOldDays)}`,
              repos: [],
              inUse: 0,
              updateBy: undefined,
              rollbackTo: undefined,
            }
          : i.id === next.id
            ? {
                ...i,
                note: undefined,
                repos: old.repos,
                jobs: old.jobs,
                rollbackTo: old.id,
              }
            : i,
      ),
    }),
    `${who} replaced ${short(old.tag)} with ${short(next.tag)} for ${old.repos.length} repositories.`,
    `registry.replace from=${old.tag} to=${next.tag}`,
  );
}

/** R5.56: move the pointers back while the old image is kept. */
export function rollBack(id: string) {
  const cur = byId(state, id);
  const prev = cur?.rollbackTo ? byId(state, cur.rollbackTo) : undefined;
  if (!cur || !prev) return;
  work(
    `rollback-${id}`,
    2000,
    (s) => ({
      images: s.images.map((i) =>
        i.id === prev.id
          ? {
              ...i,
              state: 'current',
              note: undefined,
              repos: cur.repos,
              jobs: cur.jobs,
              updateBy: cur.id,
              rollbackTo: undefined,
            }
          : i.id === cur.id
            ? {
                ...i,
                repos: [],
                jobs: [],
                inUse: 0,
                rollbackTo: undefined,
                note: `Update of ${short(prev.tag)}, rolled back`,
              }
            : i,
      ),
    }),
    `${who} rolled back to ${short(prev.tag)}.`,
    `registry.rollback to=${prev.tag}`,
  );
}

/** R5.46: delete after the question; blobs wait for the cleanup. */
export function deleteImage(id: string) {
  const img = byId(state, id);
  if (!img) return;
  work(
    `delete-${id}`,
    1400,
    (s) => ({
      images: s.images.filter((i) => i.id !== id),
      vulns: s.vulns
        .map((x) => ({ ...x, images: x.images.filter((i) => i !== id) }))
        .filter((x) => x.images.length),
    }),
    `${who} deleted ${img.name}:${short(img.tag)}.`,
    `registry.delete name=${img.name} key=${img.tag} confirm=true`,
  );
}

/** What the next cleanup removes alone (R5.43, R5.52), and what waits for a yes. */
export function nextClean(s: RegStore): {
  alone: { what: string; gb: number }[];
  ask: RegImage[];
} {
  const alone = s.images
    .filter(
      (i) =>
        i.state === 'superseded' ||
        i.state === 'variant' ||
        i.state === 'staged' ||
        i.state === 'refused',
    )
    .filter((i) => !(i.state === 'superseded' && i.note?.startsWith('Kept until')))
    .map((i) => ({ what: `${i.name}:${short(i.tag)} (${i.state})`, gb: i.uniqueGb }));
  if (s.images.length) alone.push({ what: 'Layers no image holds', gb: 1.3 });
  const ask = s.images.filter(
    (i) =>
      i.state === 'current' &&
      i.inUse === 0 &&
      i.repos.length === 0 &&
      !s.images.some((o) => o.updateBy === i.id),
  );
  return { alone, ask };
}

/** R5.48: read-only, dry run, mark and sweep, back to read-write. */
export function cleanUpNow() {
  const plan = nextClean(state);
  const gb = Math.round(plan.alone.reduce((n, x) => n + x.gb, 0) * 10) / 10;
  work(
    'clean',
    3200,
    (s) => ({
      images: s.images.filter(
        (i) =>
          !(
            i.state === 'variant' ||
            i.state === 'staged' ||
            i.state === 'refused' ||
            (i.state === 'superseded' && !i.note?.startsWith('Kept until'))
          ),
      ),
      cleaned: `Just now, freed ${gb} GB`,
      freedGb: s.freedGb + gb,
    }),
    `${who} cleaned up the registry now: ${gb} GB freed.`,
    `registry.cleanup now=true freed_gb=${gb}`,
  );
}

export function scanAgain(id: string) {
  const img = byId(state, id);
  if (!img) return;
  set((s) => ({
    images: s.images.map((i) => (i.id === id ? { ...i, scan: 'running' } : i)),
  }));
  work(
    `scan-${id}`,
    2600,
    (s) => ({
      images: s.images.map((i) =>
        i.id === id
          ? { ...i, scan: 'done', scanWhy: undefined, vulns: v(0, 0, 1, 4) }
          : i,
      ),
    }),
    `${who} scanned ${img.name}:${short(img.tag)} again.`,
    `registry.scan key=${img.tag}`,
  );
}

export function setMirror(on: boolean) {
  work(
    'mirror',
    1200,
    () => ({ mirrorOn: on }),
    `${who} turned the pull-through mirror ${on ? 'on' : 'off'}.`,
    `registry.mirror on=${on}`,
  );
}

export function setUpstream(host: string, on: boolean) {
  work(
    `up-${host}`,
    1200,
    (s) => ({ upstreams: s.upstreams.map((u) => (u.host === host ? { ...u, on } : u)) }),
    `${who} turned the mirror of ${host} ${on ? 'on' : 'off'}.`,
    `registry.mirror.upstream host=${host} on=${on}`,
  );
}

export function setRegSetting<K extends keyof RegSettings>(
  key: K,
  value: RegSettings[K],
) {
  if (VIEWER || state.settings[key] === value) return;
  const old = state.settings[key];
  set((s) => ({ settings: { ...s.settings, [key]: value } }));
  log({
    kind: 'person',
    who,
    text: `${who} set registry ${key} from ${String(old)} to ${String(value)}.`,
    code: `registry.settings key=${key} old=${String(old)} new=${String(value)}`,
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Figures

export const keyShort = short;

function keepDate(days: number): string {
  const d = new Date(2026, 11, 7 + days);
  return d.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

/** Used bytes of a kind: each layer once, against the kind of the oldest image that holds it (R5.31). */
export function usedGb(s: RegStore, kind: 'standard' | 'custom'): number {
  const base = s.images
    .filter((i) => i.kind === kind)
    .reduce((n, i) => n + i.uniqueGb, 0);
  const shared =
    kind === 'standard' && s.images.length
      ? 14.6
      : s.images.length
        ? PROBLEM
          ? 22.6
          : 12.4
        : 0;
  return Math.max(
    0,
    Math.round((base + shared - (kind === 'custom' ? s.freedGb : 0)) * 10) / 10,
  );
}

/** Pulls today, live: the sim clock adds one about every 20 seconds. */
export function pullsToday(s: RegStore, t: number): number {
  return s.images.length ? 118 + Math.max(0, Math.floor(t / 20)) : 0;
}

/** The pull in flight now (R5.36), from the sim clock. */
export function pullNow(
  s: RegStore,
  t: number,
): { image: RegImage; machine: string; done: number; of: number; left: number } | null {
  const img = s.images.find((i) => i.id === 'std-linux-amd64');
  if (!img) return null;
  const phase = ((t % 90) + 90) % 90;
  if (phase > 60) return null;
  const done = Math.round(((img.gb * phase) / 60) * 10) / 10;
  return { image: img, machine: 'GameRoomPC', done, of: img.gb, left: 60 - phase };
}

/** Minutes ago as the lists say it. */
export function agoWord(min: number | null, t: number): string {
  if (min === null) return 'never';
  // A busy image is pulled again all the time; the others age with the clock.
  const m = Math.round(min < 10 ? min : min + Math.max(0, t) / 60);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
}

export const sevCount = (s: RegStore, sev: Sev) =>
  s.vulns.filter((x) => x.sev === sev).length;
