// Builds a graph body (nodes, edges, stops) from a plain source. Used twice: for the demo pool, from the same
// arrays the screens use (data.ts), and for the 120-machine pool of the folded form. No words live here: every
// name comes in through the source. Pure and deterministic.
import type { OsKind, Priority, RunnerBackend } from './data.ts';
import type {
  GateId,
  GateStop,
  GraphBody,
  GraphEdge,
  GraphJobState,
  GraphMachineState,
  GraphNode,
  GraphReason,
  GraphResult,
  RunnerIsolation,
  RunnerSize,
  RunnerState,
} from './graphTypes.ts';

export interface SrcMachine {
  id: string;
  name: string;
  os: OsKind;
  arch: string;
  state: GraphMachineState;
  battery: boolean;
  load: number | null;
  loadBudget: number;
  poolSize: { cpus: number; memoryGib: number } | null;
  slots: number;
  backend: RunnerBackend;
}
export interface SrcRunner {
  id: string;
  name: string;
  machineId: string;
  labels: readonly string[];
  persistence: 'persistent' | 'ephemeral';
  backend: RunnerBackend;
  size: RunnerSize | null;
  state: RunnerState;
  slot: number;
}
export interface SrcRepo {
  id: string;
  name: string;
  poolOn: boolean;
  leftInstallation: boolean;
  priority: Priority;
  parallelLimit: number | null;
}
export interface SrcJob {
  id: string;
  name: string;
  repoId: string;
  workflow: string;
  runId: number;
  labels: readonly string[];
  branch: string;
  state: GraphJobState;
  result: GraphResult | null;
  reason: GraphReason | null;
  /** The machine of its ticket (queued) or of its slot (starting, running). */
  machineId: string | null;
  /** The slot number on that machine, for a job that holds one. */
  slot: number | null;
  /** Queue order, lower first. */
  order: number;
  scripted: boolean;
  needs: readonly string[];
}
export interface GraphSource {
  pool: { name: string; label: string };
  systemName: (os: OsKind, arch: string) => string;
  /** The gate of each reason. */
  reasonGate: Record<GraphReason, GateId>;
  machines: readonly SrcMachine[];
  runners: readonly SrcRunner[];
  repos: readonly SrcRepo[];
  jobs: readonly SrcJob[];
}

export const slotId = (machineId: string, n: number) => `${machineId}-s${n}`;
export const labelId = (label: string) => `label-${label}`;
export const systemId = (os: OsKind, arch: string) => `sys-${os}-${arch}`;
const slug = (s: string) => s.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase();
export const workflowId = (repoId: string, workflow: string) =>
  `wf-${repoId}-${slug(workflow)}`;
export const runId = (n: number) => `run-${n}`;

const ISOLATION: Record<RunnerBackend, RunnerIsolation> = {
  docker: 'container',
  vm: 'vm',
  native: 'persistent',
};

const targetOf = (labels: readonly string[]): OsKind | null =>
  (['linux', 'windows', 'macos'] as const).find((o) => labels.includes(o)) ?? null;

