// LOOK167 (port round 1, P14): the pool facts the layout visuals read, built from the live console data: the overview
// the stream keeps, the machine list and the jobs that finished in the last 15 minutes. Pure functions; the page loads.
// A job carries no slot number, so a machine's running jobs take its slots 1..n in the order they started.
import type { VisualJob, VisualMachine, VisualPool } from '@snap/ui/visuals';
import type { Schemas } from '../../api/api';

type Job = Schemas['Job'];
type Machine = Schemas['Machine'];

/** Finished jobs show for this long, as on Now (Q-N11: a fixed window). */
export const FINISHED_WINDOW_MS = 15 * 60_000;

const ms = (iso: string | undefined): number | undefined => {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? undefined : t;
};

/** "10:04:07", the clock time of the last change, in the browser's zone. */
export function clockText(at: number): string {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function runLine(j: Job): string {
  if (j.state === 'queued') return j.wait_text ?? 'Waiting for a runner.';
  if (j.state === 'running') {
    if (!j.started_at) return 'Starting on the runner.';
    const s = j.step_current;
    if (!s) return 'Running.';
    return j.steps_total
      ? `Step ${s.number} of ${j.steps_total}: ${s.name}`
      : `Step ${s.number}: ${s.name}`;
  }
  if (j.result === 'success') return 'Passed.';
  if (j.failed_step)
    return `Failed at step ${j.failed_step.number}: ${j.failed_step.name}`;
  return j.failure_summary ?? 'Did not pass.';
}

function progressOf(j: Job, nowMs: number): number {
  if (j.state === 'done') return 100;
  if (j.state !== 'running' || !j.started_at) return 0;
  if (j.step_current && j.steps_total)
    return Math.min(99, Math.round(((j.step_current.number - 1) / j.steps_total) * 100));
  const took = nowMs - (ms(j.started_at) ?? nowMs);
  return Math.max(1, Math.min(95, Math.round((took / 600_000) * 100)));
}

/** The jobs of the facts: running and waiting ones, then those finished inside the window. */
export function visualJobs(
  running: readonly Job[],
  queued: readonly Job[],
  finished: readonly Job[],
  nowMs: number,
): VisualJob[] {
  const slotOf = new Map<number, number>();
  const next = new Map<string, number>();
  const byStart = [...running].sort(
    (a, b) => (ms(a.started_at) ?? 0) - (ms(b.started_at) ?? 0) || a.id - b.id,
  );
  for (const j of byStart) {
    if (!j.machine_id) continue;
    const n = (next.get(j.machine_id) ?? 0) + 1;
    next.set(j.machine_id, n);
    slotOf.set(j.id, n);
  }
  const recent = finished.filter((j) => {
    const at = ms(j.completed_at);
    return at !== undefined && nowMs - at <= FINISHED_WINDOW_MS;
  });
  const make = (j: Job): VisualJob => {
    const state: VisualJob['state'] =
      j.state === 'queued'
        ? 'waiting'
        : j.state === 'running'
          ? 'running'
          : j.result === 'success'
            ? 'passed'
            : 'failed';
    const slot = slotOf.get(j.id);
    return {
      id: j.id,
      name: j.job_name,
      state,
      repo: j.repository,
      runNumber: j.run_id,
      runTitle: j.run_title,
      machineId: j.machine_id,
      slot,
      line: runLine(j),
      waitWhy: j.state === 'queued' ? j.wait_text : undefined,
      progress: progressOf(j, nowMs),
      queuedAt: ms(j.queued_at) ?? nowMs,
      startedAt: ms(j.started_at),
      endedAt: ms(j.completed_at),
    };
  };
  return [...running, ...queued, ...recent].map(make);
}

export function visualMachines(
  machines: readonly Machine[],
  jobs: readonly VisualJob[],
): VisualMachine[] {
  return machines.map((m) => {
    const total = Math.max(0, m.settings.job_slots);
    const mine = jobs.filter((j) => j.state === 'running' && j.machineId === m.id);
    const slots = Array.from({ length: total }, (_, i) => ({
      n: i + 1,
      jobId: mine.find((j) => j.slot === i + 1)?.id,
    }));
    return {
      id: m.id,
      name: m.name,
      online: m.online,
      slots,
      used: m.slots_used,
      cpu: m.load?.cpu_pct ?? 0,
      cpuBudget: m.settings.budget_cpu_pct ?? 100,
      memory: m.load?.memory_pct ?? 0,
      memoryBudget: m.settings.budget_memory_pct ?? 100,
    };
  });
}

/** The pool at one moment. `history` starts empty; the page fills it with the seconds it has seen. */
export function visualPool(
  overview: Schemas['Overview'],
  machines: readonly Machine[],
  finished: readonly Job[],
  nowMs: number,
  changedAt: number,
): VisualPool {
  const jobs = visualJobs(overview.running, overview.queued ?? [], finished, nowMs);
  return {
    clock: clockText(changedAt),
    nowMs,
    machines: visualMachines(machines, jobs),
    jobs,
    history: [],
  };
}

export const machinePath = (id: string): string => `/pool/machines/${id}`;
