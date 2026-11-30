// Concept 13 Switchboard: the model the board, the tree and the table share. Pure functions over the pool graph;
// no words of its own (every word is read from `ui`).
import { indexGraph, initialLive } from '../../graph.ts';
import type { GraphIndex } from '../../graph.ts';
import type { Tone } from '../../data.ts';
import type {
  GateId,
  GraphBody,
  GraphLive,
  GraphNode,
  GraphResult,
  JobLive,
  JobNode,
  MachineNode,
  PoolGraph,
  RepositoryNode,
  LabelNode,
  RunnerNode,
  SlotNode,
} from '../../screens.ts';

/** What the board draws: a graph body, the live state over it, and whether it is the folded 120-machine pool. */
export interface View {
  body: GraphBody;
  live: GraphLive;
  idx: GraphIndex;
  big: boolean;
}

let bigView: View | null = null;

export function makeView(graph: PoolGraph, live: GraphLive): View {
  return { body: graph, live, idx: indexGraph(graph), big: false };
}

/** The folded pool: the state at time 0 of the 120-machine graph (it has no script). */
export function makeBigView(graph: PoolGraph): View {
  if (bigView) return bigView;
  const b = graph.big;
  const g: PoolGraph = {
    ...graph,
    nodes: b.nodes,
    edges: b.edges,
    stops: b.stops,
    events: [],
  };
  bigView = { body: b, live: initialLive(g), idx: indexGraph(b), big: true };
  return bigView;
}

// ---------------------------------------------------------------------------------------------- glyphs and tones

export const RESULT_GLYPH: Record<GraphResult, string> = {
  success: '✓',
  failure: '✕',
  cancelled: '○',
  timed_out: '◔',
  lost: '⊘',
};

export const TONE_GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

/** The glyph of a job: its state, or its result once it has finished. */
export function jobGlyph(j: JobLive): string {
  if (j.state === 'done') return j.result ? RESULT_GLYPH[j.result] : '✓';
  if (j.state === 'running') return '▶';
  if (j.state === 'starting') return '◔';
  if (j.state === 'queued') return j.gate !== null && j.gate <= 2 ? '⊘' : '◷';
  return '·';
}

export function jobTone(j: JobLive): Tone {
  if (j.state === 'done')
    return j.result === 'success' ? 'ok' : j.result === 'cancelled' ? 'off' : 'problem';
  if (j.state === 'running' || j.state === 'starting') return 'info';
  if (j.state === 'queued') return j.gate !== null && j.gate <= 2 ? 'problem' : 'warn';
  return 'off';
}

/** The word of a job state or result (from `ui.graph`). */
export function jobWord(
  j: JobLive,
  w: { jobState: Record<string, string>; result: Record<string, string> },
): string {
  return j.state === 'done' && j.result ? w.result[j.result]! : w.jobState[j.state]!;
}

export type MachineTone = 'ok' | 'warn' | 'problem';

/** The worst thing about a machine, as a tone: offline and over budget are a problem, not taking jobs is a warning. */
export function machineTone(m: { state: string; overBudget: boolean }): MachineTone {
  if (m.state === 'offline' || m.overBudget) return 'problem';
  if (m.state === 'drained' || m.state === 'paused') return 'warn';
  return 'ok';
}

export const MACHINE_GLYPH: Record<MachineTone, string> = {
  ok: '●',
  warn: '◷',
  problem: '✕',
};

// ---------------------------------------------------------------------------------------------- nodes

export const nodeOf = (v: View, id: string): GraphNode | undefined => v.idx.byId.get(id);

export function nodesOf<K extends GraphNode['kind']>(
  v: View,
  kind: K,
): Extract<GraphNode, { kind: K }>[] {
  return v.body.nodes.filter(
    (n): n is Extract<GraphNode, { kind: K }> => n.kind === kind,
  );
}