export function buildBody(src: GraphSource): GraphBody {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const contains = (from: string, to: string) =>
    edges.push({ kind: 'contains', id: `contains:${from}>${to}`, from, to });

  // ---- supply tree
  nodes.push({
    kind: 'pool',
    id: 'pool',
    name: src.pool.name,
    parent: null,
    order: 0,
    label: src.pool.label,
  });
  const systems = new Map<string, { os: OsKind; arch: string }>();
  for (const m of src.machines)
    if (!systems.has(systemId(m.os, m.arch))) systems.set(systemId(m.os, m.arch), m);
  [...systems].forEach(([id, s], i) => {
    nodes.push({
      kind: 'system',
      id,
      name: src.systemName(s.os, s.arch),
      parent: 'pool',
      order: i,
      os: s.os,
      arch: s.arch,
    });
    contains('pool', id);
  });
  const byMachine = new Map<string, number>();
  for (const m of src.machines) {
    const sid = systemId(m.os, m.arch);
    const order = byMachine.get(sid) ?? 0;
    byMachine.set(sid, order + 1);
    nodes.push({
      kind: 'machine',
      id: m.id,
      name: m.name,
      parent: sid,
      order,
      os: m.os,
      arch: m.arch,
      state: m.state,
      battery: m.battery,
      load: m.load,
      loadBudget: m.loadBudget,
      poolSize: m.poolSize,
      slots: m.slots,
    });
    contains(sid, m.id);
    const bid = `${m.id}-${m.backend}`;
    nodes.push({
      kind: 'backend',
      id: bid,
      name: m.backend,
      parent: m.id,
      order: 0,
      backend: m.backend,
      present: true,
      usable: m.state !== 'offline',
      allowed: true,
    });
    contains(m.id, bid);
    const mine = src.runners.filter((r) => r.machineId === m.id);
    mine.forEach((r, i) => {
      nodes.push({
        kind: 'runner',
        id: r.id,
        name: r.name,
        parent: m.id,
        order: 1 + i,
        persistence: r.persistence,
        backend: r.backend,
        isolation: ISOLATION[r.backend],
        size: r.size,
        state: r.state,
        managed: true,
        labels: r.labels,
        slot: r.slot,
      });
      contains(m.id, r.id);
    });
    for (let n = 1; n <= m.slots; n += 1) {
      const holder = src.jobs.find(
        (j) =>
          (j.state === 'starting' || j.state === 'running') &&
          j.machineId === m.id &&
          j.slot === n,
      );
      nodes.push({
        kind: 'slot',
        id: slotId(m.id, n),
        name: String(n),
        parent: m.id,
        order: 1 + mine.length + n,
        n,
        slotKind: 'ci',
        job: holder?.id ?? null,
      });
      contains(m.id, slotId(m.id, n));
    }
  }

  // ---- labels (the hinge)
  const labelNames: string[] = [];
  for (const l of [
    ...src.runners.flatMap((r) => r.labels),
    ...src.jobs.flatMap((j) => j.labels),
  ])
    if (!labelNames.includes(l)) labelNames.push(l);
  labelNames.forEach((l, i) => {
    nodes.push({
      kind: 'label',
      id: labelId(l),
      name: l,
      parent: null,
      order: i,
      carriedBy: src.runners.filter((r) => r.labels.includes(l)).length,
      wantedBy: src.jobs.filter((j) => j.labels.includes(l)).length,
    });
  });
  for (const r of src.runners)
    for (const l of r.labels)
      edges.push({
        kind: 'carries',
        id: `carries:${r.id}>${labelId(l)}`,
        from: r.id,
        to: labelId(l),
      });

  // ---- demand tree
  src.repos.forEach((r, i) => {
    nodes.push({
      kind: 'repository',
      id: r.id,
      name: r.name,
      parent: null,
      order: i,
      poolOn: r.poolOn,
      leftInstallation: r.leftInstallation,
      priority: r.priority,
      parallelLimit: r.parallelLimit,
      routing: r.poolOn ? 'crsp' : 'hosted',
    });
  });
  const wfSeen = new Map<string, number>();
  const runSeen = new Set<number>();
  const runsOfWf = new Map<string, number>();
  for (const j of src.jobs) {
    const wid = workflowId(j.repoId, j.workflow);
    if (!wfSeen.has(wid)) {
      const o = [...wfSeen.keys()].filter((k) => k.startsWith(`wf-${j.repoId}-`)).length;
      wfSeen.set(wid, o);
      nodes.push({
        kind: 'workflow',
        id: wid,
        name: j.workflow,
        parent: j.repoId,
        order: o,
      });
      contains(j.repoId, wid);
    }
    if (!runSeen.has(j.runId)) {
      runSeen.add(j.runId);
      const o = runsOfWf.get(wid) ?? 0;
      runsOfWf.set(wid, o + 1);
      nodes.push({
        kind: 'run',
        id: runId(j.runId),
        name: String(j.runId),
        parent: wid,
        order: o,
        runId: j.runId,
        attempt: 1,
      });
      contains(wid, runId(j.runId));
    }
  }
  const inRun = new Map<number, number>();
  for (const j of src.jobs) {
    const o = inRun.get(j.runId) ?? 0;
    inRun.set(j.runId, o + 1);
    nodes.push({
      kind: 'job',
      id: j.id,
      name: j.name,
      parent: runId(j.runId),
      order: o,
      state: j.state,
      result: j.result,
      labels: j.labels,
      target: targetOf(j.labels),
      branch: j.branch,
      queueOrder: j.order,
      scripted: j.scripted,
    });
    contains(runId(j.runId), j.id);
    for (const l of j.labels)
      edges.push({
        kind: 'wants',
        id: `wants:${j.id}>${labelId(l)}`,
        from: j.id,
        to: labelId(l),
      });
    for (const n of j.needs)
      edges.push({ kind: 'needs', id: `needs:${j.id}>${n}`, from: j.id, to: n });
    if ((j.state === 'starting' || j.state === 'running') && j.machineId && j.slot) {
      const runner = src.runners.find(
        (r) => r.machineId === j.machineId && r.slot === j.slot,
      );
      edges.push({
        kind: 'holds',
        id: `holds:${slotId(j.machineId, j.slot)}>${j.id}`,
        from: slotId(j.machineId, j.slot),
        to: j.id,
        runner: runner?.id ?? null,
      });
    }
  }

  // ---- tickets and stops: queued jobs, in queue order
  const stops: GateStop[] = [];
  const line = new Map<string, number>();
  for (const j of [...src.jobs]
    .filter((x) => x.state === 'queued')
    .sort((a, b) => a.order - b.order)) {
    const reason = j.reason!;
    const gate = src.reasonGate[reason];
    stops.push({ job: j.id, gate, reason });
    if (j.machineId) {
      const place = (line.get(j.machineId) ?? 0) + 1;
      line.set(j.machineId, place);
      edges.push({
        kind: 'ticket',
        id: `ticket:${j.id}>${j.machineId}`,
        from: j.id,
        to: j.machineId,
        place,
        reason,
        gate,
      });
    }
  }
  return { nodes, edges, stops };
}

