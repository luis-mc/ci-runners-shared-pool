// LOOK120: the simulated pool at one second of the clock, in two shapes. `SimPool` is plain (machines, slots, jobs)
// for a visual that draws from scratch; `OverviewScreenData` is the shape the console hands a layout's own Overview and
// Pool templates, so a layout's own board, rack, map or tree draws from it unchanged. Both come from `data.ts` only.
import type {
  OverviewCardData,
  OverviewChip,
  OverviewLane,
  OverviewScreenData,
  OverviewStep,
  OverviewTimeline,
  OverviewTone,
  ScreenJob,
  ScreenMachine,
} from '@crsp/ui';
import { JOBS, MACHINE, RUNS, clock, jobAt, loadAt, type JobView } from './data';

/** Where the routes of the prototype live. Run and Job are under Now, so the Now tab stays marked on them. */
export const NOW_PATH = '/pool/now';
export const MACHINES_PATH = '/pool/machines';
export const runPath = (id: number) => `${NOW_PATH}/runs/${id}`;
export const jobPath = (id: number) => `${NOW_PATH}/jobs/${id}`;
export const machinePath = (id: string) => `${MACHINES_PATH}/${id}`;

/** The recording started at 07:53:32 local time on 04 Dec 2026. */
const BASE_MS = new Date(2026, 11, 4, 7, 53, 32).getTime();
export const msAt = (t: number) => BASE_MS + t * 1000;
const iso = (t: number) => new Date(msAt(t)).toISOString();

export type SimJobState = 'waiting' | 'running' | 'passed' | 'failed';

export interface SimJob {
  id: number;
  name: string;
  state: SimJobState;
  repo: string;
  runId: number;
  runNumber: number;
  runTitle: string;
  /** The machine and slot that hold it (running or finished); undefined while it waits. */
  machineId?: string | undefined;
  slot?: number | undefined;
  runner?: string | undefined;
  /** One line: the step it is on, the step that failed, or why it waits. */
  line: string;
  /** Why it waits, in words, while it waits. */
  waitWhy?: string | undefined;
  /** 0 to 100 while it runs (steps done of steps), 100 when finished. */
  progress: number;
  queuedAt: number;
  startedAt?: number | undefined;
  endedAt?: number | undefined;
}

export interface SimSlot {
  n: number;
  /** The job that holds the slot, or undefined when free. */
  jobId?: number | undefined;
}

export interface SimMachine {
  id: string;
  name: string;
  os: string;
  online: boolean;
  slots: readonly SimSlot[];
  used: number;
  cpu: number;
  cpuBudget: number;
  memory: number;
  memoryBudget: number;
}

export interface SimPool {
  /** The simulated second and its clock time. */
  t: number;
  clock: string;
  nowMs: number;
  machines: readonly SimMachine[];
  /** Every job that is not skipped: running, waiting, and finished in the last 15 minutes. */
  jobs: readonly SimJob[];
  repos: readonly string[];
}

const FINISHED_WINDOW = 15 * 60;
const LABELS = ['self-hosted', 'crsp-pool'] as const;
const REPOS = RUNS.map((r) => r.repo);

function lineOf(j: JobView): string {
  const n = j.steps.length;
  if (j.state === 'waiting') return j.def.waitWhy ?? 'Waits for a runner';
  if (j.state === 'failed' && j.failedStep)
    return `Failed at step ${j.failedStep.n} of ${n}: ${j.failedStep.name}`;
  if (j.state === 'passed') return `All ${n} steps passed`;
  if (j.current) return `Step ${j.current.n} of ${n}: ${j.current.name}`;
  return 'Starting';
}

function simJob(j: JobView): SimJob | undefined {
  if (j.state === 'skipped' || j.state === 'cancelled') return undefined;
  const done = j.steps.filter(
    (s) => s.state !== 'pending' && s.state !== 'running',
  ).length;
  const held = j.state !== 'waiting';
  return {
    id: j.def.id,
    name: j.def.name,
    state: j.state,
    repo: j.run.repo,
    runId: j.run.id,
    runNumber: j.run.number,
    runTitle: j.run.title,
    machineId: held ? MACHINE.id : undefined,
    slot: held ? j.def.slot : undefined,
    runner: held ? j.def.runner : undefined,
    line: lineOf(j),
    waitWhy: j.state === 'waiting' ? j.def.waitWhy : undefined,
    progress:
      j.state === 'running'
        ? Math.round((100 * done) / Math.max(1, j.steps.length))
        : held
          ? 100
          : 0,
    queuedAt: j.def.queuedAt,
    startedAt: held ? j.def.startAt : undefined,
    endedAt: j.endedAt,
  };
}

/** The pool at second `t`, plain. */
export function poolAt(t: number): SimPool {
  const jobs = JOBS.map((d) => simJob(jobAt(d, t)))
    .filter((j): j is SimJob => j !== undefined)
    .filter(
      (j) =>
        j.state === 'running' ||
        j.state === 'waiting' ||
        t - (j.endedAt ?? t) < FINISHED_WINDOW,
    );
  const load = loadAt(t);
  const bySlot = new Map(
    jobs.filter((j) => j.state === 'running').map((j) => [j.slot ?? 0, j.id]),
  );
  const slots: SimSlot[] = Array.from({ length: MACHINE.slots }, (_, i) => ({
    n: i + 1,
    jobId: bySlot.get(i + 1),
  }));
  return {
    t,
    clock: clock(t),
    nowMs: msAt(t),
    machines: [
      {
        id: MACHINE.id,
        name: MACHINE.name,
        os: 'Windows',
        online: true,
        slots,
        used: bySlot.size,
        cpu: load.cpu,
        cpuBudget: MACHINE.cpuBudget,
        memory: load.memory,
        memoryBudget: MACHINE.memoryBudget,
      },
    ],
    jobs,
    repos: REPOS,
  };
}

