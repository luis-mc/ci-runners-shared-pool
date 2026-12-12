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
/** LOOK320 (owner 11 Dec): the steps drawn as rings of the WAITING band. Step 7 (Starting: a slot was found and a runner is
 * starting to claim the job) has no ring: its job is drawn at the outer lip of the runner wedge it will run in. */
export const RING_GATES: readonly GateId[] = [1, 2, 3, 4, 5, 6];

export const VIEW_ORBIT = { x: -130, y: 0, w: 1260, h: 1000 } as const;
export const CX = 500;
export const CY = 500;
/** LOOK320: the map is read by distance from the centre, which is progress. Bands by state, outside in: WAITING (the seven
 * step rings, Labels outermost, Runner innermost), RUNNING (each machine's slice of the central pie runs out into this band
 * as a wedge, split into one sub-wedge per runner slot), the machines' pie, and DONE (a thin ring round the pool at the
 * core). The rings run the full circle (owner 11 Dec: no cut-out label wedge); each ring's words are written along it
 * (`arcLabelAt`). */
export const GATE_R: Readonly<Record<GateId, number>> = {
  1: 390,
  2: 368,
  3: 346,
  4: 324,
  5: 302,
  6: 280,
  7: 258,
};
export const RIM_R = 446;
/** No label column any more: the repositories share the whole rim. */
export const GUTTER = 0;
/** Where the WAITING band's label stands (between ring 1 and the rim). */
export const WAIT_LABEL_R = 409;
/** The RUNNING band: runner sub-wedges between `RUN_IN` and `RUN_OUT`; a running job sits at the centre of its runner's
 * sub-wedge (`RUN_R`, the wedge's middle angle), its progress ring round it. */
export const RUN_OUT = 244;
export const RUN_IN = 198;
export const RUN_R = (RUN_IN + RUN_OUT) / 2;
/** LOOK320 (owner 11 Dec): a running job fits inside its runner wedge: the radius (drawing units) a running job's mark, blip
 * and progress ring may take round the wedge centre, so they stay inside the wedge at every scale. */
export const dockRoom = (g: Geo): number => ((RUN_OUT - RUN_IN - 4) / 2) * g.sx - 0.5;
/** The machines' pie: from `PIE_IN` to `RUN_IN`. */
export const PIE_IN = 98;
/** The DONE ring round the pool: two rows of result marks, newest outside. */
export const DONE_ROWS: readonly number[] = [85, 71];
export const DONE_LABEL_R = 78;
/** The DONE ring's outer edge, where its name is written. */
export const DONE_EDGE_R = 92;
/** The inner edge of the DONE ring: each machine's slice is drawn from here out to the end of its runner wedge, so a
 * finished job's mark sits in the slice of the machine it ran on. */
export const DONE_IN = 64;
/** LOOK320: a step whose waiting jobs need the owner (no runner has the job's labels): red on its ring and its step box. */
export const needsOwner = (g: GateId): boolean => g === 1;
/** A waiting job is stuck when its step needs the owner or it has waited this long (seconds). */
export const STUCK_AFTER_S = 600;

/** The angle of a repository on the rim: the rim less the gutter, shared evenly. */
export const repoAngle = (i: number, n: number): number =>
  GUTTER / 2 + ((i + 0.5) * (360 - GUTTER)) / Math.max(1, n);
/** The boundary before repository `i` (i = 0 and i = n bound the gutter). */
export const repoEdge = (i: number, n: number): number =>
  GUTTER / 2 + (i * (360 - GUTTER)) / Math.max(1, n);

/** LOOK320: a waiting job leans from its repository's lane toward its machine as it gets closer to being placed (from step 2
 * Machine on, once a machine is known): a share of the way that grows with the step, at most 6 degrees a step. Angles are
 * interpolated without wrapping, so a job never crosses the label gutter. */
export function leanAngle(lane: number, toward: number | undefined, gate: GateId): number {
  if (toward === undefined || gate < 2) return lane;
  const max = (gate - 1) * 6;
  const off = (toward - lane) * ((gate - 1) / 12);
  return lane + Math.max(-max, Math.min(max, off));
}