/** The jobs the board draws: waiting, starting or running now, and every job the script brings. Finished ones
 *  of the start stay out (a long list is a table). A job that finishes in the script keeps its place as a result. */
export function boardJobs(v: View): JobNode[] {
  const out: JobNode[] = [];
  for (const n of v.body.nodes)
    if (n.kind === 'job' && (n.scripted || (n.state !== 'done' && n.state !== 'absent')))
      out.push(n);
  return out;
}

/** The repository id of a job (job, run, workflow, repository). */
export function repoOfJob(v: View, jobId: string): string | null {
  let cur: GraphNode | undefined = v.idx.byId.get(jobId);
  while (cur && cur.kind !== 'repository')
    cur = cur.parent ? v.idx.byId.get(cur.parent) : undefined;
  return cur ? cur.id : null;
}

/** The workflow and run names of a job, for the line under it. */
export function runOfJob(v: View, jobId: string): { run: string; workflow: string } {
  const job = v.idx.byId.get(jobId);
  const run = job?.parent ? v.idx.byId.get(job.parent) : undefined;
  const wf = run?.parent ? v.idx.byId.get(run.parent) : undefined;
  return { run: run?.name ?? '', workflow: wf?.name ?? '' };
}

export const labelsOfJob = (v: View, jobId: string): LabelNode[] =>
  (v.idx.from.get(jobId) ?? [])
    .filter((e) => e.kind === 'wants')
    .map((e) => v.idx.byId.get(e.to))
    .filter((n): n is LabelNode => n?.kind === 'label');

/** The machines that carry a label (through their runners), in graph order, with how many runners. */
export function carriersOfLabel(
  v: View,
  labelId: string,
): { machine: MachineNode; runners: number }[] {
  const counts = new Map<string, number>();
  for (const e of v.idx.to.get(labelId) ?? []) {
    if (e.kind !== 'carries') continue;
    const r = v.idx.byId.get(e.from);
    if (r?.kind === 'runner' && r.parent)
      counts.set(r.parent, (counts.get(r.parent) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, runners]) => ({ machine: v.idx.byId.get(id) as MachineNode, runners }))
    .filter((x) => x.machine)
    .sort((a, b) => a.machine.order - b.machine.order);
}

export const runnersOf = (v: View, machineId: string): RunnerNode[] =>
  (v.idx.children.get(machineId) ?? []).filter(
    (n): n is RunnerNode => n.kind === 'runner',
  );

export const slotsOf = (v: View, machineId: string): SlotNode[] =>
  (v.idx.children.get(machineId) ?? []).filter((n): n is SlotNode => n.kind === 'slot');

/** The labels one machine carries (any of its runners), in label order. */
export function labelsOfMachine(v: View, machineId: string): LabelNode[] {
  const ids = new Set<string>();
  for (const r of runnersOf(v, machineId))
    for (const e of v.idx.from.get(r.id) ?? []) if (e.kind === 'carries') ids.add(e.to);
  return nodesOf(v, 'label').filter((l) => ids.has(l.id));
}

export const repoNodes = (v: View): RepositoryNode[] => nodesOf(v, 'repository');

// ---------------------------------------------------------------------------------------------- numbering

/** The job number (`4120`) for a lamp: the digits of the id. */
export const jobNo = (id: string): string => id.replace(/^\D+/, '');

/** The jobs stopped at a gate, in identity order. */
export function stoppedAt(live: GraphLive, gate: GateId): string[] {
  return [...live.stopped[gate]].sort();
}

/** Worst-first order of a machine's state, for folding. Higher is worse. */
export function severity(m: { state: string; overBudget: boolean }): number {
  if (m.state === 'offline') return 3;
  if (m.overBudget) return 3;
  if (m.state === 'drained' || m.state === 'paused') return 2;
  return 0;
}

/** Whole numbers only: a load needle position as a percent of the track. */
export const clampPct = (n: number | null): number =>
  n === null ? 0 : Math.max(0, Math.min(100, n));