// ------------------------------------------------------------------------------------- the console's shape

function screenJob(j: SimJob): ScreenJob {
  const base = {
    id: j.id,
    repository: j.repo,
    job_name: j.name,
    workflow: 'CI',
    labels: LABELS,
    queued_at: iso(j.queuedAt),
  };
  if (j.state === 'waiting')
    return {
      ...base,
      state: 'queued',
      wait_reason: 'over_memory',
      wait_text: j.waitWhy,
    };
  const held = {
    ...base,
    machine_id: j.machineId,
    runner_name: j.runner,
    isolation: 'persistent',
    started_at: j.startedAt === undefined ? undefined : iso(j.startedAt),
  };
  if (j.state === 'running') return { ...held, state: 'running' };
  return {
    ...held,
    state: 'done',
    result: j.state === 'passed' ? 'success' : 'failure',
    completed_at: j.endedAt === undefined ? undefined : iso(j.endedAt),
  };
}

function screenMachine(m: SimMachine): ScreenMachine {
  return {
    id: m.id,
    name: m.name,
    os: 'windows',
    arch: 'amd64',
    state: 'online',
    online: m.online,
    slots_used: m.used,
    settings: {
      job_slots: m.slots.length,
      budget_cpu_pct: m.cpuBudget,
      budget_memory_pct: m.memoryBudget,
    },
    load: { cpu_pct: m.cpu, memory_pct: m.memory },
  };
}

const STEP: Record<SimJobState, OverviewStep> = {
  waiting: 'room',
  running: 'running',
  passed: 'finished',
  failed: 'finished',
};
const TONE: Record<SimJobState, OverviewTone> = {
  waiting: 'warn',
  running: 'info',
  passed: 'ok',
  failed: 'problem',
};

function chipOf(j: SimJob): OverviewChip {
  return {
    id: j.id,
    name: j.name,
    step: STEP[j.state],
    tone: TONE[j.state],
    title: `${j.name} in ${j.repo} #${j.runNumber}: ${j.line}`,
    to: jobPath(j.id),
    update: j.line,
  };
}

function timelineOf(p: SimPool): OverviewTimeline {
  const m = p.machines[0] as SimMachine;
  const rows = [
    ...m.slots
      .filter((s) => p.jobs.some((j) => j.slot === s.n))
      .map((s) => ({
        key: `${m.id}:${s.n}`,
        machine: m.name,
        label: `slot ${s.n}`,
        waiting: false,
      })),
    { key: `${m.id}:waiting`, machine: m.name, label: 'waiting', waiting: true },
  ];
  const bars = p.jobs.map((j) => ({
    id: String(j.id),
    rowKey: j.slot === undefined ? `${m.id}:waiting` : `${m.id}:${j.slot}`,
    state:
      j.state === 'waiting'
        ? 'waiting_room'
        : j.state === 'running'
          ? 'running'
          : j.state === 'passed'
            ? 'done'
            : 'failed',
    label: j.name,
    startMs: msAt(j.startedAt ?? j.queuedAt),
    endMs: j.endedAt === undefined ? undefined : msAt(j.endedAt),
    waitFromMs: msAt(j.queuedAt),
    to: jobPath(j.id),
  }));
  return {
    rows,
    bars,
    fromMs: p.nowMs - 10 * 60_000,
    toMs: p.nowMs + 5 * 60_000,
    nowMs: p.nowMs,
  };
}

/** The pool at second `t` as the console hands it to a layout's Overview or Pool template (`data.view` included). */
export function overviewOf(p: SimPool): OverviewScreenData {
  const running = p.jobs.filter((j) => j.state === 'running');
  const waiting = p.jobs.filter((j) => j.state === 'waiting');
  const finished = p.jobs.filter((j) => j.state === 'passed' || j.state === 'failed');
  const lanes: OverviewLane[] = p.repos.map((name) => ({
    name,
    chips: p.jobs.filter((j) => j.repo === name).map(chipOf),
    finished: 0,
  }));
  const cards: OverviewCardData[] = p.machines.map((m) => ({
    id: m.id,
    title: m.name,
    tone: m.online ? (m.used > 0 ? 'info' : 'ok') : 'off',
    status: m.online ? 'taking jobs' : 'offline',
    cpu: { text: `${m.cpu}% of ${m.cpuBudget}%`, percent: m.cpu },
    memory: { text: `${m.memory}% of ${m.memoryBudget}%`, percent: m.memory },
    over: m.cpu > m.cpuBudget,
    running: running
      .filter((j) => j.machineId === m.id)
      .map((j) => j.name)
      .join(', '),
    to: machinePath(m.id),
  }));
  return {
    machines: p.machines.map(screenMachine),
    running: running.map(screenJob),
    queued: waiting.map(screenJob),
    queuedCount: waiting.length,
    asOf: p.nowMs,
    finished: finished.map(screenJob),
    repositories: p.repos,
    view: {
      counts: {
        running: running.length,
        starting: 0,
        queued: waiting.length,
        noRunner: 0,
      },
      board: {
        lanes,
        running: running.length,
        waiting: waiting.length,
        finished: finished.length,
      },
      machineCards: cards,
      timeline: timelineOf(p),
      nextRows: waiting.map((j) => ({
        id: j.id,
        job: j.name,
        status: 'Waiting for room',
        tone: 'warn' as const,
        when: 'start not known',
      })),
      needsYou: [],
      findings: [],
      labels: [...LABELS],
    },
  };
}
