// Concept 11 Tree: the rows of the two outlines (work on the left, pool on the right) and the wires between them.
// Pure functions over the shared graph (graph.ts). Rows are of one fixed height, so a wire is plain geometry: a row
// index on each side. A node never changes its place when an event arrives (order is by identity).
import { indexGraph } from '../../graph.ts';
import type {
  GateId,
  GraphBody,
  GraphLive,
  GraphNode,
  GraphNodeKind,
  GraphReason,
  JobNode,
  MachineNode,
  PoolGraph,
  RunnerNode,
  SlotNode,
} from '../../screens.ts';

export type Side = 'work' | 'pool';

export type Scope =
  { kind: 'all' } | { kind: 'machine'; id: string } | { kind: 'work' } | { kind: 'pool' };

export interface Row {
  /** Unique in the page. */
  key: string;
  /** The graph node id, or `finished:<repo>` for the counted row of finished jobs. */
  id: string;
  side: Side;
  kind: GraphNodeKind | 'finished';
  /** 1-based, as aria-level. */
  depth: number;
  /** null: a leaf. */
  open: boolean | null;
  parent: string | null;
  /** The box-drawing guide in front of the row: `│  ├─ `. */
  guide: string;
  count?: number;
}

export interface JobMeta {
  job: JobNode;
  repo: string;
  workflow: string;
  runId: number;
  attempt: number;
  sort: [number, number, number];
}

export interface Meta {
  jobs: ReadonlyMap<string, JobMeta>;
  byRepo: ReadonlyMap<string, readonly JobMeta[]>;
  finished: ReadonlyMap<string, number>;
  /** Machines a job ever touches (ticket, slot, or a live event). */
  machinesOf: ReadonlyMap<string, ReadonlySet<string>>;
  loose: ReadonlySet<string>;
}

const metaCache = new WeakMap<GraphBody, Meta>();

export function metaOf(graph: PoolGraph): Meta {
  const hit = metaCache.get(graph);
  if (hit) return hit;
  const idx = indexGraph(graph);
  const jobs = new Map<string, JobMeta>();
  const byRepo = new Map<string, JobMeta[]>();
  const finished = new Map<string, number>();
  for (const n of graph.nodes) {
    if (n.kind !== 'job') continue;
    const run = idx.byId.get(n.parent ?? '');
    const wf = run ? idx.byId.get(run.parent ?? '') : undefined;
    const repo = wf ? idx.byId.get(wf.parent ?? '') : undefined;
    if (!run || run.kind !== 'run' || !wf || !repo) continue;
    const m: JobMeta = {
      job: n,
      repo: repo.id,
      workflow: wf.name,
      runId: run.runId,
      attempt: run.attempt,
      sort: [wf.order, run.order, n.order],
    };
    jobs.set(n.id, m);
    if (n.state === 'done' && !n.scripted) {
      finished.set(repo.id, (finished.get(repo.id) ?? 0) + 1);
    } else byRepo.set(repo.id, [...(byRepo.get(repo.id) ?? []), m]);
  }
  for (const list of byRepo.values())
    list.sort(
      (a, b) =>
        a.sort[0] - b.sort[0] ||
        a.sort[1] - b.sort[1] ||
        a.sort[2] - b.sort[2] ||
        a.job.id.localeCompare(b.job.id),
    );
  const machinesOf = new Map<string, Set<string>>();
  const add = (job: string, machine: string | null) => {
    if (!machine) return;
    const s = machinesOf.get(job) ?? new Set<string>();
    s.add(machine);
    machinesOf.set(job, s);
  };
  for (const e of graph.edges) {
    if (e.kind === 'ticket') add(e.from, e.to);
    if (e.kind === 'holds') add(e.to, e.from.replace(/-s\d+$/, ''));
  }
  for (const ev of graph.events)
    if (ev.kind === 'queued' || ev.kind === 'waiting' || ev.kind === 'started')
      add(ev.job, ev.machine);
  const loose = new Set(
    graph.nodes.filter((n) => n.kind === 'label' && n.carriedBy === 0).map((n) => n.name),
  );
  const meta = { jobs, byRepo, finished, machinesOf, loose };
  metaCache.set(graph, meta);
  return meta;
}

/** Open or closed by default. A closed branch the owner opens stays in `fold`. */
export function isOpen(
  node: { id: string; kind: string },
  fold: Record<string, boolean>,
  g: PoolGraph,
): boolean {
  const set = fold[node.id];
  if (set !== undefined) return set;
  if (node.kind === 'machine') {
    const n = g.nodes.find((x) => x.id === node.id);
    return !(n?.kind === 'machine' && n.state === 'offline');
  }
  return true;
}

