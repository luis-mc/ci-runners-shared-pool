// The orbit model of the Radar Overview (CRSP508): the facts of the pool as the map, the tree, the table and the board
// read them, built from what the console's Overview already holds (`OverviewScreenData`). Pure functions, no words of
// their own beyond the glyphs. Placement is by identity and never by state: repositories sit at fixed sectors of the
// rim, systems at fixed sectors inside, machines at fixed places in their sector, a waiting job on the ring of the gate
// that stops it, in the lane of its repository. The geometry is the review prototype's (D162).
import type { OverviewScreenData, ScreenJob, ScreenMachine } from '../registry';
import { GATE_NAMES, REASON_SHORT, WORDS } from './overviewWords';

// ------------------------------------------------------------------------------------------------ geometry

export type GateId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export const GATES: readonly GateId[] = [1, 2, 3, 4, 5, 6, 7];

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
/** The room one slot cell needs on the ring around its machine (the cell is 18 units wide). */
const SLOT_ROOM = 21;

export interface Pt {
  x: number;
  y: number;
}

/** Angle in degrees, 0 at the top, clockwise. */
export function polar(angle: number, r: number, c: Pt = { x: CX, y: CY }): Pt {
  const a = (angle * Math.PI) / 180;
  return { x: c.x + r * Math.sin(a), y: c.y - r * Math.cos(a) };
}

/** The radius of the ring of slot cells of a machine with `n` slots. */
export function slotRadius(n: number): number {
  return Math.max(SLOT_R, (n * SLOT_ROOM) / (2 * Math.PI));
}

// ------------------------------------------------------------------------------------------------ plain facts

export type Tone = 'ok' | 'warn' | 'problem' | 'info' | 'off' | 'time';
export type StepId = 'queued' | 'finding' | 'room' | 'starting' | 'running' | 'finished';
export const STEP_IDS: readonly StepId[] = [
  'queued',
  'finding',
  'room',
  'starting',
  'running',
  'finished',
];

export const GATE_GLYPH: Readonly<Record<GateId, string>> = {
  1: '⊘',
  2: '◇',
  3: '▤',
  4: '◆',
  5: '≡',
  6: '◷',
  7: '◔',
};

export type MachineState = 'online' | 'busy' | 'drained' | 'offline' | 'paused';
export const MACHINE_GLYPH: Readonly<Record<MachineState, string>> = {
  online: '●',
  busy: '◐',
  drained: '◇',
  offline: '✕',
  paused: '‖',
};

/** The gate that stops a waiting job, from its wait reason (the seven gates of the pool, in order). */
export function gateOfReason(reason: string | undefined): GateId {
  switch (reason) {
    case 'no_runner_with_labels':
      return 1;
    case 'machine_drained':
    case 'paused':
    case 'on_battery':
      return 2;
    case 'load_over_budget':
    case 'load_not_measured':
    case 'over_memory':
      return 3;
    case 'reserved':
      return 4;
    case 'repository_parallel_limit':
      return 5;
    case 'free_slot':
      return 6;
    default:
      return 7;
  }
}

/** The step of the board a job is in. */
export function stepOfJob(
  job: Pick<ScreenJob, 'state' | 'wait_reason'> & {
    started_at?: string | null | undefined;
  },
): StepId {
  // A job a runner has taken but whose start time the controller does not have yet is starting; a caller that does not
  // pass the start time at all (a run's jobs) keeps it running.
  if (job.state === 'running')
    return 'started_at' in job && !job.started_at ? 'starting' : 'running';
  if (job.state === 'done') return 'finished';
  const reason = job.wait_reason;
  if (!reason || reason === 'unknown') return 'queued';
  if (reason === 'starting') return 'starting';
  const gate = gateOfReason(reason);
  if (gate <= 2) return 'finding';
  if (gate <= 6) return 'room';
  return 'starting';
}

// ------------------------------------------------------------------------------------------------ the model

