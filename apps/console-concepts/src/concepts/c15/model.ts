// Concept 15 (Rack): the pool as racks. One snapshot of the graph, either live (the small pool, with the clock)
// or static (graph.big, 120 machines). Pure code, no words. Order is by identity: system, then machine order.
import { indexGraph } from '../../graph.ts';
import type {
  GateId,
  GraphBody,
  GraphLive,
  GraphMachineState,
  GraphNode,
  GraphReason,
  GraphResult,
  GraphJobState,
  LabelNode,
  RunnerNode,
  RunnerSize,
  RunnerState,
  SlotKind,
  SlotNode,
  SystemNode,
} from '../../screens.ts';

export interface SlotView {
  id: string;
  n: number;
  kind: SlotKind;
  job: string | null;
  runner: string | null;
}

export interface RunnerView {
  id: string;
  name: string;
  state: RunnerState;
  size: RunnerSize | null;
  managed: boolean;
  persistence: 'persistent' | 'ephemeral';
  labels: readonly string[];
}

export interface MachineView {
  id: string;
  name: string;
  system: string;
  os: string;
  arch: string;
  state: GraphMachineState;
  battery: boolean;
  load: number | null;
  budget: number;
  overBudget: boolean;
  poolSize: { cpus: number; memoryGib: number } | null;
  slots: SlotView[];
  runners: RunnerView[];
  /** Queued job ids with a ticket here, first in line first. */
  tickets: string[];
  used: number;
}

export interface JobView {
  id: string;
  name: string;
  repoId: string;
  repo: string;
  run: number;
  labels: readonly string[];
  state: GraphJobState;
  result: GraphResult | null;
  gate: GateId | null;
  reason: GraphReason | null;
  machine: string | null;
  place: number | null;
  slot: string | null;
  lane: string;
  order: number;
}

export interface Lane {
  key: string;
  labels: readonly string[];
  /** Labels of this lane that no runner carries. */
  loose: readonly string[];
  /** Queued jobs, in queue order. */
  jobs: JobView[];
}

export interface SystemView {
  id: string;
  name: string;
  os: string;
  arch: string;
  machines: MachineView[];
}

export interface Snap {
  systems: SystemView[];
  machines: Map<string, MachineView>;
  jobs: Map<string, JobView>;
  queue: JobView[];
  lanes: Lane[];
  stopped: Record<GateId, string[]>;
  labels: LabelNode[];
}

export const GATE_LIST: readonly GateId[] = [1, 2, 3, 4, 5, 6, 7];

