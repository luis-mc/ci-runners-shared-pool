// CRSP732 (WP-A; prototype `overview205.tsx` data half): the numbers of the six overview cards as pure functions of the
// loaded lists, so a card and its test read the same numbers. Every count is from the same lists the page it opens shows.
import { problemPath } from '../../doctor/problems';
import type { Schemas } from '../../../api/api';
import type { StatusKind } from '@snap/ui';
import type { JobItem, RunView } from '../common/model/types';
import { RUNNING_STATE } from '../../runnermodel/runnerCounts';

type Finding = Schemas['DoctorFinding'];
type Runner = Schemas['Runner'];
type Machine = Schemas['Machine'];

/** The value at a share of the sorted list (nearest rank). */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))] ?? 0;
}

/** How many of the intervals `[start, end)` hold each of `n` equally spaced seconds ending at `until`, oldest first. */
export function activeTrend(
  spans: readonly { start: number; end: number | undefined }[],
  until: number,
  stepSecs: number,
  n: number,
): number[] {
  return Array.from({ length: n }, (_, i) => {
    const at = until - (n - 1 - i) * stepSecs;
    return spans.filter((s) => s.start <= at && (s.end === undefined || at < s.end))
      .length;
  });
}

export const runSpan = (r: RunView) => ({ start: r.startAt, end: r.endedAt });
export const jobSpan = (j: JobItem) => ({
  start: j.view.def.startAt,
  end: j.state === 'waiting' ? undefined : j.view.endedAt,
});

// ------------------------------------------------------------------------------------------ warnings

export interface Warning {
  key: string;
  kind: StatusKind;
  word: string;
  title: string;
  to: string;
  /** The problem kind: the Doctor check that found it. */
  check: string;
}

const SEVERITY: Record<StatusKind, number> = {
  failed: 0,
  waiting: 1,
  running: 2,
  info: 3,
  off: 4,
  ok: 5,
};

/** Every warning and error: the Doctor findings that fail or warn (the header's Needs you count), worst first. */
export function warningsOf(findings: readonly Finding[]): Warning[] {
  return findings
    .filter((f) => f.severity === 'fail' || f.severity === 'warn')
    .map((f): Warning => ({
      key: f.finding_id ?? `${f.check}:${f.subject.id}`,
      kind: f.severity === 'fail' ? 'failed' : 'waiting',
      word: f.severity === 'fail' ? 'error' : 'warning',
      title: f.title,
      to: problemPath(f),
      check: f.check,
    }))
    .sort((a, b) => SEVERITY[a.kind] - SEVERITY[b.kind]);
}

export interface WarningGroup extends Warning {
  /** How many findings of this kind and severity. */
  count: number;
}

/** One row per problem kind (the same check, severity and title, so "no online runner carries the labels of X" is one row
 * said six times), worst first; the count says how many findings it stands for. */
export function groupWarnings(all: readonly Warning[]): WarningGroup[] {
  const groups = new Map<string, WarningGroup>();
  for (const w of all) {
    const key = `${w.kind}:${w.check}:${w.title}`;
    const hit = groups.get(key);
    if (hit) hit.count += 1;
    else groups.set(key, { ...w, key, count: 1 });
  }
  return [...groups.values()].sort(
    (a, b) => SEVERITY[a.kind] - SEVERITY[b.kind] || b.count - a.count,
  );
}

// ------------------------------------------------------------------------------------------ runners and machines

export type RunnerBucket = 'busy' | 'idle' | 'draining' | 'offline' | 'failed';

export const RUNNER_BUCKET: Record<RunnerBucket, { kind: StatusKind; word: string }> = {
  busy: { kind: 'running', word: 'busy' },
  idle: { kind: 'ok', word: 'idle' },
  draining: { kind: 'waiting', word: 'not taking jobs' },
  offline: { kind: 'off', word: 'offline' },
  failed: { kind: 'failed', word: 'failed' },
};

export function runnerBucket(r: Pick<Runner, 'state' | 'removal'>): RunnerBucket {
  // CRSP911: a runner with a removal running is removing, not busy, whatever its listener says.
  if (r.removal && r.removal.state !== 'done' && r.state !== 'failed') return 'draining';
  switch (r.state) {
    // LOOK508: "busy" is the one definition of "running now" the machine page uses (runnermodel/runnerCounts.ts).
    case RUNNING_STATE:
      return 'busy';
    case 'idle':
      return 'idle';
    case 'failed':
      return 'failed';
    case 'paused':
    case 'draining':
    case 'removing':
      return 'draining';
    default:
      return 'offline';
  }
}

export interface MachineLine {
  id: string;
  name: string;
  kind: StatusKind;
  word: string;
  busy: number;
  total: number;
  cpu: number | undefined;
  mem: number | undefined;
  disk: number | undefined;
}

/** A machine as one line of the Machines card; problems first. */
export function machineLines(machines: readonly Machine[]): MachineLine[] {
  return machines
    .map((m): MachineLine => {
      const problem = m.problem !== undefined || (m.runner_problems?.length ?? 0) > 0;
      const load = m.load && !m.load.stale ? m.load : undefined;
      const [kind, word]: [StatusKind, string] = !m.online
        ? ['off', 'offline']
        : problem
          ? ['failed', 'needs a look']
          : m.taking.taking_jobs
            ? ['ok', 'online']
            : ['waiting', 'not taking jobs'];
      return {
        id: m.id,
        name: m.name,
        kind,
        word,
        busy: m.slots_used,
        total: m.settings.job_slots,
        cpu: load?.cpu_known ? Math.round(load.cpu_pct ?? 0) : undefined,
        mem: load?.memory_known ? Math.round(load.memory_pct ?? 0) : undefined,
        disk:
          m.worst_disk_used_pct === undefined
            ? undefined
            : Math.round(m.worst_disk_used_pct),
      };
    })
    .sort((a, b) => SEVERITY[a.kind] - SEVERITY[b.kind] || a.name.localeCompare(b.name));
}
