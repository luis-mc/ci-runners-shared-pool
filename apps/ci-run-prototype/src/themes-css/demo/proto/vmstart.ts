// CRSP921: the fake controller side of "VM start stages and median on the runner page". The shape follows the agent's
// report of the merged code (apps/controller/cmd/crsp/windowsvm_starts.go, VmStartReport): `known`, `count` (at most 50 starts),
// `median_ms` of the total, `target_ms` (90 s, runners R5.161), `slowest` (the stage with the largest median), `stages` (the
// median of each stage in start order) and `recent` (the latest 10 starts, each with its stages). The field `at` on a recent
// start is an ask: the recorder keeps it (startstats.Start.At) but the report does not send it yet. The five stage names are the
// backend's own (hypervvm.StageOrder): disk, create, fence, boot, guest.
// Review switch `?vmstart=slow` (median above the aim), `few` (three starts so far), `none` (this machine never started a VM job);
// the default is a median inside the aim. Kept in sessionStorage for the tab; `?vmstart=ok` goes back.
import { isoOf } from './clock';

export interface VmStage {
  name: string;
  ms: number;
}
export interface VmStartOne {
  /** The job the VM was made for (the agent's `runner_id` field holds the job). */
  job: string;
  at: string;
  total_ms: number;
  stages: VmStage[];
}
export interface VmStartReport {
  known: boolean;
  count: number;
  median_ms: number;
  target_ms: number;
  slowest: string;
  stages: VmStage[];
  recent: VmStartOne[];
}

const KEY = 'crsp-proto-vmstart';
type Mode = 'ok' | 'slow' | 'few' | 'none';
const asked = new URL(window.location.href).searchParams.get('vmstart');
try {
  if (asked === 'slow' || asked === 'few' || asked === 'none')
    window.sessionStorage.setItem(KEY, asked);
  else if (asked === 'ok') window.sessionStorage.removeItem(KEY);
} catch {
  // No storage: the switch then holds for this load only.
}
function mode(): Mode {
  try {
    const kept = window.sessionStorage.getItem(KEY);
    return kept === 'slow' || kept === 'few' || kept === 'none' ? kept : 'ok';
  } catch {
    return asked === 'slow' || asked === 'few' || asked === 'none' ? asked : 'ok';
  }
}

const ORDER = ['disk', 'create', 'fence', 'boot', 'guest'] as const;
const TARGET_MS = 90_000;
// The median of each stage, in seconds.
const OK_MEDIAN = [6, 4, 2, 38, 22] as const;
const SLOW_MEDIAN = [31, 6, 2, 52, 24] as const;
const JOBS = [
  'luis-mc/padevia: build (windows)',
  'luis-mc/lan-link: test (windows)',
  'luis-mc/padevia: e2e (windows)',
  'luis-mc/comics-organizer: package',
  'luis-mc/lan-link: installer',
] as const;
// Fixed offsets (seconds) from each stage's median, so the list is the same on every load: no random numbers.
const WOBBLE: readonly (readonly number[])[] = [
  [0, 1, 0, -3, 2],
  [2, 0, 0, 5, -2],
  [-1, -1, 1, -6, 4],
  [0, 2, 0, 9, 1],
  [1, 0, -1, -2, -3],
  [-2, 1, 0, 3, 6],
  [0, 0, 1, -4, 0],
  [3, -1, 0, 1, -1],
  [0, 1, 0, 7, 3],
  [-1, 0, 0, 0, -2],
];

const median = (ds: number[]): number => {
  const s = [...ds].sort((a, b) => a - b);
  const n = s.length;
  return n === 0 ? 0 : n % 2 === 1 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
};

/** The report of the machine that runs this runner, or undefined while it never started a VM job (the page then shows nothing to read). */
export function vmStartOf(_runner: string): VmStartReport | undefined {
  const m = mode();
  if (m === 'none')
    return {
      known: false,
      count: 0,
      median_ms: 0,
      target_ms: TARGET_MS,
      slowest: '',
      stages: [],
      recent: [],
    };
  const base = m === 'slow' ? SLOW_MEDIAN : OK_MEDIAN;
  const recent: VmStartOne[] = WOBBLE.slice(0, m === 'few' ? 3 : 10).map((w, i) => {
    const stages = ORDER.map((name, k) => ({
      name,
      ms: Math.max(1, base[k]! + w[k]!) * 1000,
    }));
    return {
      job: JOBS[i % JOBS.length]!,
      at: isoOf(-(1500 + i * 2100)),
      total_ms: stages.reduce((t, s) => t + s.ms, 0),
      stages,
    };
  });
  const count = m === 'few' ? 3 : 50;
  const stages = ORDER.map((name, k) => ({
    name,
    ms: m === 'few' ? median(recent.map((r) => r.stages[k]!.ms)) : base[k]! * 1000,
  }));
  const total =
    m === 'few'
      ? median(recent.map((r) => r.total_ms))
      : stages.reduce((t, s) => t + s.ms, 0);
  const slowest = stages.reduce((a, b) => (b.ms > a.ms ? b : a)).name;
  return {
    known: true,
    count,
    median_ms: total,
    target_ms: TARGET_MS,
    slowest,
    stages,
    recent,
  };
}