/** An annular sector from angle `from` to `to` (clockwise), between radii `rIn` and `rOut`. */
export function wedgePath(from: number, to: number, rIn: number, rOut: number, g: Geo): string {
  const a = ring(from, rOut, g);
  const b = ring(to, rOut, g);
  const c = ring(to, rIn, g);
  const d = ring(from, rIn, g);
  const large = to - from > 180 ? 1 : 0;
  const f = (n: number) => n.toFixed(1);
  return `M${f(a.x)} ${f(a.y)}A${f(rOut * g.sx)} ${f(rOut * g.sy)} 0 ${large} 1 ${f(b.x)} ${f(b.y)}L${f(c.x)} ${f(c.y)}A${f(rIn * g.sx)} ${f(rIn * g.sy)} 0 ${large} 0 ${f(d.x)} ${f(d.y)}Z`;
}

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

/** LOOK320: where a label written along a ring stands: the angle (in the top half, so the words stay upright) nearest the
 * top at which the words, `width` long, touch none of `avoid`. The words follow the ring from `angle - half` to
 * `angle + half` degrees. */
export function arcLabelAt(
  r: number,
  width: number,
  height: number,
  avoid: readonly Rect[],
  g: Geo,
  prefer = 0,
): { angle: number; half: number; clear: boolean } {
  const rr = r * g.sx;
  const half = (((width / 2 + 6) / rr) * 180) / Math.PI;
  const hits = (a: number): number => {
    let n = 0;
    const steps = Math.max(2, Math.ceil(width / 8));
    for (let i = 0; i <= steps; i++) {
      const p = ring(a - half + (2 * half * i) / steps, r, g);
      const b = box(p.x, p.y, 4, height / 2 + 1);
      for (const o of avoid) if (area(b, o, 0) > 0) n++;
    }
    return n;
  };
  let best = { angle: prefer, half, clear: false, n: Infinity };
  for (let k = 0; k <= 16; k++)
    for (const sgn of k === 0 ? [1] : [1, -1]) {
      const a = prefer + sgn * k * 5;
      if (Math.abs(a) + half > 88) continue;
      const n = hits(a);
      if (n === 0) return { angle: a, half, clear: true };
      if (n < best.n) best = { angle: a, half, clear: false, n };
    }
  return { angle: best.angle, half, clear: false };
}

/** LOOK320: the arc a label is written along (clockwise, so its words read left to right at the top). */
export function arcPath(from: number, to: number, r: number, g: Geo): string {
  const a = ring(from, r, g);
  const b = ring(to, r, g);
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}A${(r * g.sx).toFixed(1)} ${(r * g.sy).toFixed(1)} 0 0 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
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
export const box = (x: number, y: number, hw: number, hh = hw): Rect => ({
  x0: x - hw,
  y0: y - hh,
  x1: x + hw,
  y1: y + hh,
});
/** LOOK320: a machine's name in one line, or two when it is long (split at the space nearest its middle), so it fits its
 * slice of the pie. */
