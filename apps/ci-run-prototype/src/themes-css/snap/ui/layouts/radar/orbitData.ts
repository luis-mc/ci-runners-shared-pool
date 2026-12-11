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

/** LOOK279: the shape of the drawing for a frame: the centre, and how far the rings are drawn across (`sx`) and down
 * (`sy`) against the native 1260 by 1000 design. Node boxes and text keep their pixel size; only the distances change. */
export interface Geo {
  cx: number;
  cy: number;
  sx: number;
  sy: number;
  /** The frame, in drawing units; 0 for the native drawing. */
  w: number;
  h: number;
}
/** The scale of the inner part (the system sectors and the machines on them): boxes and names do not shrink, so it keeps
 * more of its native size than the rings and the rim do. */
export const innerGeo = (g: Geo): Geo => {
  const k = Math.max(g.sx, 0.85);
  return { ...g, sx: k, sy: k };
};
export const NATIVE_GEO: Geo = { cx: CX, cy: CY, sx: 1, sy: 1, w: 0, h: 0 };

/** The width of a run of text at the label size (the drawing measures its own type face). */
export interface Metrics {
  /** The label size in drawing units (one unit is one pixel in the adaptive drawing). */
  fs: number;
  w: (text: string) => number;
}
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A point on a ring of the drawing: the ring is an ellipse when the frame is narrower than the design. */
export function ring(angle: number, r: number, g: Geo = NATIVE_GEO): Pt {
  const a = (angle * Math.PI) / 180;
  return { x: g.cx + r * g.sx * Math.sin(a), y: g.cy - r * g.sy * Math.cos(a) };
}
const area = (a: Rect, b: Rect, pad = 2): number => {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + pad;
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + pad;
  return w > 0 && h > 0 ? w * h : 0;
};
const box = (x: number, y: number, hw: number, hh = hw): Rect => ({
  x0: x - hw,
  y0: y - hh,
  x1: x + hw,
  y1: y + hh,
});
/** The baseline of a machine's name under its box: up for a large type, so the name and the load number never touch. */
export const nameDy = (fs: number): number =>
  Math.min(80, Math.floor(95 - 1.25 * 0.9 * fs));

/** What a machine takes: its box, its name, its load bar and the ring of its slots. */
export function machineRects(
  at: Pt,
  name: string,
  slotCount: number,
  m: Metrics,
  g: Geo,
): Rect[] {
  const side = at.x > g.cx + 20 ? 1 : at.x < g.cx - 20 ? -1 : 0;
  const nw = m.w(name) * 0.9;
  const x0 = side > 0 ? at.x - 26 : side < 0 ? at.x + 26 - nw : at.x - nw / 2;
  const sr = slotRadius(slotCount) + 10;
  return [
    box(at.x, at.y, 26),
    {
      x0,
      y0: at.y + nameDy(m.fs) - m.fs * 0.9,
      x1: x0 + nw,
      y1: at.y + nameDy(m.fs) + 5,
    },
    { x0: at.x - 36, y0: at.y + 85, x1: at.x + 44 + m.w('00▲') * 0.9, y1: at.y + 100 },
    box(at.x, at.y, sr),
  ];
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
  /** LOOK315: how long the job usually takes, in seconds; the progress ring fills against it. */
  typical?: number | undefined;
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
      typical: j.forecast?.p50,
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
  geo: Geo;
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
  geo: Geo = NATIVE_GEO,
): Pt {
  const n = Math.max(1, lanes);
  const span = Math.min(360 / Math.max(1, repoCount) - 6, 2 + n * 7.5);
  const angle = repo.angle - span / 2 + ((lane + 0.5) / n) * span;
  return ring(angle, GATE_R[gate], geo);
}

