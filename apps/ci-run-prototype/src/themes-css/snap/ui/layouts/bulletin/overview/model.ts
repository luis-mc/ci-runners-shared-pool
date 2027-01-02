// CRSP511: the pure parts of the Bulletin Overview (blocks, the chart window, lanes of overlapping bars).
import type { OverviewTimeline, OverviewTimelineBar } from '../../registry';

/** A meter in shaded blocks: filled, the edge, empty. */
export function blocks(percent: number | null, cells = 16): string {
  const p = Math.max(0, Math.min(100, percent ?? 0));
  const exact = (p / 100) * cells;
  const full = Math.floor(exact);
  const edge = exact - full >= 0.5 ? 1 : 0;
  return '▓'.repeat(full) + '▒'.repeat(edge) + '░'.repeat(cells - full - edge);
}

export const meterLevel = (percent: number | null): 'none' | 'hot' | 'warm' | 'cool' =>
  percent === null ? 'none' : percent >= 90 ? 'hot' : percent >= 75 ? 'warm' : 'cool';

const HOUR = 3_600_000;
const MIN = 60_000;

export interface ChartWindow {
  readonly startMs: number;
  readonly endMs: number;
}

/** The window: up to three hours before now (not before the data starts) to the end of the forecast, at least an hour. */
export function chartWindow(
  t: Pick<OverviewTimeline, 'fromMs' | 'toMs' | 'nowMs'>,
): ChartWindow {
  const startMs = Math.max(t.fromMs, t.nowMs - 3 * HOUR);
  const endMs = Math.min(Math.max(t.toMs, t.nowMs + HOUR), t.nowMs + 3 * HOUR);
  return { startMs, endMs: Math.max(endMs, startMs + HOUR) };
}

/** A position in the window, as a percent string (clamped to 0 to 100). */
export const pct = (ms: number, w: ChartWindow): string =>
  `${Math.max(0, Math.min(100, ((ms - w.startMs) / (w.endMs - w.startMs)) * 100)).toFixed(2)}%`;

const two = (n: number) => String(n).padStart(2, '0');
export const clock = (ms: number): string => {
  const d = new Date(ms);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
};
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
/** "29 Nov 12:10". */
export const dayClock = (ms: number): string => {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${clock(ms)}`;
};

/** One tick per full hour inside the window. */
export function ticks(w: ChartWindow): { ms: number; label: string }[] {
  const out: { ms: number; label: string }[] = [];
  const first = new Date(w.startMs);
  first.setMinutes(0, 0, 0);
  for (let ms = first.getTime(); ms < w.endMs; ms += HOUR)
    if (ms > w.startMs) out.push({ ms, label: clock(ms) });
  return out;
}

export const endOf = (b: OverviewTimelineBar, nowMs: number, w: ChartWindow): number =>
  b.endMs ?? (b.state === 'running' ? nowMs : w.endMs);

/** Bars that overlap in time share a row: each takes the first lane that is free, so no label prints over another. */
export function lanesOf(
  bars: readonly OverviewTimelineBar[],
  nowMs: number,
  w: ChartWindow,
): { lanes: number; at: number[] } {
  const ends: number[] = [];
  const at = bars.map((b) => {
    const to = b.startMs + Math.max(endOf(b, nowMs, w) - b.startMs, 3 * MIN);
    let lane = ends.findIndex((e) => e <= b.startMs);
    if (lane < 0) lane = ends.length;
    ends[lane] = to;
    return lane;
  });
  return { lanes: Math.max(1, ends.length), at };
}

/** Waiting and forecast bars sit at or after now; the rest happened or happens. */
export const kindOf = (
  b: OverviewTimelineBar,
  nowMs: number,
): 'past' | 'running' | 'forecast' =>
  b.state === 'forecast' || b.startMs >= nowMs
    ? 'forecast'
    : b.state === 'running'
      ? 'running'
      : 'past';

export const STATE_GLYPH: Record<string, string> = {
  running: '▶',
  waiting_runner: '◷',
  waiting_room: '▤',
  reserved: '◆',
  forecast: '≈',
  no_runner_fits: '⊘',
  timer_ran_out: '◔',
  done: '✓',
  failed: '✕',
};
