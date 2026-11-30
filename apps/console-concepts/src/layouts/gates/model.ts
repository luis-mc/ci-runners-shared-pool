// Gate Board model: pure helpers over the pool graph. No words of its own: glyphs and numbers only.
import { indexGraph, nodesOf } from '../../graph.ts';
import type {
  GateId,
  GateInfo,
  GraphBody,
  GraphLive,
  GraphNode,
  GraphReason,
  JobNode,
  LabelNode,
  MachineNode,
  PoolGraph,
  RepositoryNode,
  RunnerNode,
  SlotNode,
  SystemNode,
} from '../../screens.ts';

/** What a node of the board is, for selection, keys and the pane. */
export type Pick =
  | { kind: 'job' | 'machine' | 'repository' | 'slot' | 'label' | 'system'; id: string }
  | { kind: 'gate'; id: string };

export const gateKey = (g: GateId) => `gate-${g}`;

/** Glyph of a wait reason (a word always goes with it). */
export function reasonGlyph(r: GraphReason | null): string {
  if (r === null) return '▶';
  if (r === 'no_runner_with_labels') return '⊘';
  if (r === 'reserved') return '◆';
  if (r === 'starting') return '◔';
  if (r === 'repository_parallel_limit') return '▤';
  return '◷';
}

export const MACHINE_GLYPH = {
  online: '✓',
  busy: '▶',
  drained: '◷',
  offline: '✕',
  paused: '◷',
} as const;

export const RESULT_GLYPH = {
  success: '✓',
  failure: '✕',
  cancelled: '○',
  timed_out: '◔',
  lost: '✕',
} as const;

export const RUNNER_GLYPH = {
  idle: '○',
  busy: '▶',
  starting: '◔',
  offline: '✕',
  failed: '✕',
} as const;

/** Block meter: `█` filled, `░` empty, `▏`-like budget mark drawn by CSS. */
export function blocks(percent: number, cells = 10): string {
  const n = Math.max(0, Math.min(cells, Math.round((percent / 100) * cells)));
  return '█'.repeat(n) + '░'.repeat(cells - n);
}

export interface Shape {
  body: GraphBody;
  /** Repository, system, machine and so on by id. */
  byId: ReadonlyMap<string, GraphNode>;
  repos: readonly RepositoryNode[];
  systems: readonly SystemNode[];
  machines: readonly MachineNode[];
  labels: readonly LabelNode[];
  jobs: readonly JobNode[];
  slotsOf: (machine: string) => readonly SlotNode[];
  runnersOf: (machine: string) => readonly RunnerNode[];
  /** The repository of a job: job, run, workflow, repository. */
  repoOf: (job: string) => RepositoryNode | null;
  /** Machine and system words for the big, folded form. */
  runId: (job: string) => number | null;
}

const shapes = new WeakMap<GraphBody, Shape>();

export function shapeOf(body: GraphBody): Shape {
  const hit = shapes.get(body);
  if (hit) return hit;
  const idx = indexGraph(body);
  const slots = new Map<string, SlotNode[]>();
  const runners = new Map<string, RunnerNode[]>();
  for (const n of body.nodes) {
    if (n.kind === 'slot' && n.parent)
      slots.set(n.parent, [...(slots.get(n.parent) ?? []), n]);
    if (n.kind === 'runner' && n.parent)
      runners.set(n.parent, [...(runners.get(n.parent) ?? []), n]);
  }
  const repoCache = new Map<string, RepositoryNode | null>();
  const repoOf = (job: string): RepositoryNode | null => {
    if (repoCache.has(job)) return repoCache.get(job) ?? null;
    let cur: GraphNode | undefined = idx.byId.get(job);
    let guard = 0;
    while (cur && cur.kind !== 'repository' && guard++ < 6)
      cur = cur.parent ? idx.byId.get(cur.parent) : undefined;
    const r = cur && cur.kind === 'repository' ? cur : null;
    repoCache.set(job, r);
    return r;
  };
  const shape: Shape = {
    body,
    byId: idx.byId,
    repos: nodesOf(body, 'repository'),
    systems: nodesOf(body, 'system'),
    machines: nodesOf(body, 'machine'),
    labels: nodesOf(body, 'label'),
    jobs: nodesOf(body, 'job'),
    slotsOf: (m) => slots.get(m) ?? [],
    runnersOf: (m) => runners.get(m) ?? [],
    repoOf,
    runId: (job) => {
      let cur = idx.byId.get(job);
      while (cur && cur.kind !== 'run')
        cur = cur.parent ? idx.byId.get(cur.parent) : undefined;
      return cur && cur.kind === 'run' ? cur.runId : null;
    },
  };
  shapes.set(body, shape);
  return shape;
}