export function layoutOrbit(
  model: OrbitModel,
  geo: Geo = NATIVE_GEO,
  met: Metrics = { fs: 22, w: (t) => t.length * 13 },
): OrbitLayout {
  const idx = indexOrbit(model);
  const at = new Map<string, Pt>();

  const repos: RepoPlace[] = model.repos.map((repo, i) => {
    const angle = ((i + 0.5) * 360) / Math.max(1, model.repos.length);
    const place = { repo, angle, at: ring(angle, RIM_R, geo) };
    at.set(repo.id, place.at);
    return place;
  });

  // the waiting jobs sit on the rings of their gates, in the lane of their repository: they do not move
  const tokens: TokenPlace[] = [];
  const repoPlace = new Map(repos.map((r) => [r.repo.id, r]));
  const fixed: Rect[] = [
    box(geo.cx, geo.cy, 56, 27),
    ...repos.map((r) => box(r.at.x, r.at.y, 19)),
  ];
  for (const j of model.jobs) {
    if (!j.running && j.gate) {
      const rp = repoPlace.get(j.repoId);
      if (!rp) continue;
      const lane = rp.repo.waiting.indexOf(j.id);
      const pt = tokenAt(
        rp,
        repos.length,
        Math.max(0, lane),
        rp.repo.waiting.length,
        j.gate,
        geo,
      );
      at.set(j.id, pt);
      tokens.push({ job: j, at: pt, docked: false });
      fixed.push(box(pt.x, pt.y, 16));
    }
  }

  // a sector for each system, with one place kept free for the next machine; a machine is moved along its sector (and a
  // little in or out) to the first place where its box, name, bar and slots touch no token, repository or other machine
  // the machines keep more of their own ring than the gate rings keep: their boxes and names do not shrink
  const mgeo = innerGeo(geo);
  const cap = model.systems.map((s) => s.machines.length + 1);
  const total = cap.reduce((a, b) => a + b, 0) || 1;
  let start = 0;
  const machines: MachinePlace[] = [];
  const taken: Rect[] = [];
  const sectors: SectorPlace[] = model.systems.map((system, si) => {
    const span = (360 * (cap[si] ?? 1)) / total;
    system.machines.forEach((mid, i) => {
      const machine = idx.machine.get(mid);
      if (!machine) return;
      const base = start + ((i + 0.5) / (cap[si] ?? 1)) * span;
      let best = { angle: base, pt: ring(base, MACHINE_R, mgeo), cost: Infinity };
      const offs = [0];
      for (let d = 3; d <= span / 2; d += 3) offs.push(d, -d);
      outer: for (const rk of [1, 0.88, 1.12, 0.76, 1.24]) {
        for (const d of offs) {
          const angle = base + d;
          const pt = ring(angle, MACHINE_R * rk, mgeo);
          const rects = machineRects(pt, machine.name, machine.slots.length, met, geo);
          let cost = (Math.abs(d) + Math.abs(rk - 1) * 40) * 0.01;
          for (const r of rects) for (const o of [...fixed, ...taken]) cost += area(r, o);
          if (geo.w) {
            for (const r of rects) {
              cost += Math.max(0, 4 - r.x0) * 400 + Math.max(0, r.x1 - (geo.w - 4)) * 400;
              cost += Math.max(0, 4 - r.y0) * 400 + Math.max(0, r.y1 - (geo.h - 4)) * 400;
            }
          }
          if (cost < best.cost) best = { angle, pt, cost };
          if (cost < 1) break outer;
        }
      }
      const pt = best.pt;
      taken.push(...machineRects(pt, machine.name, machine.slots.length, met, geo));
      const radius = slotRadius(machine.slots.length);
      const slots = machine.slots.map((slot, k) => {
        const a = (360 * k) / Math.max(1, machine.slots.length) + 180;
        const place = { slot, angle: a, at: polar(a, radius, pt) };
        at.set(slot.id, place.at);
        return place;
      });
      at.set(machine.id, pt);
      machines.push({ machine, angle: best.angle, at: pt, slots });
    });
    const out = { system, from: start, to: start + span, mid: start + span / 2 };
    start += span;
    return out;
  });

  for (const j of model.jobs) {
    if (!j.running) continue;
    const m = j.machineId ? idx.machine.get(j.machineId) : undefined;
    const slot = m?.slots.find((s) => s.job === j.id);
    const pt = slot ? at.get(slot.id) : undefined;
    if (pt) tokens.push({ job: j, at: pt, docked: true });
  }
  return { geo, repos, sectors, machines, tokens, at };
}

