// The steps of a job (LOOK78): the six plain steps a job passes through, derived from the gate that stops it, the
// runs a job belongs to, the runner of each job and the latest update line of each job. Pure functions over the pool
// graph (`graph.ts`) and the live state it returns; the Step board (`src/parts/StepBoard`) only draws what is here.
// Words come from `ui.steps` and `ui.graph` in data.ts.
import { duration } from './data.ts';
import type { DemoData, Job, Ui } from './data.ts';
import { indexGraph } from './graph.ts';
import type {
  GateId,
  GraphLive,
  GraphReason,
  GraphResult,
  GraphNode,
  JobLive,
  JobNode,
  PoolGraph,
  RunnerNode,
  SlotNode,
} from './graphTypes.ts';

// ---------------------------------------------------------------------------------------------- steps

/** The six steps, always in this order. */
export const STEP_IDS = [
  'queued',
  'finding',
  'room',
  'starting',
  'running',
  'finished',
] as const;
export type StepId = (typeof STEP_IDS)[number];

/** Gates 1 and 2 are `finding`, 3 to 6 are `room`, 7 is `starting` (V3-BRIEF.md, Step board). */
export function stepOfGate(gate: GateId): StepId {
  return gate <= 2 ? 'finding' : gate <= 6 ? 'room' : 'starting';
}

/** A job that has just joined the queue stays in `queued` this many seconds before its gate is shown. */
export const ARRIVE_SECONDS = 2.5;

export type StepTone = 'ok' | 'info' | 'warn' | 'problem' | 'off' | 'time';

export const TONE_GLYPH: Record<StepTone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
};

const RESULT_TONE: Record<GraphResult, StepTone> = {
  success: 'ok',
  failure: 'problem',
  cancelled: 'off',
  timed_out: 'problem',
  lost: 'problem',
};

// ---------------------------------------------------------------------------------------------- model

/** A run: the jobs of one workflow on one branch of one repository. */
export interface RunInfo {
  /** `r-<number>`, used in addresses. */
  key: string;
  /** The run number shown (`Run 4118`): the highest job number of the run. */
  number: number;
  repoId: string;
  repo: string;
  workflow: string;
  branch: string;
  /** Job ids, in the order of the graph. */
  jobs: readonly string[];
}

/** What never changes about a job: its run, and where it ran or was planned to run. */
export interface JobHome {
  job: JobNode;
  run: string;
  repoId: string;
  /** The machine of a job that is not queued (from the data or the live script). */
  machineId: string | null;
  /** The runner of a job that runs or ran (from the slot it holds, the live script or, for old jobs, spread). */
  runnerId: string | null;
  /** Seconds the job had run at time 0 of the loop (running jobs), or the whole run time (finished jobs). */
  ran: number | null;
}

export interface StepModel {
  runs: readonly RunInfo[];
  runBy: ReadonlyMap<string, RunInfo>;
  homes: ReadonlyMap<string, JobHome>;
  /** Times (seconds in the loop) of the live events of each job, in time order. */
  queuedAt: ReadonlyMap<string, readonly number[]>;
  startedAt: ReadonlyMap<string, readonly number[]>;
  finishedAt: ReadonlyMap<string, readonly number[]>;
}

const cache = new WeakMap<PoolGraph, StepModel>();

const numberOf = (id: string): number => Number(/(\d+)$/.exec(id)?.[1] ?? 0);