export interface OrbitJob {
  id: string;
  jobId: number;
  name: string;
  /** The id of its repository node. */
  repoId: string;
  repository: string;
  labels: readonly string[];
  running: boolean;
  gate: GateId | null;
  reason: string | undefined;
  step: StepId;
  tone: Tone;
  machineId: string | undefined;
  runnerName: string | undefined;
  queuedAt: string | undefined;
  startedAt: string | undefined;
  text: string | undefined;
  /** When a finished job ended. */
  endedAt?: string | undefined;
}

export interface OrbitSlot {
  id: string;
  /** 1-based, as the machine's slot numbers. */
  n: number;
  machineId: string;
  job: string | null;
}

export interface OrbitMachine {
  id: string;
  rawId: string;
  name: string;
  systemId: string;
  state: MachineState;
  slots: readonly OrbitSlot[];
  slotsUsed: number;
  /** The load of the busier of CPU and memory in percent, or null when it is not known. */
  load: number | null;
  /** The budget of that same load in percent, or null. */
  budget: number | null;
  over: boolean;
}

export interface OrbitSystem {
  id: string;
  name: string;
  machines: readonly string[];
}

export interface OrbitRepo {
  id: string;
  name: string;
  /** The waiting jobs, in lane order. */
  waiting: readonly string[];
  running: number;
  /** The jobs of the repository that finished in the last 24 hours. */
  finished: number;
}

export interface OrbitModel {
  repos: readonly OrbitRepo[];
  systems: readonly OrbitSystem[];
  machines: readonly OrbitMachine[];
  jobs: readonly OrbitJob[];
  /** The jobs that finished in the last 24 hours, newest first (cards on a board that draws them). */
  done?: readonly OrbitJob[] | undefined;
  /** Waiting jobs stopped at each gate. */
  stops: Readonly<Record<GateId, readonly string[]>>;
  asOf: number;
}

const OS_WORD: Readonly<Record<string, string>> = {
  linux: 'Linux',
  windows: 'Windows',
  darwin: 'macOS',
  macos: 'macOS',
};

