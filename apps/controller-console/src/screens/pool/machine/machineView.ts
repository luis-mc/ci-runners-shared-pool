// LOOK177: the words and the groupings of the machine page, apart from the drawing, so each part is a test.
// A value the API leaves out reads as unknown (`*`), never as a guess.
import {
  FACT_UNKNOWN,
  formatDuration,
  type StatusKind,
  type TimelineBarData,
} from '@crsp/ui';
import type { Schemas } from '../../../api/api';
import { skewWords, CLOCK_SKEW_OVER_S, VOLUME_WORDS } from '../machineHealth';
import { machineProblem } from '../machineProblems';

type Machine = Schemas['Machine'];
type Health = Schemas['MachineHealth'];
type Volume = Schemas['HealthVolume'];
type Runner = Schemas['Runner'];
type Bar = Schemas['TimelineBar'];

/** Swap used at or over this share is a problem. */
export const SWAP_USED_OVER = 0.7;
/** A drive that fills in fewer days than this is a problem. */
export const DISK_FULL_WITHIN_DAYS = 14;

export interface MachineIssue {
  key: string;
  kind: StatusKind;
  word: string;
  title: string;
  detail: string;
  /** The controller's kind, so one fact is not said twice. */
  tag?: 'disk' | 'clock' | 'update' | 'other' | undefined;
}

/** "Needs a look": what is wrong with the machine, in the order of the prototype. Nothing wrong gives an empty list. */
export function issuesOf(
  m: Machine,
  h: Health | undefined,
  ago: (iso: string) => string,
): MachineIssue[] {
  const out: MachineIssue[] = [];
  if (h) {
    if (!h.reported) {
      out.push({
        key: 'no-report',
        kind: 'waiting',
        word: 'no report',
        title: 'No report yet',
        detail:
          'This machine has not reported its health yet. Every value reads unknown until it does.',
      });
    } else if (h.stale && h.received_at) {
      out.push({
        key: 'stale',
        kind: 'waiting',
        word: 'stale',
        title: 'Nothing heard lately',
        detail: `The controller has heard nothing since ${ago(h.received_at)}, so these values may be out of date.`,
      });
    }
    if (h.boot?.unexpected_restart) {
      out.push({
        key: 'restarted',
        kind: 'failed',
        word: 'problem',
        title: 'Restarted without being asked',
        detail: 'The machine restarted on its own. Jobs that ran on it may have stopped.',
      });
    }
    const swap = h.swap;
    if (
      swap?.total_bytes !== undefined &&
      swap.total_bytes > 0 &&
      swap.used_bytes !== undefined &&
      swap.used_bytes / swap.total_bytes >= SWAP_USED_OVER
    ) {
      out.push({
        key: 'swap',
        kind: 'failed',
        word: 'problem',
        title: 'Swap is filling',
        detail: `${Math.round((swap.used_bytes / swap.total_bytes) * 100)}% of the swap is used. The machine is short of memory.`,
      });
    }
    for (const v of h.volumes ?? []) {
      if (v.days_until_full !== undefined && v.days_until_full < DISK_FULL_WITHIN_DAYS) {
        const days = Math.max(1, Math.round(v.days_until_full));
        out.push({
          key: `disk-${v.role}-${v.path}`,
          kind: 'failed',
          word: 'problem',
          title: 'A drive is filling',
          detail: `The ${VOLUME_WORDS[v.role]} (${v.path}) is full in about ${days} ${days === 1 ? 'day' : 'days'}.`,
          tag: 'disk',
        });
      }
    }
    const skew = h.connectivity?.clock_skew_seconds;
    if (skew !== undefined && Math.abs(skew) > CLOCK_SKEW_OVER_S) {
      out.push({
        key: 'clock',
        kind: 'failed',
        word: 'problem',
        title: 'Clock is off',
        detail: `The clock is ${skewWords(skew)}.`,
        tag: 'clock',
      });
    }
    if (h.updates?.restart_pending) {
      const why = (h.updates.restart_reasons ?? []).join(', ');
      out.push({
        key: 'restart-pending',
        kind: 'waiting',
        word: 'pending',
        title: 'A restart is pending',
        detail: `${why ? `${why}. ` : ''}The restart may stop running jobs.`,
        tag: 'update',
      });
    }
    if (h.connectivity?.github?.reachable === false) {
      out.push({
        key: 'github',
        kind: 'failed',
        word: 'problem',
        title: 'Cannot reach GitHub',
        detail: h.connectivity.github.error
          ? `The machine cannot reach GitHub: ${h.connectivity.github.error}.`
          : 'The machine cannot reach GitHub.',
        tag: 'other',
      });
    }
  }
  const base = machineProblem(m);
  if (base) {
    const said = out.some((i) => i.tag !== undefined && sameKind(i.tag, base.kind));
    if (!said) {
      out.unshift({
        key: 'state',
        kind: base.kind === 'draining' ? 'waiting' : 'failed',
        word:
          base.kind === 'draining'
            ? 'draining'
            : base.kind === 'offline'
              ? 'offline'
              : 'problem',
        title:
          base.kind === 'offline'
            ? 'Offline'
            : base.kind === 'draining'
              ? 'Draining'
              : 'Needs a look',
        detail: base.reason,
      });
    }
  }
  return out;
}

