// CRSP944: the disk crsp uses on a machine, its VM fact and last boot, and the WSL memory proposal (design CRSP950 rows
// 12b and 13). Demo data only: the endpoints do not exist in the contract.
import type { Mock } from '../fixtures';
import { isoOf, protoClock } from './clock';

const GB = 1e9;
const g = (n: number) => Math.round(n * GB);
const t = () => protoClock.t;

export type DiskState = 'ok' | 'low' | 'home_full' | 'unknown';
export type WslState =
  | 'none'
  | 'proposed'
  | 'approved_waiting'
  | 'applying'
  | 'done'
  | 'failed'
  | 'job_arrived'
  | 'expired'
  | 'dismissed';

interface Repo {
  name: string;
  work: number;
  cache: number;
}
const REPOS_ON: Record<string, Repo[]> = {
  gameroompc: [
    { name: 'luis-mc/moobable', work: 9.8, cache: 9.1 },
    { name: 'luis-mc/lan-link', work: 7.4, cache: 4.6 },
    { name: 'luis-mc/comics-organizer', work: 5.9, cache: 2.3 },
  ],
  linuxsrv: [
    { name: 'luis-mc/moobable', work: 6.1, cache: 8.0 },
    { name: 'luis-mc/lan-link', work: 2.2, cache: 3.1 },
  ],
};
const cleared = new Set<string>();

interface Sizes {
  images: [number, number];
  build: [number, number];
  containers: [number, number];
  volumesOther: number;
  jobs: number;
  free: number;
  keep: number;
  limits: { work: number; cache: number; images: number; jobs: number; total: number };
}
const SIZES: Record<string, Sizes> = {
  gameroompc: {
    images: [26.3, 21.0],
    build: [5.1, 0],
    containers: [1.8, 3.4],
    volumesOther: 13.8,
    jobs: 4.2,
    free: 412,
    keep: 100,
    limits: { work: 80, cache: 20, images: 50, jobs: 40, total: 190 },
  },
  linuxsrv: {
    images: [9.6, 1.2],
    build: [2.4, 0],
    containers: [0.6, 0.2],
    volumesOther: 0.9,
    jobs: 1.5,
    free: 58,
    keep: 11,
    limits: { work: 20, cache: 20, images: 15, jobs: 10, total: 65 },
  },
};

let diskState: DiskState = 'ok';
export const diskStateNow = () => diskState;
export const setDiskState = (s: DiskState) => {
  diskState = s;
};

function diskOf(id: string) {
  const s = SIZES[id];
  const vm =
    id === 'linuxsrv'
      ? { vm: true, host: 'KVM', wsl: false }
      : { vm: false, host: '', wsl: id === 'gameroompc' };
  if (!s) return { vm, docker: false };
  const repos = (REPOS_ON[id] ?? []).map((r) =>
    cleared.has(`${id}:${r.name}`) ? { ...r, cache: 0 } : r,
  );
  const full = diskState === 'home_full';
  const rows = repos.map((r, i) => (full && i === 0 ? { ...r, work: 12.1 } : r));
  const work = rows.reduce((n, r) => n + r.work, 0);
  const cache = rows.reduce((n, r) => n + r.cache, 0);
  const images = s.images[0] + s.build[0];
  const groups = [
    { id: 'work', used: g(work), limit: g(s.limits.work) },
    { id: 'caches', used: g(cache), limit: g(s.limits.cache) },
    { id: 'images', used: g(images), limit: g(s.limits.images) },
    { id: 'jobs', used: g(s.jobs), limit: g(s.limits.jobs) },
    { id: 'containers', used: g(s.containers[0]), limit: undefined },
  ];
  const ours = work + cache + images + s.jobs + s.containers[0];
  const other = s.images[1] + s.build[1] + s.containers[1] + s.volumesOther;
  return {
    vm,
    docker: true,
    state: diskState,
    read_at: isoOf(t() - 240),
    groups,
    total: { used: g(ours), limit: g(s.limits.total) },
    other: g(other),
    free: g(diskState === 'low' ? 8 : s.free),
    keep_free: g(s.keep),
    split: [
      { id: 'images', ours: g(s.images[0]), other: g(s.images[1]) },
      { id: 'build_cache', ours: g(s.build[0]), other: g(s.build[1]) },
      { id: 'containers', ours: g(s.containers[0]), other: g(s.containers[1]) },
      { id: 'volumes', ours: g(work + cache + s.jobs), other: g(s.volumesOther) },
    ],
    repositories: rows.map((r) => ({
      name: r.name,
      work: g(r.work),
      cache: g(r.cache),
      work_limit: g(10),
    })),
  };
}