export function systemName(m: Pick<ScreenMachine, 'os' | 'arch'>): string {
  const os = OS_WORD[m.os.toLowerCase()] ?? m.os;
  return `${os} ${m.arch}`.trim();
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : 0;

export function machineState(m: ScreenMachine, used: number): MachineState {
  if (!m.online || m.state === 'offline') return 'offline';
  if (m.state === 'paused') return 'paused';
  if (m.state === 'drained' || m.state === 'draining' || m.state === 'removing')
    return 'drained';
  return used > 0 ? 'busy' : 'online';
}

function loadOf(m: ScreenMachine): {
  load: number | null;
  budget: number | null;
  over: boolean;
} {
  const cpu = m.load?.cpu_pct;
  const mem = m.load?.memory_pct;
  const bc = m.settings.budget_cpu_pct;
  const bm = m.settings.budget_memory_pct;
  const ratio = (v: number | undefined, b: number | undefined) =>
    v === undefined ? -1 : b && b > 0 ? v / b : v / 100;
  const pickMem = ratio(mem, bm) >= ratio(cpu, bc);
  const load = pickMem ? mem : cpu;
  const budget = pickMem ? bm : bc;
  const over =
    (cpu !== undefined && bc !== undefined && cpu > bc) ||
    (mem !== undefined && bm !== undefined && mem > bm);
  return { load: load ?? null, budget: budget ?? null, over };
}

const startedKey = (j: ScreenJob) => j.started_at ?? '';

/** The orbit model of the Overview data. */
export function buildOrbit(data: OverviewScreenData): OrbitModel {
  const all: ScreenJob[] = [...data.running, ...data.queued];
  const jobs: OrbitJob[] = all.map((j) => {
    const running = j.state === 'running';
    const gate = running ? null : gateOfReason(j.wait_reason);
    return {
      id: `job:${j.id}`,
      jobId: j.id,
      name: j.job_name,
      repoId: `repo:${j.repository}`,
      repository: j.repository,
      labels: j.labels,
      running,
      gate,
      reason: j.wait_reason,
      step: stepOfJob(j),
      tone: running ? (j.started_at ? 'info' : 'time') : gate === 1 ? 'problem' : 'warn',
      machineId: j.machine_id ? `machine:${j.machine_id}` : undefined,
      runnerName: j.runner_name,
      queuedAt: j.queued_at,
      startedAt: j.started_at,
      text: j.wait_text,
    };
  });

  const done: OrbitJob[] = [...(data.finished ?? [])]
    .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))
    .map((j) => ({
      id: `job:${j.id}`,
      jobId: j.id,
      name: j.job_name,
      repoId: `repo:${j.repository}`,
      repository: j.repository,
      labels: j.labels,
      running: false,
      gate: null,
      reason: j.result,
      step: 'finished' as const,
      tone: j.result === 'success' ? 'ok' : j.result === 'cancelled' ? 'off' : 'problem',
      machineId: j.machine_id ? `machine:${j.machine_id}` : undefined,
      runnerName: j.runner_name,
      queuedAt: j.queued_at,
      startedAt: j.started_at,
      text: undefined,
      endedAt: j.completed_at,
    }));

  // machines: slot cells filled by the running jobs of that machine, oldest first
  const rawRunning = new Map<string, ScreenJob[]>();
  for (const j of data.running)
    if (j.machine_id)
      rawRunning.set(j.machine_id, [...(rawRunning.get(j.machine_id) ?? []), j]);
  const machines: OrbitMachine[] = data.machines.map((m) => {
    const held = [...(rawRunning.get(m.id) ?? [])].sort((a, b) =>
      startedKey(a) < startedKey(b)
        ? -1
        : startedKey(a) > startedKey(b)
          ? 1
          : a.id - b.id,
    );
    const count = Math.max(0, Math.floor(m.settings.job_slots));
    const slots: OrbitSlot[] = Array.from({ length: count }, (_, i) => ({
      id: `slot:${m.id}:${i + 1}`,
      n: i + 1,
      machineId: `machine:${m.id}`,
      job: held[i] ? `job:${held[i].id}` : null,
    }));
    return {
      id: `machine:${m.id}`,
      rawId: m.id,
      name: m.name,
      systemId: `system:${systemName(m)}`,
      state: machineState(m, Math.max(held.length, m.slots_used)),
      slots,
      slotsUsed: Math.max(held.length, m.slots_used),
      ...loadOf(m),
    };
  });

  const systems: OrbitSystem[] = [...new Set(machines.map((m) => m.systemId))]
    .map((id) => ({
      id,
      name: id.slice('system:'.length),
      machines: machines
        .filter((m) => m.systemId === id)
        .sort(byName)
        .map((m) => m.id),
    }))
    .sort(byName);

  // The pool's repositories in the console's order stand on the rim even with no job; a repository with jobs that
  // is not in that list follows them, by name.
  const finished = data.finished ?? [];
  const named = data.repositories ?? [];
  const repoNames = [
    ...named,
    ...[...new Set([...jobs, ...finished].map((j) => j.repository))]
      .filter((n) => !named.includes(n))
      .sort(),
  ];
  const repos: OrbitRepo[] = repoNames.map((name) => {
    const own = jobs.filter((j) => j.repository === name);
    return {
      id: `repo:${name}`,
      name,
      waiting: own
        .filter((j) => !j.running)
        .sort((a, b) => a.jobId - b.jobId)
        .map((j) => j.id),
      running: own.filter((j) => j.running).length,
      finished: finished.filter((j) => j.repository === name).length,
    };
  });

  const stops: Record<GateId, string[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    7: [],
  };
  for (const j of jobs) if (j.gate) stops[j.gate].push(j.id);

  return { repos, systems, machines, jobs, done, stops, asOf: data.asOf };
}

export interface OrbitIndex {
  job: ReadonlyMap<string, OrbitJob>;
  machine: ReadonlyMap<string, OrbitMachine>;
  repo: ReadonlyMap<string, OrbitRepo>;
  system: ReadonlyMap<string, OrbitSystem>;
  slot: ReadonlyMap<string, OrbitSlot>;
}
const indexes = new WeakMap<OrbitModel, OrbitIndex>();