function guides(rows: Row[]): Row[] {
  // last[d]: the row at depth d is the last child of its parent.
  const lastAt: boolean[] = [];
  const isLast = rows.map((r, i) => {
    for (let j = i + 1; j < rows.length; j += 1) {
      const d = rows[j]!.depth;
      if (d === r.depth) return false;
      if (d < r.depth) return true;
    }
    return true;
  });
  return rows.map((r, i) => {
    lastAt[r.depth] = isLast[i]!;
    let g = '';
    for (let d = 2; d < r.depth; d += 1) g += lastAt[d] ? '   ' : '│  ';
    if (r.depth >= 2) g += isLast[i] ? '└─ ' : '├─ ';
    return { ...r, guide: g };
  });
}

export function workRows(
  graph: PoolGraph,
  fold: Record<string, boolean>,
  scope: Scope,
): Row[] {
  const meta = metaOf(graph);
  const rows: Row[] = [];
  for (const repo of graph.nodes
    .filter((n) => n.kind === 'repository')
    .sort((a, b) => a.order - b.order)) {
    let jobs = meta.byRepo.get(repo.id) ?? [];
    if (scope.kind === 'machine')
      jobs = jobs.filter((j) => meta.machinesOf.get(j.job.id)?.has(scope.id));
    const fin = scope.kind === 'machine' ? 0 : (meta.finished.get(repo.id) ?? 0);
    if (scope.kind === 'machine' && jobs.length === 0) continue;
    const open = isOpen(repo, fold, graph);
    rows.push({
      key: `work:${repo.id}`,
      id: repo.id,
      side: 'work',
      kind: 'repository',
      depth: 1,
      open: jobs.length + fin > 0 ? open : null,
      parent: null,
      guide: '',
      count: jobs.length + fin,
    });
    if (!open) continue;
    for (const j of jobs)
      rows.push({
        key: `work:${j.job.id}`,
        id: j.job.id,
        side: 'work',
        kind: 'job',
        depth: 2,
        open: null,
        parent: `work:${repo.id}`,
        guide: '',
      });
    if (fin > 0)
      rows.push({
        key: `work:finished:${repo.id}`,
        id: `finished:${repo.id}`,
        side: 'work',
        kind: 'finished',
        depth: 2,
        open: null,
        parent: `work:${repo.id}`,
        guide: '',
        count: fin,
      });
  }
  return guides(rows);
}

export function slotsOf(graph: PoolGraph, machine: string): SlotNode[] {
  const idx = indexGraph(graph);
  return (idx.children.get(machine) ?? []).filter(
    (n): n is SlotNode => n.kind === 'slot',
  );
}

export function runnerOf(graph: PoolGraph, slot: SlotNode): RunnerNode | undefined {
  const idx = indexGraph(graph);
  return (idx.children.get(slot.parent ?? '') ?? []).find(
    (n): n is RunnerNode => n.kind === 'runner' && n.slot === slot.n,
  );
}

export function poolRows(
  graph: PoolGraph,
  fold: Record<string, boolean>,
  scope: Scope,
): Row[] {
  const idx = indexGraph(graph);
  const rows: Row[] = [];
  const pushMachine = (m: MachineNode, depth: number, parent: string | null) => {
    const slots = slotsOf(graph, m.id);
    const open = isOpen(m, fold, graph);
    rows.push({
      key: `pool:${m.id}`,
      id: m.id,
      side: 'pool',
      kind: 'machine',
      depth,
      open: slots.length > 0 ? open : null,
      parent,
      guide: '',
      count: slots.length,
    });
    if (!open) return;
    for (const s of slots)
      rows.push({
        key: `pool:${s.id}`,
        id: s.id,
        side: 'pool',
        kind: 'slot',
        depth: depth + 1,
        open: null,
        parent: `pool:${m.id}`,
        guide: '',
      });
  };
  if (scope.kind === 'machine') {
    const m = idx.byId.get(scope.id);
    if (m?.kind === 'machine') pushMachine(m, 1, null);
    return guides(rows);
  }
  const pool = graph.nodes.find((n) => n.kind === 'pool');
  if (!pool) return rows;
  rows.push({
    key: `pool:${pool.id}`,
    id: pool.id,
    side: 'pool',
    kind: 'pool',
    depth: 1,
    open: true,
    parent: null,
    guide: '',
  });
  for (const sys of idx.children.get(pool.id) ?? []) {
    if (sys.kind !== 'system') continue;
    const open = isOpen(sys, fold, graph);
    const machines = (idx.children.get(sys.id) ?? []).filter(
      (n): n is MachineNode => n.kind === 'machine',
    );
    rows.push({
      key: `pool:${sys.id}`,
      id: sys.id,
      side: 'pool',
      kind: 'system',
      depth: 2,
      open: machines.length > 0 ? open : null,
      parent: `pool:${pool.id}`,
      guide: '',
      count: machines.length,
    });
    if (open) for (const m of machines) pushMachine(m, 3, `pool:${sys.id}`);
  }
  return guides(rows);
}

// ------------------------------------------------------------------------------------------ wires