export interface GateGroup {
  key: string;
  reason: GraphReason | null;
  label: LabelNode | null;
  jobs: readonly string[];
}

export interface GateColumn {
  gate: GateInfo;
  groups: readonly GateGroup[];
  count: number;
}

/** The jobs stopped at each gate of the live graph, grouped by reason (gate 1: by the label nobody carries). */
export function gateColumns(
  graph: PoolGraph,
  shape: Shape,
  live: GraphLive,
): GateColumn[] {
  const labelByName = new Map(shape.labels.map((l) => [l.name, l]));
  return graph.gates.order.map((gate) => {
    const ids: string[] = [...(live.stopped[gate.id] ?? [])];
    if (gate.id === 7)
      for (const [id, j] of Object.entries(live.jobs))
        if (j.state === 'starting' && !ids.includes(id)) ids.push(id);
    const groups = new Map<string, GateGroup>();
    for (const id of ids) {
      const j = live.jobs[id]!;
      const node = shape.byId.get(id) as JobNode | undefined;
      let label: LabelNode | null = null;
      if (gate.id === 1 && node) {
        for (const name of node.labels) {
          const l = labelByName.get(name);
          if (l && l.carriedBy === 0) label = l;
        }
      }
      const reason = j.reason ?? (j.state === 'starting' ? 'starting' : null);
      const key = label ? `label:${label.id}` : `reason:${reason ?? 'none'}`;
      const g = groups.get(key) ?? { key, reason, label, jobs: [] };
      groups.set(key, { ...g, jobs: [...g.jobs, id] });
    }
    return { gate, groups: [...groups.values()], count: ids.length };
  });
}

/** The ids lit when a node is picked: its path from the repository through the gate to the machine and slot. */
export function pathOf(
  pick: Pick | null,
  shape: Shape,
  live: GraphLive,
): ReadonlySet<string> {
  const out = new Set<string>();
  if (!pick) return out;
  const addJob = (id: string) => {
    const j = live.jobs[id];
    if (!j) return;
    out.add(id);
    const repo = shape.repoOf(id);
    if (repo) out.add(repo.id);
    if (j.gate) out.add(gateKey(j.gate));
    else if (j.state === 'starting') out.add(gateKey(7));
    if (j.machine) out.add(j.machine);
    if (j.slot) out.add(j.slot);
    const n = shape.byId.get(id) as JobNode | undefined;
    if (n)
      for (const name of n.labels) {
        const l = shape.labels.find((x) => x.name === name);
        if (l && l.carriedBy === 0) out.add(l.id);
      }
  };
  if (pick.kind === 'job') addJob(pick.id);
  else if (pick.kind === 'repository') {
    out.add(pick.id);
    for (const j of shape.jobs)
      if (
        live.jobs[j.id] &&
        shape.repoOf(j.id)?.id === pick.id &&
        live.jobs[j.id]!.state !== 'done'
      )
        addJob(j.id);
  } else if (pick.kind === 'machine') {
    out.add(pick.id);
    for (const [id, j] of Object.entries(live.jobs))
      if (j.machine === pick.id && j.state !== 'done') addJob(id);
  } else if (pick.kind === 'slot') {
    out.add(pick.id);
    const job = live.slots[pick.id];
    if (job) addJob(job);
  } else if (pick.kind === 'gate') {
    out.add(pick.id);
    const g = Number(pick.id.replace('gate-', '')) as GateId;
    for (const id of live.stopped[g] ?? []) addJob(id);
  } else if (pick.kind === 'label') {
    out.add(pick.id);
    const l = shape.byId.get(pick.id);
    for (const [id] of Object.entries(live.jobs)) {
      const n = shape.byId.get(id) as JobNode | undefined;
      if (n && l && n.labels.includes(l.name) && live.jobs[id]!.state !== 'done')
        addJob(id);
    }
  } else out.add(pick.id);
  return out;
}