export function stepModel(graph: PoolGraph, data: DemoData): StepModel {
  const hit = cache.get(graph);
  if (hit) return hit;
  const idx = indexGraph(graph);
  const dataJob = new Map<string, Job>(data.jobs.map((j) => [j.id, j]));
  const machineByName = new Map(
    graph.nodes.filter((n) => n.kind === 'machine').map((n) => [n.name, n.id] as const),
  );
  const runnersOf = new Map<string, RunnerNode[]>();
  for (const n of graph.nodes)
    if (n.kind === 'runner' && n.parent)
      runnersOf.set(n.parent, [...(runnersOf.get(n.parent) ?? []), n]);

  const held = new Map<string, string | null>();
  for (const e of graph.edges) if (e.kind === 'holds') held.set(e.to, e.runner);
  const startRunner = new Map<string, string>();
  const startMachine = new Map<string, string>();
  const queuedAt = new Map<string, number[]>();
  const startedAt = new Map<string, number[]>();
  const finishedAt = new Map<string, number[]>();
  const push = (m: Map<string, number[]>, k: string, t: number) =>
    m.set(k, [...(m.get(k) ?? []), t]);
  for (const ev of graph.events) {
    if (ev.kind === 'queued') push(queuedAt, ev.job, ev.t);
    else if (ev.kind === 'started') {
      push(startedAt, ev.job, ev.t);
      if (!startRunner.has(ev.job)) startRunner.set(ev.job, ev.runner);
      if (!startMachine.has(ev.job)) startMachine.set(ev.job, ev.machine);
    } else if (ev.kind === 'finished') push(finishedAt, ev.job, ev.t);
  }

  const groups = new Map<
    string,
    { info: Omit<RunInfo, 'jobs' | 'number'>; jobs: JobNode[] }
  >();
  for (const n of graph.nodes) {
    if (n.kind !== 'job') continue;
    const run = n.parent ? idx.byId.get(n.parent) : undefined;
    const wf = run?.parent ? idx.byId.get(run.parent) : undefined;
    const repo = wf?.parent ? idx.byId.get(wf.parent) : undefined;
    if (!wf || !repo) continue;
    const key = `${repo.id}|${wf.name}|${n.branch}`;
    const g = groups.get(key) ?? {
      info: {
        key: '',
        repoId: repo.id,
        repo: repo.name,
        workflow: wf.name,
        branch: n.branch,
      },
      jobs: [],
    };
    g.jobs.push(n);
    groups.set(key, g);
  }
  const runs: RunInfo[] = [];
  const homes = new Map<string, JobHome>();
  for (const g of groups.values()) {
    const number = Math.max(...g.jobs.map((j) => numberOf(j.id)));
    const info: RunInfo = {
      ...g.info,
      key: `r-${number}`,
      number,
      jobs: g.jobs.map((j) => j.id),
    };
    runs.push(info);
    for (const j of g.jobs) {
      const d = dataJob.get(j.id);
      const machineId =
        (d?.machine ? machineByName.get(d.machine) : undefined) ??
        startMachine.get(j.id) ??
        null;
      let runnerId = held.get(j.id) ?? startRunner.get(j.id) ?? null;
      if (!runnerId && machineId && j.state === 'done') {
        // The demo data names the machine of an old job, not its runner: spread the old jobs over the runners.
        const rs = runnersOf.get(machineId) ?? [];
        runnerId = rs.length > 0 ? rs[numberOf(j.id) % rs.length]!.id : null;
      }
      homes.set(j.id, {
        job: j,
        run: info.key,
        repoId: g.info.repoId,
        machineId,
        runnerId,
        ran: d?.ran ?? null,
      });
    }
  }
  runs.sort((a, b) => b.number - a.number);
  const model: StepModel = {
    runs,
    runBy: new Map(runs.map((r) => [r.key, r])),
    homes,
    queuedAt,
    startedAt,
    finishedAt,
  };
  cache.set(graph, model);
  return model;
}

// ---------------------------------------------------------------------------------------------- one job

/** One job as the Step board shows it. */
export interface JobView {
  id: string;
  name: string;
  step: StepId;
  tone: StepTone;
  glyph: string;
  /** The single latest update, one line. */
  update: string;
  run: RunInfo;
  repo: string;
  machineId: string | null;
  machine: string | null;
  runnerId: string | null;
  runner: string | null;
  slot: number | null;
  /** The gate and the reason that stop a waiting job. */
  gate: GateId | null;
  gateName: string | null;
  reason: GraphReason | null;
  reasonLong: string | null;
  place: number | null;
  result: GraphResult | null;
}

const last = (list: readonly number[] | undefined, t: number): number | undefined => {
  let out: number | undefined;
  for (const x of list ?? []) if (x <= t) out = x;
  return out;
};

/** Step of one job at second `t` of the loop, or null when the job is not queued yet. */
export function stepOfJob(
  jl: JobLive,
  model: StepModel,
  id: string,
  t: number,
): StepId | null {
  switch (jl.state) {
    case 'absent':
      return null;
    case 'queued': {
      if (jl.gate === null) return 'queued';
      const at = last(model.queuedAt.get(id), t);
      if (at !== undefined && t - at < ARRIVE_SECONDS) return 'queued';
      return stepOfGate(jl.gate);
    }
    case 'starting':
      return 'starting';
    case 'running':
      return 'running';
    case 'done':
      return 'finished';
  }
}