export function nameLines(name: string): string[] {
  if (name.length <= 10 || !name.includes(' ')) return [name];
  const mid = name.length / 2;
  let best = -1;
  for (let i = 0; i < name.length; i++)
    if (name[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return [name.slice(0, best), name.slice(best + 1)];
}

/** LOOK321: at the small scale (the label is large in drawing units) the load word is one letter: "C 10%", "M 72%". */
export const smallScale = (m: Metrics): boolean => m.fs > 20;

/** The parts of a machine's mark in the pie, a column centred on its place: the box (its state glyph), its name in one or
 * two lines, then its load bar with its metric and number under it. */
export function machineParts(at: Pt, name: string, m: Metrics) {
  const lines = nameLines(name);
  const lh = m.fs * 1.1;
  const nameY = lines.map((_, i) => at.y + 20 + m.fs * 0.95 + i * lh);
  const barY = at.y + 20 + lines.length * lh + 5 + m.fs * 0.3;
  return {
    lines,
    nameY,
    box: { x: at.x - 20, y: at.y - 20, s: 40 },
    bar: { x: at.x - 28, y: barY, w: 56, h: 7 },
    num: { x: at.x, y: barY + 7 + m.fs * 0.85 + 2 },
  };
}

/** What a machine takes: its box, its name and its load bar. */
export function machineRects(at: Pt, name: string, m: Metrics, tight = false): Rect[] {
  const p = machineParts(at, name, m);
  const nw = Math.max(...p.lines.map((l) => m.w(l)));
  return [
    box(at.x, at.y, 20),
    {
      x0: at.x - nw / 2 - (tight ? 0 : 4),
      y0: (p.nameY[0] ?? at.y) - m.fs * 0.85,
      x1: at.x + nw / 2 + (tight ? 0 : 4),
      y1: (p.nameY[p.nameY.length - 1] ?? at.y) + 4 + (tight ? 0 : m.fs * 0.3),
    },
    {
      x0: at.x - Math.max(28, m.w(smallScale(m) ? 'M 100%▲' : 'Mem 100%▲') / 2) - (tight ? 0 : smallScale(m) ? 10 : 4),
      y0: p.bar.y - 3,
      x1: at.x + Math.max(28, m.w(smallScale(m) ? 'M 100%▲' : 'Mem 100%▲') / 2) + (tight ? 0 : smallScale(m) ? 10 : 4),
      y1: p.num.y + 4 + (tight ? 0 : 2 + m.fs * (smallScale(m) ? 1 : 0.6)),
    },
  ];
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
  /** LOOK321: which load `load` is, so the bar can say it. */
  metric: LoadMetric;
}

export type LoadMetric = 'cpu' | 'memory';

/** LOOK321: the words of a machine's load bar: the number with its metric ("CPU 10%", "Mem 72%▲"), or a dash when unknown. */
export function loadLabel(mc: { load: number | null; over: boolean; metric: LoadMetric }, short = false): string {
  if (mc.load === null) return '–';
  const w = WORDS.load;
  const name = mc.metric === 'cpu' ? (short ? w.cpuShort : w.cpu) : short ? w.memoryShort : w.memory;
  return w.text(name, mc.load, mc.over);
}

/** LOOK321: the tooltip and accessible name of a machine's load bar. */
export function loadTip(mc: { load: number | null; budget: number | null; over: boolean; metric: LoadMetric }): string {
  if (mc.load === null) return WORDS.load.unknown;
  const w = WORDS.load;
  return w.tip(mc.metric === 'cpu' ? w.cpuLong : w.memoryLong, mc.load, mc.budget, mc.over);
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
  metric: LoadMetric;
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
  return { load: load ?? null, budget: budget ?? null, over, metric: pickMem ? 'memory' : 'cpu' };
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
  /** The centre of the runner's sub-wedge in the RUNNING band (a held slot: where its job is). */
  at: Pt;
  angle: number;
  /** The sub-wedge, in degrees. */
  from: number;
  to: number;
}
export interface MachinePlace {
  machine: OrbitMachine;
  /** The angle of the machine's mark in its slice. */
  angle: number;
  at: Pt;
  /** LOOK320: the machine's slice of the pie, which runs out into the RUNNING band as its wedge. */
  from: number;
  to: number;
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
  /** LOOK320: a waiting job's lane angle (its repository's), and the angle of its machine when one is known. */
  lane?: number | undefined;
  toward?: number | undefined;
  /** A waiting job that needs the owner or has waited long (`STUCK_AFTER_S`). */
  stuck?: boolean | undefined;
  /** LOOK320: a job at step 7 (Starting): the runner slot whose outer lip it waits at. */
  slotId?: string | undefined;
}
/** LOOK320: a finished job in the DONE ring, by its machine. */
export interface DonePlace {
  job: OrbitJob;
  at: Pt;
  angle: number;
  machineId: string;
  ended: number;
}
export interface OrbitLayout {
  geo: Geo;
  repos: readonly RepoPlace[];
  sectors: readonly SectorPlace[];
  machines: readonly MachinePlace[];
  tokens: readonly TokenPlace[];
  /** LOOK320: the finished jobs shown in the DONE ring. */
  done: readonly DonePlace[];
  /** LOOK320: the runner slots a starting job (step 7) waits at, by slot id: the job's id. */
  starting: ReadonlyMap<string, string>;
  /** Where every node of the map is, by id. */
  at: ReadonlyMap<string, Pt>;
}

/** The lane angle of a waiting job: inside its repository's share of the rim. */
export function laneAngle(repo: RepoPlace, repoCount: number, lane: number, lanes: number): number {
  const n = Math.max(1, lanes);
  const span = Math.min((360 - GUTTER) / Math.max(1, repoCount) - 6, 2 + n * 7.5);
  return repo.angle - span / 2 + ((lane + 0.5) / n) * span;
}

/** The place of a waiting job: on the ring of its step, in the lane of its repository, leaning toward its machine. */
export function tokenAt(
  repo: RepoPlace,
  repoCount: number,
  lane: number,
  lanes: number,
  gate: GateId,
  geo: Geo = NATIVE_GEO,
  toward?: number,
): Pt {
  return ring(leanAngle(laneAngle(repo, repoCount, lane, lanes), toward, gate), GATE_R[gate], geo);
}

/** How long, in ms, a finished job stays in the DONE ring: a failed one longer. */
export interface DoneWindow {
  ok: number;
  failed: number;
}
export const DONE_WINDOW: DoneWindow = { ok: 180000, failed: 600000 };
export const doneWindowOf = (job: OrbitJob, w: DoneWindow): number =>
  job.tone === 'problem' ? w.failed : w.ok;

const msOf = (iso: string | undefined): number | null => {
  if (!iso) return null;
  const n = Date.parse(iso);
  return Number.isFinite(n) ? n : null;
};

/** The distance of a point from the centre in drawing units, and its angle (clockwise from the top). */
export function polarOf(p: Pt, g: Geo): { r: number; angle: number } {
  const dx = (p.x - g.cx) / g.sx;
  const dy = (g.cy - p.y) / g.sy;
  return { r: Math.hypot(dx, dy), angle: ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360 };
}

export function layoutOrbit(
  model: OrbitModel,
  geo: Geo = NATIVE_GEO,
  met: Metrics = { fs: 22, w: (t) => t.length * 13 },
  doneWindow: DoneWindow = DONE_WINDOW,
): OrbitLayout {
  const idx = indexOrbit(model);
  const at = new Map<string, Pt>();
  const asOf = model.asOf;

  const repos: RepoPlace[] = model.repos.map((repo, i) => {
    const angle = repoAngle(i, model.repos.length);
    const place = { repo, angle, at: ring(angle, RIM_R, geo) };
    at.set(repo.id, place.at);
    return place;
  });

  // LOOK320: the pie, by machine: each system's machines side by side, each machine's slice as wide as its runner slots
  // (at least one share), so every runner sub-wedge is the same width. The slices fill the circle less the gutter.
  const order = model.systems.flatMap((s) =>
    s.machines.map((id) => idx.machine.get(id)).filter((m): m is OrbitMachine => !!m),
  );
  const weight = (m: OrbitMachine) => Math.max(1, m.slots.length);
  const total = order.reduce((a, m) => a + weight(m), 0) || 1;
  const share = (360 - GUTTER) / total;
  const slice = new Map<string, { from: number; to: number }>();
  let start = GUTTER / 2;
  for (const m of order) {
    const span = weight(m) * share;
    slice.set(m.id, { from: start, to: start + span });
    start += span;
  }

  // the pool and the repositories are kept clear by every mark
  const fixed: Rect[] = [
    box(geo.cx, geo.cy, 56, 27),
    ...repos.map((r) => box(r.at.x, r.at.y, 19)),
  ];

  // the machines' marks: the first place in their slice of the pie where box, name and bar touch nothing and stay inside
  // the pie (between PIE_IN and RUN_IN)
  const machines: MachinePlace[] = [];
  const taken: Rect[] = [];
  const insidePie = (r: Rect): number => {
    let over = 0;
    const xs = [r.x0, (r.x0 + r.x1) / 2, r.x1];
    const ys = [r.y0, (r.y0 + r.y1) / 2, r.y1];
    for (const x of xs)
      for (const y of ys) {
        const d = Math.hypot((x - geo.cx) / geo.sx, (y - geo.cy) / geo.sy);
        over += Math.max(0, PIE_IN + 3 - d) + Math.max(0, d - (RUN_IN - 3));
      }
    return over;
  };
  for (const machine of order) {
    const sl = slice.get(machine.id) ?? { from: 0, to: 0 };
    const mid = (sl.from + sl.to) / 2;
    const half = Math.max(0, (sl.to - sl.from) / 2 - 3);
    let best = { angle: mid, pt: ring(mid, 150, geo), cost: Infinity };
    const offs = [0];
    for (let d = 2; d <= half; d += 2) offs.push(d, -d);
    for (const d of offs) {
      const angle = mid + d;
      const want = 148 + 22 * Math.cos((angle * Math.PI) / 180);
      for (let r = 112; r <= 186; r += 4) {
        const pt = ring(angle, r, geo);
        const rects = machineRects(pt, machine.name, met);
        let cost = Math.abs(d) * 0.01 + Math.abs(r - want) * 0.01;
        for (const q of rects) {
          cost += insidePie(q) * 40;
          for (const o of fixed) cost += area(q, o);
          for (const o of taken) cost += area(q, o) * 2;
          if (geo.w) {
            cost += Math.max(0, 4 - q.x0) * 400 + Math.max(0, q.x1 - (geo.w - 4)) * 400;
            cost += Math.max(0, 4 - q.y0) * 400 + Math.max(0, q.y1 - (geo.h - 4)) * 400;
          }
        }
        if (cost < best.cost) best = { angle, pt, cost };
      }
    }
    taken.push(...machineRects(best.pt, machine.name, met));
    at.set(machine.id, best.pt);
    const n = Math.max(1, machine.slots.length);
    const w = (sl.to - sl.from) / n;
    const slots: SlotPlace[] = machine.slots.map((slot, k) => {
      const from = sl.from + k * w;
      const angle = from + w / 2;
      const place = { slot, angle, from, to: from + w, at: ring(angle, RUN_R, geo) };
      at.set(slot.id, place.at);
      return place;
    });
    machines.push({ machine, angle: best.angle, at: best.pt, from: sl.from, to: sl.to, slots });
  }

  const sectors: SectorPlace[] = model.systems.map((system) => {
    const ss = system.machines.map((id) => slice.get(id)).filter((s): s is { from: number; to: number } => !!s);
    const from = Math.min(...ss.map((s) => s.from));
    const to = Math.max(...ss.map((s) => s.to));
    return { system, from, to, mid: (from + to) / 2 };
  });

  // the waiting jobs sit on the rings of their steps, in the lane of their repository, leaning toward their machine
  const tokens: TokenPlace[] = [];
  const starting = new Map<string, string>();
  const repoPlace = new Map(repos.map((r) => [r.repo.id, r]));
  const machineAngle = new Map(machines.map((m) => [m.machine.id, (m.from + m.to) / 2]));
  for (const j of model.jobs) {
    if (!j.running && j.gate) {
      const rp = repoPlace.get(j.repoId);
      if (!rp) continue;
      const lane = laneAngle(rp, repos.length, Math.max(0, rp.repo.waiting.indexOf(j.id)), rp.repo.waiting.length);
      const toward = j.machineId ? machineAngle.get(j.machineId) : undefined;
      let pt = ring(leanAngle(lane, toward, j.gate), GATE_R[j.gate], geo);
      let slotId: string | undefined;
      if (j.gate === 7) {
        // step 7, Starting: at the outer lip of the free runner slot it will run in (its machine's first free one), or of
        // its machine's wedge when no slot is free yet
        const mp = j.machineId ? machines.find((m) => m.machine.id === j.machineId) : undefined;
        const free = mp?.slots.find((s) => !s.slot.job && !starting.has(s.slot.id));
        if (free) starting.set(free.slot.id, j.id);
        slotId = free?.slot.id;
        const a = free ? free.angle : mp ? (mp.from + mp.to) / 2 : leanAngle(lane, toward, 7);
        pt = ring(a, RUN_OUT, geo);
      }
      const queued = msOf(j.queuedAt);
      const stuck = needsOwner(j.gate) ||(queued !== null && asOf - queued > STUCK_AFTER_S * 1000);
      at.set(j.id, pt);
      tokens.push({ job: j, at: pt, docked: false, lane, toward, stuck, slotId });
    }
  }
  for (const j of model.jobs) {
    if (!j.running) continue;
    const m = j.machineId ? idx.machine.get(j.machineId) : undefined;
    const slot = m?.slots.find((s) => s.job === j.id);
    const pt = slot ? at.get(slot.id) : undefined;
    if (pt) tokens.push({ job: j, at: pt, docked: true });
  }

  // LOOK320: the DONE ring: per machine, its newest finished jobs (still within their window) in two rows of marks inside
  // the machine's slice, newest outside; a failed job stays longer
  const done: DonePlace[] = [];
  const byMachine = new Map<string, { job: OrbitJob; ended: number }[]>();
  for (const j of model.done ?? []) {
    const ended = msOf(j.endedAt);
    if (ended === null || !j.machineId || !slice.has(j.machineId)) continue;
    if (ended > asOf || asOf - ended >= doneWindowOf(j, doneWindow)) continue;
    byMachine.set(j.machineId, [...(byMachine.get(j.machineId) ?? []), { job: j, ended }]);
  }
  for (const [mid, list] of byMachine) {
    const sl = slice.get(mid);
    if (!sl) continue;
    list.sort((a, b) => b.ended - a.ended);
    let k = 0;
    for (const r of DONE_ROWS) {
      const from = sl.from + 3;
      const to = sl.to - 3;
      const arc = ((Math.max(0, to - from) * Math.PI) / 180) * r;
      const fit = Math.max(1, Math.floor(arc / 12));
      for (let i = 0; i < fit && k < list.length; i++, k++) {
        const e = list[k];
        if (!e) break;
        const angle = from + ((i + 0.5) / fit) * (to - from);
        done.push({ job: e.job, at: ring(angle, r, geo), angle, machineId: mid, ended: e.ended });
      }
    }
  }
  return { geo, repos, sectors, machines, tokens, done, starting, at };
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
    ...layout.tokens.filter((t) => !t.docked).map((t) => box(t.at.x, t.at.y, 14)),
    ...layout.machines.flatMap((m) => machineRects(m.at, m.machine.name, met)),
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
    // LOOK320: one line, small, in the pie (between PIE_IN and RUN_IN), where it touches no machine
    const wmax = met.w(s.system.name) * 0.85;
    const span = s.to - s.from;
    let best: { p: Pt; cost: number; rect: Rect } | null = null;
    outer: for (const r of [184, 112, 172, 124, 160, 136, 148]) {
      for (const f of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9, 0.42, 0.58, 0.28, 0.72]) {
        const p = ring(s.from + span * f, r, g);
        const rect = { x0: p.x - wmax / 2, y0: p.y - fs * 0.8, x1: p.x + wmax / 2, y1: p.y + 3 };
        let cost = outside(rect) * 100;
        for (const [x, y] of [[rect.x0, rect.y0], [rect.x1, rect.y0], [rect.x0, rect.y1], [rect.x1, rect.y1]] as const) {
          const d = Math.hypot((x - g.cx) / g.sx, (y - g.cy) / g.sy);
          cost += (Math.max(0, PIE_IN + 2 - d) + Math.max(0, d - (RUN_IN - 2))) * 20;
          const a = (((Math.atan2(x - g.cx, g.cy - y) * 180) / Math.PI) + 360) % 360;
          cost += (Math.max(0, s.from - a) + Math.max(0, a - s.to)) * 20;
        }
        for (const o of [...obstacles, ...placed]) cost += area(rect, o);
        if (!best || cost < best.cost) best = { p, cost, rect };
        if (cost < 1) break outer;
      }
    }
    // a name with no free place is left out (the machines of the slice name it), so no label covers a node
    if (best && best.cost < 4) {
      placed.push(best.rect);
      sys.set(s.system.id, best.p);
    }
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