// ---------------------------------------------------------------------------------------------- the big pool

/** The words the big pool is named from. They live in data.ts. */
export interface BigWords {
  pool: { name: string; label: string };
  systemName: (os: OsKind, arch: string) => string;
  reasonGate: Record<GraphReason, GateId>;
  /** Machine name prefix per system. */
  machinePrefix: Record<OsKind, string>;
  owner: string;
  repoNames: readonly string[];
  workflows: readonly string[];
  jobNames: readonly string[];
  branches: readonly string[];
  /** The label every pool runner carries, and the two that no runner carries. */
  labelMain: string;
  labelsLoose: readonly string[];
}

/** mulberry32: a small seeded generator, so the pool is the same at every render. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number, w = 3) => String(n).padStart(w, '0');

/** 120 machines over three systems, runners and slots on each, and about 300 jobs. Deterministic. */
export function bigSource(w: BigWords, seed = 77): GraphSource {
  const rnd = seeded(seed);
  const int = (n: number) => Math.floor(rnd() * n);
  const pick = <T>(a: readonly T[]): T => a[int(a.length)]!;
  const plan: readonly [OsKind, string, number][] = [
    ['linux', 'amd64', 70],
    ['windows', 'amd64', 25],
    ['macos', 'arm64', 25],
  ];
  const archLabel = (a: string) => (a === 'arm64' ? 'arm64' : 'x64');
  const machines: SrcMachine[] = [];
  const runners: SrcRunner[] = [];
  const sizes: readonly RunnerSize[] = ['small', 'medium', 'large', 'xl'];
  for (const [os, arch, n] of plan) {
    for (let i = 1; i <= n; i += 1) {
      const slots = 2 + int(5);
      const roll = rnd();
      const state: GraphMachineState =
        roll < 0.04
          ? 'offline'
          : roll < 0.09
            ? 'drained'
            : roll < 0.11
              ? 'paused'
              : 'online';
      const budget = pick([60, 70, 75, 80, 85]);
      const id = `m-${os}-${pad(i)}`;
      const backend: RunnerBackend =
        os === 'linux' ? 'docker' : os === 'windows' ? 'native' : 'vm';
      machines.push({
        id,
        name: `${w.machinePrefix[os]}-${pad(i, 2)}`,
        os,
        arch,
        state,
        battery: false,
        load: state === 'offline' ? 0 : 10 + int(80),
        loadBudget: budget,
        poolSize: { cpus: 2 + int(7), memoryGib: 8 + int(5) * 4 },
        slots,
        backend,
      });
      const size = pick(sizes);
      for (let s = 1; s <= slots; s += 1)
        runners.push({
          id: `${id}-r${s}`,
          name: `${w.machinePrefix[os]}-${pad(i, 2)}-${s}`,
          machineId: id,
          labels: ['self-hosted', os, archLabel(arch), w.labelMain],
          persistence: backend === 'native' ? 'persistent' : 'ephemeral',
          backend,
          size,
          state: state === 'offline' ? 'offline' : 'idle',
          slot: s,
        });
    }
  }
  const repos: SrcRepo[] = w.repoNames.map((name, i) => ({
    id: `r-${pad(i + 1, 2)}`,
    name: `${w.owner}/${name}`,
    poolOn: i % 7 !== 6,
    leftInstallation: false,
    priority: pick<Priority>(['high', 'normal', 'normal', 'low']),
    parallelLimit: i % 3 === 0 ? 2 + int(4) : null,
  }));
  const jobs: SrcJob[] = [];
  let seq = 0;
  let order = 0;
  const target = (): OsKind => {
    const r = rnd();
    return r < 0.62 ? 'linux' : r < 0.82 ? 'windows' : 'macos';
  };
  const base = (os: OsKind, loose: boolean): string[] =>
    loose ? [pick(w.labelsLoose)] : [w.labelMain, os];
  const addJob = (
    j: Omit<
      SrcJob,
      'id' | 'name' | 'repoId' | 'workflow' | 'branch' | 'scripted' | 'needs' | 'runId'
    >,
  ) => {
    seq += 1;
    const repo = pick(repos);
    const runNo = 40000 + Math.floor((seq - 1) / 2);
    const first = jobs.find((x) => x.runId === runNo);
    jobs.push({
      ...j,
      id: `j-${5000 + seq}`,
      name: `${pick(w.jobNames)}`,
      repoId: first ? first.repoId : repo.id,
      workflow: first ? first.workflow : pick(w.workflows),
      runId: runNo,
      branch: pick(w.branches),
      scripted: false,
      needs: first && rnd() < 0.5 ? [first.id] : [],
    });
  };
  // running and starting jobs fill slots on machines that take jobs
  for (const m of machines) {
    if (m.state === 'offline' || m.state === 'paused') continue;
    const busy = m.state === 'drained' ? 0 : int(m.slots + 1);
    for (let s = 1; s <= busy; s += 1) {
      const starting = rnd() < 0.06;
      addJob({
        state: starting ? 'starting' : 'running',
        result: null,
        reason: null,
        labels: [w.labelMain, m.os],
        machineId: m.id,
        slot: s,
        order: 0,
      });
      const r = runners.find((x) => x.machineId === m.id && x.slot === s)!;
      r.state = starting ? 'starting' : 'busy';
    }
  }
  // queued jobs
  const reasons: readonly GraphReason[] = [
    'free_slot',
    'free_slot',
    'free_slot',
    'no_runner_with_labels',
    'no_runner_with_labels',
    'load_over_budget',
    'repository_parallel_limit',
    'machine_drained',
    'reserved',
    'load_not_measured',
    'over_memory',
    'paused',
    'starting',
  ];
  for (let q = 0; q < 56; q += 1) {
    const os = target();
    let reason = pick(reasons);
    const here = machines.filter((m) => m.os === os);
    const withState = (s: GraphMachineState) => here.filter((m) => m.state === s);
    let machine: SrcMachine | null = null;
    if (reason === 'no_runner_with_labels') machine = null;
    else if (reason === 'machine_drained') machine = withState('drained')[0] ?? null;
    else if (reason === 'paused') machine = withState('paused')[0] ?? null;
    else machine = pick(here.filter((m) => m.state === 'online'));
    if ((reason === 'machine_drained' || reason === 'paused') && !machine) {
      reason = 'free_slot';
      machine = pick(here.filter((m) => m.state === 'online'));
    }
    order += 1;
    addJob({
      state: 'queued',
      result: null,
      reason,
      labels: base(os, reason === 'no_runner_with_labels'),
      machineId: machine ? machine.id : null,
      slot: null,
      order,
    });
  }
  // finished jobs, until about 300
  const results: readonly GraphResult[] = [
    'success',
    'success',
    'success',
    'success',
    'failure',
    'cancelled',
    'timed_out',
    'lost',
  ];
  while (jobs.length < 300) {
    const os = target();
    const m = pick(machines.filter((x) => x.os === os));
    addJob({
      state: 'done',
      result: pick(results),
      reason: null,
      labels: [w.labelMain, os],
      machineId: m.id,
      slot: null,
      order: 0,
    });
  }
  return {
    pool: w.pool,
    systemName: w.systemName,
    reasonGate: w.reasonGate,
    machines,
    runners,
    repos,
    jobs,
  };
}