function runTime(model: StepModel, id: string, t: number, finished: boolean): number {
  const home = model.homes.get(id);
  const start = last(model.startedAt.get(id), t);
  const end = last(model.finishedAt.get(id), t);
  if (finished) {
    if (end === undefined) return home?.ran ?? 0;
    return start === undefined ? (home?.ran ?? 0) + end : end - start;
  }
  return start === undefined ? (home?.ran ?? 0) + t : t - start;
}

/** Every job that is queued or further, as the board shows it at second `t`. */
export function jobViews(
  graph: PoolGraph,
  data: DemoData,
  ui: Ui,
  live: GraphLive,
  t: number,
): JobView[] {
  const model = stepModel(graph, data);
  const idx = indexGraph(graph);
  const s = ui.steps;
  const out: JobView[] = [];
  const nameOf = (id: string | null) => (id ? (idx.byId.get(id)?.name ?? null) : null);
  for (const run of model.runs) {
    for (const id of run.jobs) {
      const jl = live.jobs[id];
      const home = model.homes.get(id);
      if (!jl || !home) continue;
      const step = stepOfJob(jl, model, id, t);
      if (!step) continue;
      const machineId = jl.machine ?? home.machineId;
      const runnerId = jl.runner ?? home.runnerId;
      const slotNode = jl.slot
        ? (idx.byId.get(jl.slot) as SlotNode | undefined)
        : undefined;
      const slot = slotNode?.kind === 'slot' ? slotNode.n : null;
      const machine = nameOf(machineId);
      const reason = jl.reason;
      const long = reason ? graph.gates.reasons[reason].long : null;
      const short = reason ? graph.gates.reasons[reason].short : null;
      const gate = jl.gate;
      const gateName = gate
        ? (graph.gates.order.find((g) => g.id === gate)?.name ?? null)
        : null;
      let tone: StepTone = 'off';
      let update: string;
      if (step === 'queued') {
        tone = 'warn';
        update = s.update.joined;
      } else if (step === 'finding' || step === 'room') {
        tone = gate === 1 ? 'problem' : 'warn';
        update = s.update.waits(short ?? '', machine, jl.place);
      } else if (step === 'starting') {
        tone = 'time';
        update = machine
          ? s.update.starting(machine, slot)
          : s.update.waits(short ?? '', null, null);
      } else if (step === 'running') {
        tone = 'info';
        update = s.update.running(
          duration(runTime(model, id, t, false)),
          machine ?? '',
          slot,
        );
      } else {
        const result: GraphResult = jl.result ?? 'success';
        tone = RESULT_TONE[result];
        update = s.update.finished[result](duration(runTime(model, id, t, true)));
      }
      out.push({
        id,
        name: home.job.name,
        step,
        tone,
        glyph: TONE_GLYPH[tone],
        update,
        run,
        repo: run.repo,
        machineId,
        machine,
        runnerId,
        runner: nameOf(runnerId),
        slot,
        gate,
        gateName,
        reason,
        reasonLong: long,
        place: jl.place,
        result: jl.state === 'done' ? (jl.result ?? 'success') : null,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- lanes

export type BoardScope = 'run' | 'machine' | 'runner' | 'overview';

export interface Lane {
  id: string;
  /** The lane heading; null for a board with one lane and no heading. */
  title: string | null;
  /** What choosing the heading opens: a run board or a runner board. */
  open: { screen: 'run' | 'runner'; id: string } | null;
  jobs: readonly JobView[];
  /** Finished jobs of the lane, for the overview (counted, not drawn). */
  finished: number;
}

/** The lanes of a board. `subject` is a run key, a machine id or a runner id; the overview has none. */
export function lanesFor(
  scope: BoardScope,
  subject: string | null,
  views: readonly JobView[],
  graph: PoolGraph,
  ui: Ui,
): Lane[] {
  switch (scope) {
    case 'run':
      return [
        {
          id: `run:${subject}`,
          title: null,
          open: null,
          jobs: views.filter((v) => v.run.key === subject),
          finished: 0,
        },
      ];
    case 'runner':
      return [
        {
          id: `runner:${subject}`,
          title: null,
          open: null,
          jobs: views.filter((v) => v.runnerId === subject),
          finished: 0,
        },
      ];
    case 'machine': {
      const runners = graph.nodes
        .filter((n): n is RunnerNode => n.kind === 'runner' && n.parent === subject)
        .sort((a, b) => a.order - b.order);
      const lanes: Lane[] = runners.map((r) => ({
        id: r.id,
        title: r.name,
        open: { screen: 'runner', id: r.id },
        jobs: views.filter((v) => v.runnerId === r.id),
        finished: 0,
      }));
      lanes.push({
        id: `${subject}:none`,
        title: ui.steps.lane.unassigned,
        open: null,
        jobs: views.filter((v) => v.machineId === subject && v.runnerId === null),
        finished: 0,
      });
      return lanes;
    }
    case 'overview': {
      const repos = graph.nodes
        .filter((n) => n.kind === 'repository')
        .sort((a, b) => a.order - b.order);
      return repos.map((r) => {
        const mine = views.filter((v) => v.run.repoId === r.id);
        // The newest run of the repository that still waits or runs is the one a lane opens.
        const live = mine.filter((v) => v.step !== 'finished');
        const target = live.length > 0 ? live[0]!.run.key : (mine[0]?.run.key ?? null);
        return {
          id: r.id,
          title: r.name,
          open: target ? { screen: 'run' as const, id: target } : null,
          jobs: live,
          finished: mine.length - live.length,
        };
      });
    }
  }
}

// ---------------------------------------------------------------------------------------------- status line

export interface StepCounts {
  total: number;
  waiting: number;
  running: number;
  finished: number;
}

export function countSteps(views: readonly JobView[], extraFinished = 0): StepCounts {
  const c: StepCounts = {
    total: views.length + extraFinished,
    waiting: 0,
    running: 0,
    finished: extraFinished,
  };
  for (const v of views) {
    if (v.step === 'finished') c.finished += 1;
    else if (v.step === 'running' || v.step === 'starting') c.running += 1;
    else c.waiting += 1;
  }
  return c;
}

/** The status line of a board ("Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting"). */
export function statusLine(
  scope: BoardScope,
  subject: string | null,
  lanes: readonly Lane[],
  model: StepModel,
  graph: PoolGraph,
  ui: Ui,
): string {
  const views = lanes.flatMap((l) => l.jobs);
  const c = countSteps(
    views,
    lanes.reduce((n, l) => n + l.finished, 0),
  );
  const s = ui.steps.status;
  if (scope === 'run') {
    const run = subject ? model.runBy.get(subject) : undefined;
    // A run counts its jobs that are not queued yet too.
    const total = run ? run.jobs.length : c.total;
    return s.run(
      run?.number ?? 0,
      run?.repo ?? '',
      c.finished,
      total,
      c.running,
      c.waiting,
    );
  }
  const name = subject ? (indexGraph(graph).byId.get(subject)?.name ?? '') : ui.product;
  return s.lane(name, c.running, c.waiting, c.finished);
}

// ---------------------------------------------------------------------------------------------- defaults

/** The run a bare `run` screen shows: the run with the most steps in play. */
export function defaultRun(
  model: StepModel,
  views: readonly JobView[],
): RunInfo | undefined {
  let best: { run: RunInfo; score: number } | undefined;
  for (const run of model.runs) {
    const mine = views.filter((v) => v.run.key === run.key);
    const score = new Set(mine.map((v) => v.step)).size * 100 + mine.length;
    if (!best || score > best.score) best = { run, score };
  }
  return best?.run;
}

/** The runner a bare `runner` screen shows: the one with the most jobs in the data. */
export function defaultRunner(
  model: StepModel,
  graph: PoolGraph,
): RunnerNode | undefined {
  const count = new Map<string, number>();
  for (const h of model.homes.values())
    if (h.runnerId) count.set(h.runnerId, (count.get(h.runnerId) ?? 0) + 1);
  const runners = graph.nodes.filter((n): n is RunnerNode => n.kind === 'runner');
  return runners.sort(
    (a, b) => (count.get(b.id) ?? 0) - (count.get(a.id) ?? 0) || a.order - b.order,
  )[0];
}

export type { GraphNode };
