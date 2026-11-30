// Orbit model (c14): the geometry of the map and the plain facts every view shares. Pure, no words of its own.
// Placement is by identity and never by state (POOL-GRAPH rule 7): repositories have fixed sectors on the rim, systems
// fixed sectors inside, machines fixed places in their sector (one place is kept free for the next machine), a job a
// fixed lane under its repository. A gate is a ring; a job sits on the ring of the gate that stops it.
import { indexGraph } from '../../graph.ts';
import type { GraphIndex } from '../../graph.ts';
import type {
  GateId,
  GraphBody,
  GraphLive,
  GraphNode,
  JobNode,
  MachineNode,
  NodeOfKind,
  PoolGraph,
  RepositoryNode,
  RunnerNode,
  SlotNode,
  SystemNode,
} from '../../graphTypes.ts';

export const VIEW = { x: -80, y: 0, w: 1160, h: 1000 } as const;
/** The radar shows larger nodes and labels (LOOK78), so it needs room at the sides for the repository names. */
export const VIEW_ORBIT = { x: -130, y: 0, w: 1260, h: 1000 } as const;
export const CX = 500;
export const CY = 500;
export const GATE_R: Readonly<Record<GateId, number>> = {
  1: 402,
  2: 374,
  3: 346,
  4: 318,
  5: 290,
  6: 262,
  7: 234,
};
export const RIM_R = 446;
export const MACHINE_R = 166;
export const SLOT_R = 37;
export const PIP_R = 50;

export interface Pt {
  x: number;
  y: number;
}

/** Angle in degrees, 0 at the top, clockwise. */
export function polar(angle: number, r: number, c: Pt = { x: CX, y: CY }): Pt {
  const a = (angle * Math.PI) / 180;
  return { x: c.x + r * Math.sin(a), y: c.y - r * Math.cos(a) };
}

export interface RepoPlace {
  node: RepositoryNode;
  angle: number;
  at: Pt;
  jobs: readonly string[];
}
export interface SlotPlace {
  node: SlotNode;
  at: Pt;
  angle: number;
}
export interface RunnerPlace {
  node: RunnerNode;
  at: Pt;
}
export interface MachinePlace {
  node: MachineNode;
  angle: number;
  at: Pt;
  slots: readonly SlotPlace[];
  runners: readonly RunnerPlace[];
}
export interface SectorPlace {
  node: SystemNode;
  from: number;
  to: number;
  mid: number;
  machines: readonly string[];
  /** The place kept free for the next machine. */
  next: { angle: number; at: Pt };
}

export interface Layout {
  graph: GraphBody;
  idx: GraphIndex;
  repos: readonly RepoPlace[];
  sectors: readonly SectorPlace[];
  machines: ReadonlyMap<string, MachinePlace>;
  repoOf: ReadonlyMap<string, string>;
  lane: ReadonlyMap<string, number>;
  slotAt: ReadonlyMap<string, SlotPlace>;
  machineOfSlot: ReadonlyMap<string, string>;
}

const cache = new WeakMap<GraphBody, Layout>();

/** The fixed layout of a graph. Cached. */
export function layoutOf(graph: GraphBody): Layout {
  const hit = cache.get(graph);
  if (hit) return hit;
  const idx = indexGraph(graph);
  const of = <K extends GraphNode['kind']>(kind: K) =>
    graph.nodes.filter((n): n is NodeOfKind<K> => n.kind === kind);

  const repoOf = new Map<string, string>();
  for (const j of of('job')) {
    let cur: GraphNode | undefined = j;
    while (cur && cur.kind !== 'repository')
      cur = cur.parent ? idx.byId.get(cur.parent) : undefined;
    if (cur) repoOf.set(j.id, cur.id);
  }
  const repoNodes = of('repository').sort((a, b) => a.order - b.order);
  const lane = new Map<string, number>();
  const repos: RepoPlace[] = repoNodes.map((node, i) => {
    const jobs = of('job')
      .filter(
        (j) =>
          repoOf.get(j.id) === node.id && j.state !== 'done' && j.state !== 'running',
      )
      .map((j) => j.id);
    jobs.forEach((id, k) => lane.set(id, k));
    const angle = ((i + 0.5) * 360) / Math.max(1, repoNodes.length);
    return { node, angle, at: polar(angle, RIM_R), jobs };
  });

  const systems = of('system').sort((a, b) => a.order - b.order);
  const machinesOf = (s: SystemNode) =>
    of('machine')
      .filter((m) => m.parent === s.id)
      .sort((a, b) => a.order - b.order);
  const cap = systems.map((s) => machinesOf(s).length + 1);
  const total = cap.reduce((a, b) => a + b, 0) || 1;
  let start = 0;
  const machines = new Map<string, MachinePlace>();
  const slotAt = new Map<string, SlotPlace>();
  const machineOfSlot = new Map<string, string>();
  const sectors: SectorPlace[] = systems.map((node, si) => {
    const span = (360 * (cap[si] ?? 1)) / total;
    const ms = machinesOf(node);
    const spot = (i: number) => start + ((i + 0.5) / (cap[si] ?? 1)) * span;
    ms.forEach((m, i) => {
      const angle = spot(i);
      const at = polar(angle, MACHINE_R);
      const slotNodes = of('slot')
        .filter((s) => s.parent === m.id)
        .sort((a, b) => a.n - b.n);
      const slots = slotNodes.map((s, k) => {
        const a = (360 * k) / Math.max(1, slotNodes.length) + 180;
        const place = { node: s, angle: a, at: polar(a, SLOT_R, at) };
        slotAt.set(s.id, place);
        machineOfSlot.set(s.id, m.id);
        return place;
      });
      const runners = of('runner')
        .filter((r) => r.parent === m.id)
        .map((r) => {
          const sp = slots.find((s) => s.node.n === r.slot) ?? slots[0];
          return { node: r, at: polar(sp?.angle ?? 0, PIP_R, at) };
        });
      machines.set(m.id, { node: m, angle, at, slots, runners });
    });
    const out = {
      node,
      from: start,
      to: start + span,
      mid: start + span / 2,
      machines: ms.map((m) => m.id),
      next: { angle: spot(ms.length), at: polar(spot(ms.length), MACHINE_R) },
    };
    start += span;
    return out;
  });

  const layout: Layout = {
    graph,
    idx,
    repos,
    sectors,
    machines,
    repoOf,
    lane,
    slotAt,
    machineOfSlot,
  };
  cache.set(graph, layout);
  return layout;
}