/** The lookups of a model by node id. Cached for the model. */
export function indexOrbit(model: OrbitModel): OrbitIndex {
  const hit = indexes.get(model);
  if (hit) return hit;
  const out = {
    job: new Map(model.jobs.map((j) => [j.id, j])),
    machine: new Map(model.machines.map((m) => [m.id, m])),
    repo: new Map(model.repos.map((r) => [r.id, r])),
    system: new Map(model.systems.map((s) => [s.id, s])),
    slot: new Map(model.machines.flatMap((m) => m.slots.map((s) => [s.id, s] as const))),
  };
  indexes.set(model, out);
  return out;
}

// ------------------------------------------------------------------------------------------------ the layout

export interface RepoPlace {
  repo: OrbitRepo;
  angle: number;
  at: Pt;
}
export interface SlotPlace {
  slot: OrbitSlot;
  at: Pt;
  angle: number;
}
export interface MachinePlace {
  machine: OrbitMachine;
  angle: number;
  at: Pt;
  slots: readonly SlotPlace[];
}
export interface SectorPlace {
  system: OrbitSystem;
  from: number;
  to: number;
  mid: number;
}
export interface TokenPlace {
  job: OrbitJob;
  at: Pt;
  docked: boolean;
}
export interface OrbitLayout {
  repos: readonly RepoPlace[];
  sectors: readonly SectorPlace[];
  machines: readonly MachinePlace[];
  tokens: readonly TokenPlace[];
  /** Where every node of the map is, by id. */
  at: ReadonlyMap<string, Pt>;
}

/** The place of a waiting job: on the ring of its gate, in the lane of its repository. */
export function tokenAt(
  repo: RepoPlace,
  repoCount: number,
  lane: number,
  lanes: number,
  gate: GateId,
): Pt {
  const n = Math.max(1, lanes);
  const span = Math.min(360 / Math.max(1, repoCount) - 6, 2 + n * 7.5);
  const angle = repo.angle - span / 2 + ((lane + 0.5) / n) * span;
  return polar(angle, GATE_R[gate]);
}

export function layoutOrbit(model: OrbitModel): OrbitLayout {
  const idx = indexOrbit(model);
  const at = new Map<string, Pt>();

  const repos: RepoPlace[] = model.repos.map((repo, i) => {
    const angle = ((i + 0.5) * 360) / Math.max(1, model.repos.length);
    const place = { repo, angle, at: polar(angle, RIM_R) };
    at.set(repo.id, place.at);
    return place;
  });

  // a sector for each system, with one place kept free for the next machine
  const cap = model.systems.map((s) => s.machines.length + 1);
  const total = cap.reduce((a, b) => a + b, 0) || 1;
  let start = 0;
  const machines: MachinePlace[] = [];
  const sectors: SectorPlace[] = model.systems.map((system, si) => {
    const span = (360 * (cap[si] ?? 1)) / total;
    system.machines.forEach((mid, i) => {
      const machine = idx.machine.get(mid);
      if (!machine) return;
      const angle = start + ((i + 0.5) / (cap[si] ?? 1)) * span;
      const pt = polar(angle, MACHINE_R);
      const radius = slotRadius(machine.slots.length);
      const slots = machine.slots.map((slot, k) => {
        const a = (360 * k) / Math.max(1, machine.slots.length) + 180;
        const place = { slot, angle: a, at: polar(a, radius, pt) };
        at.set(slot.id, place.at);
        return place;
      });
      at.set(machine.id, pt);
      machines.push({ machine, angle, at: pt, slots });
    });
    const out = { system, from: start, to: start + span, mid: start + span / 2 };
    start += span;
    return out;
  });

  const tokens: TokenPlace[] = [];
  const repoPlace = new Map(repos.map((r) => [r.repo.id, r]));
  for (const j of model.jobs) {
    if (j.running) {
      const m = j.machineId ? idx.machine.get(j.machineId) : undefined;
      const slot = m?.slots.find((s) => s.job === j.id);
      const pt = slot ? at.get(slot.id) : undefined;
      if (pt) tokens.push({ job: j, at: pt, docked: true });
    } else if (j.gate) {
      const rp = repoPlace.get(j.repoId);
      if (!rp) continue;
      const lane = rp.repo.waiting.indexOf(j.id);
      const pt = tokenAt(
        rp,
        repos.length,
        Math.max(0, lane),
        rp.repo.waiting.length,
        j.gate,
      );
      at.set(j.id, pt);
      tokens.push({ job: j, at: pt, docked: false });
    }
  }
  return { repos, sectors, machines, tokens, at };
}