/** Build the snapshot of a graph body; `live` overrides the state of the nodes when given. */
export function buildSnap(body: GraphBody, live: GraphLive | null): Snap {
  const idx = indexGraph(body);
  const labels = body.nodes.filter((n): n is LabelNode => n.kind === 'label');
  const labelByName = new Map(labels.map((l) => [l.name, l]));

  const repoOf = (id: string): { repoId: string; repo: string; run: number } => {
    let n: GraphNode | undefined = idx.byId.get(id);
    let run = 0;
    while (n && n.kind !== 'repository') {
      if (n.kind === 'run') run = n.runId;
      n = n.parent ? idx.byId.get(n.parent) : undefined;
    }
    return { repoId: n?.id ?? '', repo: n?.name ?? '', run };
  };

  // Jobs.
  const stopOf = new Map(body.stops.map((s) => [s.job, s]));
  const ticketOf = new Map<
    string,
    { to: string; place: number; reason: GraphReason; gate: GateId }
  >();
  for (const e of body.edges)
    if (e.kind === 'ticket')
      ticketOf.set(e.from, { to: e.to, place: e.place, reason: e.reason, gate: e.gate });
  const holdOf = new Map<string, string>();
  for (const e of body.edges) if (e.kind === 'holds') holdOf.set(e.to, e.from);

  const jobs = new Map<string, JobView>();
  for (const n of body.nodes) {
    if (n.kind !== 'job') continue;
    const lj = live?.jobs[n.id];
    const state = lj?.state ?? n.state;
    const queued = state === 'queued';
    const stop = stopOf.get(n.id);
    const tk = ticketOf.get(n.id);
    const r = repoOf(n.id);
    jobs.set(n.id, {
      id: n.id,
      name: n.name,
      repoId: r.repoId,
      repo: r.repo,
      run: r.run,
      labels: n.labels,
      state,
      result: lj ? lj.result : n.result,
      gate: queued ? (lj ? lj.gate : (stop?.gate ?? tk?.gate ?? null)) : null,
      reason: queued ? (lj ? lj.reason : (stop?.reason ?? tk?.reason ?? null)) : null,
      machine: lj ? lj.machine : (tk?.to ?? null),
      place: queued ? (lj ? lj.place : (tk?.place ?? null)) : null,
      slot: lj ? lj.slot : (holdOf.get(n.id) ?? null),
      lane: n.labels.join(' '),
      order: lj ? lj.order : n.queueOrder,
    });
  }

  // Machines, by system then identity.
  const systems: SystemView[] = body.nodes
    .filter((n): n is SystemNode => n.kind === 'system')
    .sort((a, b) => a.order - b.order)
    .map((s) => ({ id: s.id, name: s.name, os: s.os, arch: s.arch, machines: [] }));
  const sysById = new Map(systems.map((s) => [s.id, s]));
  const machines = new Map<string, MachineView>();
  const machineNodes = body.nodes
    .filter((n) => n.kind === 'machine')
    .sort((a, b) => a.order - b.order);
  for (const m of machineNodes) {
    if (m.kind !== 'machine') continue;
    const kids = idx.children.get(m.id) ?? [];
    const slotNodes = kids.filter((k): k is SlotNode => k.kind === 'slot');
    const slots: SlotView[] = slotNodes.map((s) => {
      const job = live ? (live.slots[s.id] ?? null) : s.job;
      const holder = job ? jobs.get(job) : undefined;
      return {
        id: s.id,
        n: s.n,
        kind: s.slotKind,
        job,
        runner: holder ? runnerOfSlot(body, s.id) : null,
      };
    });
    const runners: RunnerView[] = kids
      .filter((k): k is RunnerNode => k.kind === 'runner')
      .map((r) => ({
        id: r.id,
        name: r.name,
        state: live?.runners[r.id] ?? r.state,
        size: r.size,
        managed: r.managed,
        persistence: r.persistence,
        labels: r.labels,
      }));
    const lm = live?.machines[m.id];
    const load = lm ? lm.load : m.load;
    const state = lm ? lm.state : m.state;
    const view: MachineView = {
      id: m.id,
      name: m.name,
      system: m.parent ?? '',
      os: m.os,
      arch: m.arch,
      state,
      battery: lm ? lm.battery : m.battery,
      load,
      budget: m.loadBudget,
      overBudget: lm ? lm.overBudget : load !== null && load > m.loadBudget,
      poolSize: m.poolSize,
      slots,
      runners,
      tickets: [],
      used: slots.filter((s) => s.job).length,
    };
    machines.set(m.id, view);
    sysById.get(m.parent ?? '')?.machines.push(view);
  }

  // The queue, lanes, tickets, gates.
  const queue = [...jobs.values()]
    .filter((j) => j.state === 'queued')
    .sort((a, b) => a.order - b.order);
  const stopped: Record<GateId, string[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    7: [],
  };
  for (const j of queue) {
    if (j.gate) stopped[j.gate].push(j.id);
    if (j.machine && j.place) machines.get(j.machine)?.tickets.push(j.id);
  }
  for (const m of machines.values())
    m.tickets.sort((a, b) => (jobs.get(a)?.place ?? 0) - (jobs.get(b)?.place ?? 0));

  const laneKeys = [...new Set([...jobs.values()].map((j) => j.lane))].sort();
  const lanes: Lane[] = laneKeys.map((key) => {
    const names = key.split(' ');
    return {
      key,
      labels: names,
      loose: names.filter((l) => (labelByName.get(l)?.carriedBy ?? 1) === 0),
      jobs: queue.filter((j) => j.lane === key),
    };
  });
  return { systems, machines, jobs, queue, lanes, stopped, labels };
}

function runnerOfSlot(body: GraphBody, slot: string): string | null {
  for (const e of body.edges) if (e.kind === 'holds' && e.from === slot) return e.runner;
  return null;
}

/** The worst state of a group of machines: offline, then over budget, then not taking jobs, then the rest. */
export type Worst = 'offline' | 'over' | 'drained' | 'paused' | 'ok';
export function worstOf(machines: readonly MachineView[]): Worst {
  if (machines.some((m) => m.state === 'offline')) return 'offline';
  if (machines.some((m) => m.overBudget)) return 'over';
  if (machines.some((m) => m.state === 'drained')) return 'drained';
  if (machines.some((m) => m.state === 'paused')) return 'paused';
  return 'ok';
}

/** The block meter of a load against its budget mark: `████▏░░│░░`. Width in cells. */
export function meter(load: number | null, budget: number, width = 20): string {
  if (load === null) return '·'.repeat(width);
  const filled = Math.max(0, Math.min(width, Math.round((load / 100) * width)));
  const mark = Math.max(0, Math.min(width - 1, Math.round((budget / 100) * width)));
  let out = '';
  for (let i = 0; i < width; i += 1) {
    if (i === mark) out += '│';
    else out += i < filled ? '█' : '░';
  }
  return out;
}