/** The place of a waiting job: on the ring of its gate, in the lane of its repository. */
export function tokenAt(layout: Layout, job: string, gate: GateId): Pt | null {
  const rid = layout.repoOf.get(job);
  const repo = layout.repos.find((r) => r.node.id === rid);
  if (!repo) return null;
  const lanes = Math.max(1, repo.jobs.length);
  const k = layout.lane.get(job) ?? 0;
  const span = Math.min(360 / Math.max(1, layout.repos.length) - 6, 2 + lanes * 7.5);
  const angle = repo.angle - span / 2 + ((k + 0.5) / lanes) * span;
  return polar(angle, GATE_R[gate]);
}

export type Tone = 'ok' | 'warn' | 'problem' | 'info' | 'off';

export const GATE_GLYPH: Readonly<Record<GateId, string>> = {
  1: '⊘',
  2: '◇',
  3: '▤',
  4: '◆',
  5: '≡',
  6: '◷',
  7: '◔',
};

export const MACHINE_GLYPH = {
  online: '●',
  busy: '◐',
  drained: '◇',
  offline: '✕',
  paused: '‖',
} as const;
export const RUNNER_GLYPH = {
  idle: '○',
  busy: '●',
  starting: '◔',
  offline: '✕',
  failed: '!',
} as const;

export interface Facts {
  glyph: string;
  tone: Tone;
}

export function jobFacts(
  job: JobNode,
  live: GraphLive,
): Facts & { state: 'queued' | 'starting' | 'running' | 'done' | 'absent' } {
  const j = live.jobs[job.id];
  if (!j) return { glyph: '·', tone: 'off', state: 'absent' };
  if (j.state === 'running') return { glyph: '▶', tone: 'info', state: 'running' };
  if (j.state === 'starting') return { glyph: '◔', tone: 'info', state: 'starting' };
  if (j.state === 'done')
    return j.result === 'success'
      ? { glyph: '✓', tone: 'ok', state: 'done' }
      : { glyph: '✕', tone: 'problem', state: 'done' };
  if (j.state === 'queued' && j.gate)
    return {
      glyph: GATE_GLYPH[j.gate],
      tone: j.gate === 1 ? 'problem' : 'warn',
      state: 'queued',
    };
  return { glyph: '·', tone: 'off', state: 'absent' };
}

export function machineFacts(m: MachineNode, live: GraphLive): Facts {
  const l = live.machines[m.id];
  const state = l?.state ?? m.state;
  const tone: Tone = l?.overBudget
    ? 'problem'
    : state === 'offline'
      ? 'problem'
      : state === 'drained' || state === 'paused'
        ? 'warn'
        : state === 'busy'
          ? 'info'
          : 'ok';
  return { glyph: MACHINE_GLYPH[state], tone };
}

export function runnerFacts(r: RunnerNode, live: GraphLive): Facts {
  const s = live.runners[r.id] ?? r.state;
  return {
    glyph: RUNNER_GLYPH[s],
    tone:
      s === 'failed' || s === 'offline'
        ? 'problem'
        : s === 'busy' || s === 'starting'
          ? 'info'
          : 'ok',
  };
}

/** The pool graph as the one the live clock reads. */
export const isPool = (g: GraphBody | PoolGraph): g is PoolGraph => 'gates' in g;