// ---------------------------------------------------------------------------------------------- fold

export type FoldBy = 'system' | 'size' | 'repository';

export interface FoldGroup {
  id: string;
  name: string;
  machines: MachineNode[];
}

const SIZE_ORDER = ['small', 'medium', 'large', 'xl'] as const;

/** Group machines for the folded form. Order is by identity (system order, size class, repository order). */
export function foldGroups(v: View, by: FoldBy): FoldGroup[] {
  const machines = nodesOf(v, 'machine');
  const groups = new Map<string, FoldGroup>();
  const put = (id: string, name: string, m: MachineNode) => {
    const g = groups.get(id) ?? { id, name, machines: [] };
    g.machines.push(m);
    groups.set(id, g);
  };
  if (by === 'system') {
    for (const s of nodesOf(v, 'system'))
      groups.set(s.id, { id: s.id, name: s.name, machines: [] });
    for (const m of machines)
      put(
        m.parent ?? m.os,
        m.parent ? (v.idx.byId.get(m.parent)?.name ?? m.os) : m.os,
        m,
      );
  } else if (by === 'size') {
    for (const s of SIZE_ORDER) groups.set(s, { id: s, name: s, machines: [] });
    for (const m of machines) {
      const sizes = runnersOf(v, m.id).map((r) => r.size);
      const top =
        [...SIZE_ORDER].reverse().find((s) => sizes.includes(s)) ?? SIZE_ORDER[0];
      put(top, top, m);
    }
  } else {
    const repos = repoNodes(v);
    for (const r of repos) groups.set(r.id, { id: r.id, name: r.name, machines: [] });
    for (const m of machines) {
      const counts = new Map<string, number>();
      for (const s of slotsOf(v, m.id)) {
        const job = v.live.slots[s.id];
        const repo = job ? repoOfJob(v, job) : null;
        if (repo) counts.set(repo, (counts.get(repo) ?? 0) + 1);
      }
      for (const t of v.live.tickets)
        if (t.to === m.id) {
          const repo = repoOfJob(v, t.from);
          if (repo) counts.set(repo, (counts.get(repo) ?? 0) + 1);
        }
      const top = [...counts.entries()].sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      )[0];
      const rid = top ? top[0] : (repos[0]?.id ?? '');
      put(rid, v.idx.byId.get(rid)?.name ?? rid, m);
    }
  }
  return [...groups.values()].filter((g) => g.machines.length > 0);
}

/** The worst state among machines: its tone, and the machines that carry it. */
export function worstOf(v: View, ms: readonly MachineNode[]) {
  let top = 0;
  let over = 0;
  let down = 0;
  let notTaking = 0;
  for (const m of ms) {
    const l = v.live.machines[m.id];
    if (!l) continue;
    const s = severity(l);
    top = Math.max(top, s);
    if (l.state === 'offline') down += 1;
    else if (l.overBudget) over += 1;
    else if (l.state === 'drained' || l.state === 'paused') notTaking += 1;
  }
  const tone: MachineTone = top >= 3 ? 'problem' : top === 2 ? 'warn' : 'ok';
  return { tone, over, down, notTaking };
}

/** Jobs and tickets that belong to a set of machines. */
export function loadOf(v: View, ms: readonly MachineNode[]) {
  let slots = 0;
  let used = 0;
  let tickets = 0;
  for (const m of ms) {
    const l = v.live.machines[m.id];
    slots += m.slots;
    used += l?.slotsUsed ?? 0;
    tickets += l?.tickets ?? 0;
  }
  return { slots, used, tickets };
}

const GATE_KEYS = [
  'labels',
  'machine',
  'room',
  'reservation',
  'queue_order',
  'slot',
  'runner',
] as const;

/** The key of a gate by its number (the order is fixed). */
export const gateKey = (id: GateId): (typeof GATE_KEYS)[number] => GATE_KEYS[id - 1]!;