export interface WslCap {
  state: WslState;
  current_gb: number;
  proposed_gb: number;
  previous_gb: number;
  need_gb: number;
  windows_gb: number;
  ram_gb: number;
  reclaim_before: string;
  others: string[];
  jobs_running: number;
  approved_by?: string | undefined;
  approved_at?: string | undefined;
  expires_at?: string | undefined;
  applied_at?: string | undefined;
  hidden_until?: string | undefined;
  reason?: string | undefined;
}

// One value for the machine with WSL (GameRoomPC). `held` stops the clock-driven steps: a state picked in the Review
// bar stays as picked.
let wsl: WslState = 'proposed';
let since = 0;
let proposed = 17;
let current = 48;
let held = false;
export const wslStateNow = () => wsl;
export const setWslState = (s: WslState) => {
  wsl = s;
  held = true;
  since = Date.now();
  current = s === 'done' ? proposed : 48;
};
const go = (s: WslState) => {
  wsl = s;
  held = false;
  since = Date.now();
};
function step(): void {
  if (held) return;
  const age = Date.now() - since;
  if (wsl === 'approved_waiting' && age > 8000) go('applying');
  else if (wsl === 'applying' && age > 6000) {
    go('done');
    current = proposed;
  }
}

function wslOf(): WslCap {
  step();
  const approved = !['none', 'proposed', 'dismissed'].includes(wsl);
  return {
    state: wsl,
    current_gb: current,
    proposed_gb: proposed,
    previous_gb: 48,
    need_gb: 14,
    windows_gb: 22,
    ram_gb: 64,
    reclaim_before: 'not set',
    others: ['home-assistant', 'pihole'],
    jobs_running: wsl === 'approved_waiting' || wsl === 'job_arrived' ? 2 : 0,
    ...(approved
      ? {
          approved_by: 'luis-mc',
          approved_at: isoOf(t() - (wsl === 'expired' ? 25 * 3600 : 600)),
        }
      : {}),
    ...(approved
      ? { expires_at: isoOf(t() + (wsl === 'expired' ? -3600 : 23 * 3600)) }
      : {}),
    ...(wsl === 'done' ? { applied_at: isoOf(t() - 60) } : {}),
    ...(wsl === 'dismissed' ? { hidden_until: isoOf(t() + 7 * 86400) } : {}),
    ...(wsl === 'failed' ? { reason: 'Docker did not start within 3 minutes.' } : {}),
  };
}

export function installMachineDisk(mock: Mock): void {
  mock
    .on(
      'GET',
      '/api/v1/machines/:id/disk-use',
      (_c: unknown, p: Record<string, string>) => diskOf(p.id ?? ''),
    )
    .on(
      'POST',
      '/api/v1/machines/:id/disk-use/clear',
      (c: { body?: { repository?: string } }, p: Record<string, string>) => {
        cleared.add(`${p.id}:${c.body?.repository}`);
        return diskOf(p.id ?? '');
      },
    )
    .on(
      'GET',
      '/api/v1/machines/:id/wsl-cap',
      (_c: unknown, p: Record<string, string>) =>
        p.id === 'gameroompc' ? wslOf() : { state: 'absent' },
    )
    .on(
      'POST',
      '/api/v1/machines/:id/wsl-cap',
      (c: { body?: { action?: string; gb?: number } }) => {
        const a = c.body?.action;
        if (a === 'approve') go('approved_waiting');
        else if (a === 'dismiss') go('dismissed');
        else if (a === 'withdraw') go('proposed');
        else if (a === 'propose' && c.body?.gb !== undefined) {
          proposed = c.body.gb;
          go(proposed === current ? 'none' : 'proposed');
        }
        return wslOf();
      },
    );
}
