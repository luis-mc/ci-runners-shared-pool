// Sparkline series for the Pulse Strip. Every number is counted or read from the demo jobs and machines in
// data.ts; nothing is made up. A series is a list of numbers; `blocks` turns it into block glyphs.
import type { Job, JobState } from '../../data.ts';

const BLOCKS = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'] as const;
/** The window is the last 24 hours before the data stamp (29 Nov 14:59), in twelve buckets of two hours. */
const START = 15 * 60;
const BUCKET = 120;
export const BUCKETS = 12;

/** Minutes since 28 Nov 00:00 of a "29 Nov 14:30" stamp, or null. */
function minutesOf(stamp: string): number | null {
  const m = /^(\d+) Nov (\d+):(\d+)$/.exec(stamp);
  if (!m) return null;
  return (Number(m[1]) - 28) * 1440 + Number(m[2]) * 60 + Number(m[3]);
}

/** Jobs of a kind per two-hour bucket of their queued time, oldest first. */
export function perBucket(jobs: readonly Job[], states?: readonly JobState[]): number[] {
  const out = Array.from({ length: BUCKETS }, () => 0);
  for (const j of jobs) {
    if (states && !states.includes(j.state)) continue;
    const t = minutesOf(j.queuedAt);
    if (t === null) continue;
    const i = Math.floor((t - START) / BUCKET);
    if (i >= 0 && i < BUCKETS) out[i] = (out[i] ?? 0) + 1;
  }
  return out;
}

/** The change of the newest bucket against the one before it. */
export function delta(series: readonly number[]): number {
  const n = series.length;
  return n < 2 ? 0 : (series[n - 1] ?? 0) - (series[n - 2] ?? 0);
}

export interface Block {
  ch: string;
  zero: boolean;
}

/** Block glyphs for a series, scaled to `max` (default: the series' own largest value). */
export function blocks(series: readonly number[], max?: number): Block[] {
  const top = Math.max(1, max ?? Math.max(0, ...series));
  return series.map((v) => {
    if (v <= 0) return { ch: BLOCKS[0], zero: true };
    const i = Math.min(7, Math.max(0, Math.ceil((v / top) * 8) - 1));
    return { ch: BLOCKS[i] ?? BLOCKS[0], zero: false };
  });
}