/** The nodes that stay lit for a chosen node, and the lines between them. */
export function routeOf(
  model: OrbitModel,
  layout: OrbitLayout,
  sel: string | null,
): {
  ids: ReadonlySet<string>;
  lines: readonly { a: Pt; b: Pt; k: 'path' | 'ticket' }[];
} {
  const ids = new Set<string>();
  const lines: { a: Pt; b: Pt; k: 'path' | 'ticket' }[] = [];
  if (!sel) return { ids, lines };
  const idx = indexOrbit(model);
  ids.add(sel);
  const link = (a: string, b: string, k: 'path' | 'ticket') => {
    const pa = layout.at.get(a);
    const pb = layout.at.get(b);
    if (pa && pb) lines.push({ a: pa, b: pb, k });
  };
  const addJob = (id: string) => {
    const j = idx.job.get(id);
    if (!j) return;
    ids.add(id);
    ids.add(j.repoId);
    const slot = j.running ? [...idx.slot.values()].find((s) => s.job === id) : undefined;
    link(j.repoId, slot ? slot.id : id, 'path');
    if (slot) {
      ids.add(slot.id);
      ids.add(slot.machineId);
    }
  };
  if (idx.job.has(sel)) addJob(sel);
  else if (idx.repo.has(sel)) {
    for (const j of model.jobs) if (j.repoId === sel) addJob(j.id);
  } else if (idx.machine.has(sel)) {
    for (const s of idx.machine.get(sel)?.slots ?? []) {
      ids.add(s.id);
      if (s.job) addJob(s.job);
    }
  } else if (idx.slot.has(sel)) {
    const s = idx.slot.get(sel);
    if (s) {
      ids.add(s.machineId);
      if (s.job) addJob(s.job);
    }
  } else if (idx.system.has(sel)) {
    for (const m of idx.system.get(sel)?.machines ?? []) ids.add(m);
  }
  return { ids, lines };
}

// ------------------------------------------------------------------------------------------------ one line per node

export interface NodeLine {
  id: string;
  kind: 'system' | 'machine' | 'slot' | 'repository' | 'job';
  glyph: string;
  tone: Tone;
  kindWord: string;
  name: string;
  state: string;
  /** Why it waits, or what is notable; null when nothing. */
  why: string | null;
  gate: GateId | null;
}

export function reasonShort(reason: string | undefined): string {
  return reason ? (REASON_SHORT[reason] ?? REASON_SHORT['unknown'] ?? '') : '';
}

export function machineTone(m: OrbitMachine): Tone {
  return m.over || m.state === 'offline'
    ? 'problem'
    : m.state === 'drained' || m.state === 'paused'
      ? 'warn'
      : m.state === 'busy'
        ? 'info'
        : 'ok';
}