/** The path as ordered pairs of ids to connect with a wire, for the pick. */
export function wiresOf(
  pick: Pick | null,
  shape: Shape,
  live: GraphLive,
): readonly (readonly [string, string])[] {
  if (!pick) return [];
  const jobs: string[] = [];
  if (pick.kind === 'job') jobs.push(pick.id);
  else if (pick.kind === 'slot') {
    const j = live.slots[pick.id];
    if (j) jobs.push(j);
  } else if (pick.kind === 'repository')
    for (const j of shape.jobs)
      if (
        live.jobs[j.id]?.state !== 'done' &&
        live.jobs[j.id]?.state !== 'absent' &&
        shape.repoOf(j.id)?.id === pick.id
      )
        jobs.push(j.id);
  const pairs: [string, string][] = [];
  for (const id of jobs.slice(0, 12)) {
    const j = live.jobs[id];
    if (!j) continue;
    const repo = shape.repoOf(id);
    if (j.state === 'running' && j.slot) {
      if (repo) pairs.push([repo.id, j.slot]);
      continue;
    }
    if (repo) pairs.push([repo.id, id]);
    if (j.machine) pairs.push([id, j.machine]);
    else {
      const n = shape.byId.get(id) as JobNode | undefined;
      const loose = n?.labels
        .map((name) => shape.labels.find((x) => x.name === name))
        .find((l) => l && l.carriedBy === 0);
      if (loose) pairs.push([id, `air:${id}`]);
    }
    if (j.state === 'starting' && j.slot) pairs.push([id, j.slot]);
  }
  return pairs;
}

export interface Counts {
  waiting: number;
  running: number;
  needsYou: number;
}

export function repoCounts(shape: Shape, live: GraphLive): Map<string, Counts> {
  const m = new Map<string, Counts>();
  for (const r of shape.repos) m.set(r.id, { waiting: 0, running: 0, needsYou: 0 });
  for (const [id, j] of Object.entries(live.jobs)) {
    const r = shape.repoOf(id);
    const c = r ? m.get(r.id) : undefined;
    if (!c) continue;
    if (j.state === 'queued') {
      c.waiting += 1;
      if (j.gate === 1 || j.gate === 2) c.needsYou += 1;
    } else if (j.state === 'running' || j.state === 'starting') c.running += 1;
  }
  return m;
}

/** Find a node by a typed command: `machine build-linux-02`, `repo octo/app`, `label pool-infra`, or a bare name. */
export function findNode(
  shape: Shape,
  text: string,
  kinds: Record<string, string>,
): Pick | null {
  const q = text.trim().toLowerCase();
  if (!q) return null;
  const kindWord = Object.entries(kinds).find(([, w]) =>
    q.startsWith(`${w.toLowerCase()} `),
  );
  const alias: Record<string, string> = { repo: 'repository' };
  const first = q.split(/\s+/)[0] ?? '';
  const kind =
    kindWord?.[0] ?? alias[first] ?? (Object.keys(kinds).includes(first) ? first : null);
  const rest = kind ? q.slice(q.indexOf(' ') + 1).trim() : q;
  const hit = shape.body.nodes.find((n) => {
    if (kind && n.kind !== kind) return false;
    if (!['job', 'machine', 'repository', 'label', 'system', 'slot'].includes(n.kind))
      return false;
    return n.name.toLowerCase() === rest || n.id.toLowerCase() === rest;
  });
  const near =
    hit ??
    shape.body.nodes.find(
      (n) =>
        (!kind || n.kind === kind) &&
        ['job', 'machine', 'repository', 'label', 'system'].includes(n.kind) &&
        n.name.toLowerCase().includes(rest),
    );
  if (!near) return null;
  return { kind: near.kind as Exclude<Pick['kind'], 'gate'>, id: near.id };
}