export interface LabelPlace {
  x: number;
  y: number;
  anchor: 'start' | 'end' | 'middle';
  text: string;
}

/** Where the words of the drawing go once the nodes are placed: every repository's name (right, left, above or below its
 * node, or shortened with an ellipsis at the frame's edge, whichever touches least) and every system's name (the first
 * free place in its sector). Nothing else of the drawing moves. */
export function placeLabels(
  model: OrbitModel,
  layout: OrbitLayout,
  met: Metrics,
): {
  repo: ReadonlyMap<string, LabelPlace>;
  sys: ReadonlyMap<string, { x: number; y: number }>;
} {
  const g = layout.geo;
  const fs = met.fs;
  const obstacles: Rect[] = [
    box(g.cx, g.cy, 56, 27),
    ...layout.repos.map((r) => box(r.at.x, r.at.y, 19)),
    ...layout.tokens.filter((t) => !t.docked).map((t) => box(t.at.x, t.at.y, 16)),
    ...layout.machines.flatMap((m) =>
      machineRects(m.at, m.machine.name, m.slots.length, met, g),
    ),
    ...GATES.map((gid) => {
      const w = met.w(String(gid)) * 0.9;
      const y = g.cy - GATE_R[gid] * g.sy + 4;
      return { x0: g.cx - w / 2, y0: y - fs * 0.9, x1: g.cx + w / 2, y1: y + 3 };
    }),
  ];
  const frame = g.w
    ? { x0: 4, y0: 4, x1: g.w - 4, y1: g.h - 4 }
    : { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
  const outside = (r: Rect) =>
    Math.max(0, frame.x0 - r.x0) +
    Math.max(0, r.x1 - frame.x1) +
    Math.max(0, frame.y0 - r.y0) +
    Math.max(0, r.y1 - frame.y1);

  const sys = new Map<string, { x: number; y: number }>();
  const placed: Rect[] = [];
  for (const s of layout.sectors) {
    const [w1, ...rest] = s.system.name.split(' ');
    const wmax = Math.max(met.w(w1 ?? ''), met.w(rest.join(' '))) * 0.9;
    const span = s.to - s.from;
    let best: { p: Pt; cost: number; rect: Rect } | null = null;
    outer: for (const r of [92, 108, 124, 140, 156, 172, 188, 204, 220, 236, 252]) {
      for (const f of [
        0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9, 0.42, 0.58, 0.28, 0.72, 0.05, 0.95,
      ]) {
        const p = ring(s.from + span * f, r, innerGeo(g));
        const rect = {
          x0: p.x - wmax / 2,
          y0: p.y - 2 - fs * 0.9,
          x1: p.x + wmax / 2,
          y1: p.y + 22,
        };
        let cost = outside(rect) * 100;
        for (const o of [...obstacles, ...placed]) cost += area(rect, o);
        if (!best || cost < best.cost) best = { p, cost, rect };
        if (cost < 1) break outer;
      }
    }
    const p = best?.p ?? ring(s.mid, 222, innerGeo(g));
    if (best) placed.push(best.rect);
    sys.set(s.system.id, p);
  }

  const repo = new Map<string, LabelPlace>();
  const lh = fs;
  for (const r of layout.repos) {
    const full = r.repo.name.replace(/^[^/]+\//, '');
    const out = Math.sin((r.angle * Math.PI) / 180);
    const up = Math.cos((r.angle * Math.PI) / 180) > 0;
    const { x, y } = r.at;
    type Cand = { anchor: 'start' | 'end' | 'middle'; x: number; y: number };
    const cands: Cand[] = [
      { anchor: 'start', x: x + 26, y: y + 7 },
      { anchor: 'end', x: x - 26, y: y + 7 },
      { anchor: 'middle', x, y: up ? y - 26 : y + 36 },
      { anchor: 'middle', x, y: up ? y + 36 : y - 26 },
      { anchor: 'start', x: x + 22, y: y - 24 },
      { anchor: 'end', x: x - 22, y: y - 24 },
      { anchor: 'start', x: x + 22, y: y + 40 },
      { anchor: 'end', x: x - 22, y: y + 40 },
    ];
    // the side the node faces comes first
    const pref = (c: Cand) =>
      Math.abs(out) < 0.3
        ? c.anchor === 'middle' && c.y === (up ? y - 26 : y + 36)
          ? 0
          : 1
        : out > 0 === (c.anchor === 'start') && c.anchor !== 'middle' && c.y === y + 7
          ? 0
          : 1;
    let best: { c: Cand; text: string; cost: number; rect: Rect } | null = null;
    cands.forEach((c, ci) => {
      const tw = met.w(full);
      const left =
        c.anchor === 'start' ? c.x : c.anchor === 'end' ? c.x - tw : c.x - tw / 2;
      const avail = g.w
        ? c.anchor === 'start'
          ? frame.x1 - c.x
          : c.anchor === 'end'
            ? c.x - frame.x0
            : 2 * Math.min(c.x - frame.x0, frame.x1 - c.x)
        : tw;
      let text = full;
      let w = tw;
      let cut = 0;
      if (tw > avail) {
        const keep = Math.max(3, Math.floor((full.length * avail) / tw) - 1);
        text = `${full.slice(0, keep)}…`;
        w = met.w(text);
        cut = 1 - keep / full.length;
      }
      const x0 = c.anchor === 'start' ? c.x : c.anchor === 'end' ? c.x - w : c.x - w / 2;
      void left;
      const rect = { x0, y0: c.y - lh * 0.85, x1: x0 + w, y1: c.y + 4 };
      let cost = outside(rect) * 100 + cut * 30 + ci * 0.5 + pref(c) * 0.2;
      for (const o of [...obstacles, ...placed]) {
        // a node's own box is next to its label, never under it
        cost += area(rect, o, 0);
      }
      if (!best || cost < best.cost) best = { c, text, cost, rect };
    });
    if (best) {
      const b = best as { c: Cand; text: string; cost: number; rect: Rect };
      placed.push(b.rect);
      repo.set(r.repo.id, { x: b.c.x, y: b.c.y, anchor: b.c.anchor, text: b.text });
    }
  }
  return { repo, sys };
}

/** The nodes that stay lit for a chosen node, and the lines between them. */
export function routeOf(
  model: OrbitModel,
  layout: OrbitLayout,
  sel: string | null,
): {
  ids: ReadonlySet<string>;
  lines: readonly { a: Pt; b: Pt; k: 'path' | 'ticket' | 'repo' }[];
} {
  const ids = new Set<string>();
  const lines: { a: Pt; b: Pt; k: 'path' | 'ticket' | 'repo' }[] = [];
  if (!sel) return { ids, lines };
  const idx = indexOrbit(model);
  ids.add(sel);
  const link = (a: string, b: string, k: 'path' | 'ticket' | 'repo') => {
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
    // LOOK319: a highlighted job always shows its connection to its own repository, a subtle dotted line, whatever its state;
    // a running job also shows its slot's machine.
    link(j.repoId, slot ? slot.id : id, 'repo');
    if (slot) {
      ids.add(slot.id);
      ids.add(slot.machineId);
      link(slot.id, slot.machineId, 'path');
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