export interface Wire {
  id: string;
  kind: 'run' | 'wait' | 'stop';
  /** Row index on the work side. */
  from: number;
  /** Row index on the pool side; null: the wire ends in the air. */
  to: number | null;
  /** Destination key, for the shared lane. */
  dest: string;
  gate: GateId | null;
  reason: GraphReason | null;
  jobs: readonly string[];
  repo: string;
  machine: string | null;
  slot: string | null;
  /** The labels no runner carries, for a stop. */
  loose: readonly string[];
  place: number | null;
  /** The wire stands for a folded branch: one counted wire. */
  bundle: boolean;
}

export function buildWires(
  graph: PoolGraph,
  live: GraphLive,
  work: readonly Row[],
  pool: readonly Row[],
): Wire[] {
  const meta = metaOf(graph);
  const idx = indexGraph(graph);
  const poolAt = new Map(pool.map((r, i) => [r.id, i] as const));
  const workAt = new Map(work.map((r, i) => [r.id, i] as const));
  /** The nearest row of the pool side that shows this node or one of its ancestors. */
  const target = (id: string | null): { row: number; id: string } | null => {
    let cur: string | null | undefined = id;
    while (cur) {
      const at = poolAt.get(cur);
      if (at !== undefined) return { row: at, id: cur };
      cur = idx.byId.get(cur)?.parent;
    }
    return null;
  };
  const wires: Wire[] = [];
  const bundles = new Map<string, Wire>();
  for (const repoMeta of meta.byRepo) {
    const [repoId, list] = repoMeta;
    const repoRow = workAt.get(repoId);
    if (repoRow === undefined) continue;
    for (const jm of list) {
      const j = live.jobs[jm.job.id];
      if (!j || (j.state !== 'queued' && j.state !== 'starting' && j.state !== 'running'))
        continue;
      const own = workAt.get(jm.job.id);
      const from = own ?? repoRow;
      const bundle = own === undefined;
      let kind: Wire['kind'];
      let dest: { row: number; id: string } | null;
      let slot: string | null = null;
      if (j.state === 'queued') {
        kind = j.machine ? 'wait' : 'stop';
        dest = j.machine ? target(j.machine) : null;
        if (j.machine && !dest) continue;
      } else {
        kind = 'run';
        slot = j.slot;
        dest = target(j.slot ?? j.machine);
        if (!dest) continue;
      }
      const loose = jm.job.labels.filter((l) => meta.loose.has(l));
      const key = bundle
        ? `${repoId}|${kind}|${dest?.id ?? 'air'}|${j.reason ?? ''}`
        : jm.job.id;
      const prior = bundles.get(key);
      if (bundle && prior) {
        (prior.jobs as string[]).push(jm.job.id);
        continue;
      }
      const w: Wire = {
        id: `wire:${key}`,
        kind,
        from,
        to: dest ? dest.row : null,
        dest: dest ? dest.id : `air:${key}`,
        gate: j.gate,
        reason: j.reason,
        jobs: [jm.job.id],
        repo: repoId,
        machine: j.machine,
        slot,
        loose,
        place: j.place,
        bundle,
      };
      wires.push(w);
      if (bundle) bundles.set(key, w);
    }
  }
  return wires;
}

/** Does the selected node lie on this wire's path? */
export function onPath(w: Wire, sel: string | null): boolean {
  if (!sel) return false;
  return (
    w.jobs.includes(sel) ||
    w.repo === sel ||
    w.machine === sel ||
    w.slot === sel ||
    w.dest === sel ||
    w.loose.includes(sel)
  );
}

// ------------------------------------------------------------------------------------------ small helpers

export function nodeOf(graph: PoolGraph, id: string): GraphNode | undefined {
  return indexGraph(graph).byId.get(id);
}

/** The load as a block meter of `cells` cells with the budget mark. */
export function meter(
  load: number | null,
  budget: number,
  cells = 12,
): { bar: string; mark: number } {
  const full = load === null ? 0 : Math.min(cells, Math.round((load / 100) * cells));
  const mark = Math.min(cells - 1, Math.max(0, Math.round((budget / 100) * cells) - 1));
  let bar = '';
  for (let i = 0; i < cells; i += 1) bar += i < full ? '█' : '░';
  return { bar, mark };
}

export type Worst = 'offline' | 'over' | 'drained' | 'busy' | 'online';
const RANK: Record<Worst, number> = {
  offline: 4,
  over: 3,
  drained: 2,
  busy: 1,
  online: 0,
};
export const worstOf = (a: Worst, b: Worst): Worst => (RANK[a] >= RANK[b] ? a : b);
export function machineWorst(m: MachineNode): Worst {
  if (m.state === 'offline') return 'offline';
  if (m.load !== null && m.load > m.loadBudget) return 'over';
  if (m.state === 'drained' || m.state === 'paused') return 'drained';
  return m.state === 'busy' ? 'busy' : 'online';
}