/** The one line every view writes for a node: glyph, tone, state word and why. */
export function describeNode(model: OrbitModel, id: string): NodeLine | undefined {
  const idx = indexOrbit(model);
  const job = idx.job.get(id);
  if (job) {
    const why =
      job.gate && !job.running
        ? `${WORDS.gateWord} ${job.gate} ${GATE_NAMES[job.gate]} · ${reasonShort(job.reason ?? 'unknown')}`
        : null;
    return {
      id,
      kind: 'job',
      glyph: job.running ? '▶' : GATE_GLYPH[job.gate ?? 7],
      tone: job.tone,
      kindWord: WORDS.kind.job,
      name: job.name,
      state: job.running ? WORDS.jobState.running : WORDS.jobState.queued,
      why,
      gate: job.gate,
    };
  }
  const m = idx.machine.get(id);
  if (m)
    return {
      id,
      kind: 'machine',
      glyph: MACHINE_GLYPH[m.state],
      tone: machineTone(m),
      kindWord: WORDS.kind.machine,
      name: m.name,
      state: WORDS.machineState[m.state],
      why: m.over ? WORDS.overBudget : null,
      gate: null,
    };
  const s = idx.slot.get(id);
  if (s) {
    const held = s.job ? idx.job.get(s.job)?.name : undefined;
    const owner = idx.machine.get(s.machineId)?.name ?? '';
    return {
      id,
      kind: 'slot',
      glyph: s.job ? '■' : '□',
      tone: s.job ? 'info' : 'off',
      kindWord: WORDS.kind.slot,
      name: `${owner} ${s.n}`.trim(),
      state: s.job ? `${WORDS.slotHeldBy} ${held ?? s.job}` : WORDS.slotFree,
      why: null,
      gate: null,
    };
  }
  const r = idx.repo.get(id);
  if (r)
    return {
      id,
      kind: 'repository',
      glyph: '●',
      tone: 'ok',
      kindWord: WORDS.kind.repository,
      name: r.name,
      state: `${r.running} ${WORDS.jobState.running}, ${r.waiting.length} ${WORDS.jobState.queued}`,
      why: null,
      gate: null,
    };
  const sys = idx.system.get(id);
  if (sys)
    return {
      id,
      kind: 'system',
      glyph: '◦',
      tone: 'off',
      kindWord: WORDS.kind.system,
      name: sys.name,
      state: `${sys.machines.length} ${WORDS.facts.machines.toLowerCase()}`,
      why: null,
      gate: null,
    };
  return undefined;
}

/** The facts of a node for the detail pane: label and value. */
export function factsOf(
  model: OrbitModel,
  id: string,
): readonly (readonly [string, string])[] {
  const idx = indexOrbit(model);
  const job = idx.job.get(id);
  const F = WORDS.facts;
  if (job) {
    const machine = job.machineId ? idx.machine.get(job.machineId)?.name : undefined;
    const out: [string, string][] = [];
    if (job.gate) out.push([WORDS.gateWord, `${job.gate} · ${GATE_NAMES[job.gate]}`]);
    out.push([F.machine, machine ?? '—']);
    out.push([F.repository, job.repository]);
    out.push([F.labels, job.labels.join(' ') || '—']);
    return out;
  }
  const m = idx.machine.get(id);
  if (m) {
    const waiting = model.jobs.filter((j) => !j.running && j.machineId === id).length;
    return [
      [
        F.load,
        m.load === null
          ? '–'
          : `${Math.round(m.load)}%${m.budget === null ? '' : ` / ${Math.round(m.budget)}%`}${m.over ? ` ▲ ${WORDS.overBudget}` : ''}`,
      ],
      [F.slots, `${m.slotsUsed} ${WORDS.of} ${m.slots.length}`],
      ...(waiting > 0 ? [[F.waiting, String(waiting)] as const] : []),
    ];
  }
  const s = idx.slot.get(id);
  if (s) {
    const held = s.job ? idx.job.get(s.job)?.name : undefined;
    return [
      [F.machine, idx.machine.get(s.machineId)?.name ?? '—'],
      [F.jobs, held ?? WORDS.slotFree],
    ];
  }
  const r = idx.repo.get(id);
  if (r)
    return [
      [F.running, String(r.running)],
      [F.waiting, String(r.waiting.length)],
    ];
  const sys = idx.system.get(id);
  if (sys) return [[F.machines, String(sys.machines.length)]];
  return [];
}

/** Where a node leads in the console, or null. */
export function openTarget(model: OrbitModel, id: string): string | null {
  const idx = indexOrbit(model);
  const m = idx.machine.get(id);
  if (m) return `/setup/pool/machines/${encodeURIComponent(m.rawId)}`;
  const j = idx.job.get(id);
  if (j) return `/pool/jobs/${j.jobId}`;
  const r = idx.repo.get(id);
  if (r)
    return `/setup/repositories/${r.name.split('/').map(encodeURIComponent).join('/')}`;
  return null;
}