function sameKind(tag: string, kind: string): boolean {
  if (kind === 'disk') return tag === 'disk';
  if (kind === 'clock') return tag === 'clock';
  if (kind === 'update') return tag === 'update';
  return false;
}

/** The lead under the title, by the state of the machine. `expected` is a planned time, never a forecast (Q-M8). */
export function leadOf(
  m: Machine,
  host: string,
  time: (iso: string) => string,
  expected?: string,
): string {
  const running = m.running_jobs?.length ?? 0;
  if (!m.online) {
    const since = m.state_since ? ` since ${time(m.state_since)}` : '';
    const why = (m.state_reason ?? '').trim().replace(/[.]+$/, '');
    const back = expected ? ` Expected back ${expected}.` : '';
    return `${host}. Offline${since}${why ? `: ${why}` : ''}. No job starts here.${back}`;
  }
  if (m.state === 'draining') {
    const why = (m.state_reason ?? '').trim().replace(/[.]+$/, '');
    return `${host}. Draining${why ? ` (${why})` : ''}: finishes its ${running} ${running === 1 ? 'job' : 'jobs'}, takes no new one.`;
  }
  if (m.state === 'drained' || m.state === 'removing') {
    return `${host}. Stopped: takes no new job.`;
  }
  return `${host}. Taking jobs.`;
}

/** "Machines: A · **B** · C (offline)": the other machines, the current one bold. */
export function switchLine(
  list: readonly Machine[],
  currentId: string,
): { id: string; name: string; current: boolean; note: string }[] {
  return list.map((o) => ({
    id: o.id,
    name: o.name,
    current: o.id === currentId,
    note: !o.online ? ' (offline)' : o.state === 'active' ? '' : ` (${o.state})`,
  }));
}

const KIND_WORDS: Record<Runner['kind'], string> = {
  persistent: 'persistent',
  ephemeral: 'one-job',
};

export interface RunnerLine {
  key: string;
  count: number;
  text: string;
}

const STATE_WORDS: Partial<Record<Runner['state'], string>> = {
  idle: 'idle',
  busy: 'busy',
  paused: 'paused',
  draining: 'draining',
  updating: 'updating',
  offline: 'offline',
  failed: 'failed',
  removing: 'being removed',
  creating: 'being created',
  not_registered: 'not registered with GitHub',
  stopped: 'stopped',
  unknown: 'state unknown',
};

const BAD_RUNNER: readonly Runner['state'][] = [
  'offline',
  'failed',
  'not_registered',
  'unknown',
  'stopped',
];

/** Runners with the same kind, backend, size, state and note are one line with a count. */
export function runnerLines(runners: readonly Runner[]): RunnerLine[] {
  const lines = new Map<string, RunnerLine>();
  for (const r of runners) {
    const doing = r.current_job ? `: ${r.current_job.job_name}` : '';
    const note = r.reason ?? r.failed_reason ?? r.unclean_reason;
    const text = `${[...new Set([r.backend, KIND_WORDS[r.kind], r.size_class].filter(Boolean))].join(', ')}, ${STATE_WORDS[r.state] ?? r.state}${doing}${note ? `. ${note}` : ''}`;
    const prev = lines.get(text);
    if (prev) prev.count += 1;
    else lines.set(text, { key: text, count: 1, text });
  }
  return [...lines.values()];
}

/** The summary of the folded Runners pane. */
export function runnersSummary(m: Machine, runners: readonly Runner[]): string {
  const n = runners.length;
  const kinds = [...new Set(runners.map((r) => r.backend).filter(Boolean))].join(' and ');
  const head = `${n} ${kinds ? `${kinds} ` : ''}${n === 1 ? 'runner' : 'runners'}`;
  if (!m.online) return `${head}, offline`;
  if (m.state === 'draining') return `${head}, draining`;
  const bad = runners.filter((r) => BAD_RUNNER.includes(r.state)).length;
  return bad === 0 ? `${head}, all healthy` : `${head}, ${bad} to look at`;
}

export interface DriveRow {
  key: string;
  /** `C:\ - system, crsp data, Docker`. */
  name: string;
  total?: number | undefined;
  free?: number | undefined;
  freePct?: number | undefined;
  days?: number | undefined;
  note?: string | undefined;
  hasDocker: boolean;
}

const ROLE_SHORT: Record<Volume['role'], string> = {
  system: 'system',
  data_dir: 'crsp data',
  docker: 'Docker',
  runner_work: 'runner work',
};

/** The drive a path is on: a Windows letter, else the path itself. */
export function driveOf(path: string): string {
  const w = /^([A-Za-z]):/.exec(path);
  return w ? `${w[1]!.toUpperCase()}:\\` : path;
}

/** One row for each drive; the roles that live on it are named in the row (merged by drive). */
export function mergeDrives(volumes: readonly Volume[]): DriveRow[] {
  const rows = new Map<string, { row: DriveRow; roles: string[] }>();
  for (const v of volumes) {
    const key = driveOf(v.path);
    let e = rows.get(key);
    if (!e) {
      e = {
        row: {
          key,
          name: key,
          total: v.total_bytes,
          free: v.free_bytes,
          freePct: v.free_pct,
          days: v.days_until_full,
          note: v.days_note,
          hasDocker: false,
        },
        roles: [],
      };
      rows.set(key, e);
    }
    for (const r of [v.role, ...(v.other_roles ?? [])]) {
      const role = ROLE_SHORT[r];
      if (!e.roles.includes(role)) e.roles.push(role);
      if (r === 'docker') e.row.hasDocker = true;
    }
    if (e.row.total === undefined) e.row.total = v.total_bytes;
    if (e.row.free === undefined) e.row.free = v.free_bytes;
    if (e.row.freePct === undefined) e.row.freePct = v.free_pct;
    if (v.days_until_full !== undefined) {
      e.row.days =
        e.row.days === undefined
          ? v.days_until_full
          : Math.min(e.row.days, v.days_until_full);
    }
    e.row.note ??= v.days_note;
  }
  return [...rows.values()].map(({ row, roles }) => ({
    ...row,
    name: `${row.name} - ${roles.join(', ')}`,
  }));
}

const IN_USE = ['running', 'done', 'failed', 'forecast'] as const;

/**
 * The busy-slots strip: the bars of every slot laid over each other, cut where a job starts or ends, each piece
 * saying how many slots are busy then. Past is done, the piece that holds now is running, the rest is forecast.
 */
export function busyStrip(
  bars: readonly Bar[],
  nowMs: number,
  rowKey = 'busy',
): TimelineBarData[] {
  const spans: { from: number; to: number }[] = [];
  for (const b of bars) {
    if (!(IN_USE as readonly string[]).includes(b.state)) continue;
    const from = Date.parse(b.start);
    const to = b.end
      ? Date.parse(b.end)
      : b.state === 'running'
        ? Math.max(nowMs, from)
        : Date.parse(b.end_hi ?? b.end_lo ?? b.start);
    if (Number.isNaN(from) || Number.isNaN(to) || to <= from) continue;
    spans.push({ from, to });
  }
  const cuts = new Set<number>();
  for (const s of spans) {
    cuts.add(s.from);
    cuts.add(s.to);
  }
  if (spans.some((s) => s.from < nowMs && s.to > nowMs)) cuts.add(nowMs);
  const points = [...cuts].sort((a, b) => a - b);
  const pieces: {
    from: number;
    to: number;
    n: number;
    state: 'done' | 'running' | 'forecast';
  }[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const from = points[i]!;
    const to = points[i + 1]!;
    const n = spans.filter((s) => s.from <= from && s.to >= to).length;
    if (n === 0) continue;
    const state = to <= nowMs ? 'done' : from >= nowMs ? 'forecast' : 'running';
    const last = pieces[pieces.length - 1];
    if (last && last.to === from && last.n === n && last.state === state) last.to = to;
    else pieces.push({ from, to, n, state });
  }
  return pieces.map((p) => ({
    id: `busy-${p.from}`,
    rowKey,
    state: p.state,
    label: `${p.n} busy`,
    startMs: p.from,
    endMs: p.to,
    detail: `${p.n} ${p.n === 1 ? 'slot' : 'slots'} busy`,
  }));
}

/** The slots that have or will have a job: the rows "Show slots" draws. */
export function usedRows(
  rows: readonly Schemas['TimelineRow'][],
  bars: readonly Bar[],
): Schemas['TimelineRow'][] {
  const used = new Set(bars.map((b) => b.row_id));
  return rows.filter((r) => used.has(r.key));
}

const slotOf = (rows: readonly Schemas['TimelineRow'][], b: Bar): string => {
  const r = rows.find((x) => x.key === b.row_id);
  return r ? ` (slot ${r.slot})` : '';
};

/** "Running now: build (slot 1), test (slot 2)" and "Next: lint, about 14:30 (slot 1); ...". */
export function nowAndNext(
  rows: readonly Schemas['TimelineRow'][],
  bars: readonly Bar[],
  nowMs: number,
  time: (ms: number) => string,
  limit = 3,
): { running: string; next: string } {
  const running = bars
    .filter((b) => b.state === 'running')
    .map((b) => `${b.label}${slotOf(rows, b)}`);
  const next = bars
    .filter((b) => b.state === 'forecast' && Date.parse(b.start) >= nowMs)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .slice(0, limit)
    .map((b) => `${b.label}, about ${time(Date.parse(b.start))}${slotOf(rows, b)}`);
  return {
    running: running.length ? running.join('; ') : 'nothing',
    next: next.length ? next.join('; ') : 'nothing planned',
  };
}

/** A fact the API did not report is `*`. */
export const or = (v: string | undefined): string =>
  v === undefined || v === '' ? FACT_UNKNOWN : v;

export { formatDuration };
