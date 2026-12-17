// LOOK315 (owner decision D546, 11 Dec), LOOK319 (D555, D556), LOOK320 (owner 11 Dec): the pure facts of the Radar's motion,
// drawn like an air-traffic screen. Distance from the centre is progress: a job enters at its repository, walks inward ring by
// ring through the seven steps of the WAITING band, swings along a spiral from its repository's angle to its runner's
// sub-wedge in the RUNNING band when a runner takes it, drifts inward there as it runs, and drops to the DONE ring at the core
// when it ends. Three switches: trails (the moves and their fading tracks), progress rings on busy runners, and a sweep that
// lights each blip as it passes and flashes, once, a job that moved to a new ring since the last pass. Every position is a
// function of the clock (`now`, the demo clock on this page) and of the job's own times, or of a change the page itself saw
// (a job that moved from one ring to the next), so a page held at one second (`?pause=1`) draws the same picture every time.
import {
  GATE_R,
  RIM_R,
  leanAngle,
  polarOf,
  ring,
  type GateId,
  type Geo,
  type OrbitJob,
  type Pt,
  type RepoPlace,
} from './orbitData';

/** The three kinds of motion, each with its own switch in the Radar's control row. */
export interface MotionFlags {
  trails: boolean;
  progress: boolean;
  sweep: boolean;
  /** LOOK320: a soft wave from the centre out, brightening each step ring in turn. */
  pulse?: boolean | undefined;
}
export type MotionKind = keyof MotionFlags;
export const MOTION_KINDS: readonly MotionKind[] = ['trails', 'progress', 'sweep', 'pulse'];
export const NO_MOTION: MotionFlags = { trails: false, progress: false, sweep: false, pulse: false };
export const ALL_MOTION: MotionFlags = { trails: true, progress: true, sweep: true, pulse: true };

/** The lengths of the motion, in milliseconds of the page's clock; read from the `--ds-duration-*` tokens. */
export interface MotionTimes {
  /** A job moving from one place to the next. */
  travel: number;
  /** One turn of the sweep. */
  sweep: number;
  /** How long the track of a job that moved stays before it has faded away. */
  trail: number;
  /** How long a blip, a slot a job has just reached, or the flash of a job that moved a ring, takes to fade. */
  blip: number;
  /** LOOK320: how long a finished job stays in the DONE ring (passed or cancelled), and a failed one. Not zero under reduced
   * motion: there the mark stays steady for that time instead of fading. */
  done: number;
  doneFailed: number;
  /** LOOK320: one wave of the pulse, from the centre out to the rim. */
  pulse: number;
}

const ms = (v: string, fallback: number): number => {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return fallback;
  return /ms\s*$/.test(v) ? n : /s\s*$/.test(v) ? n * 1000 : n;
};

/** The motion's lengths from the tokens of an element (travel, sweep, trail and blip are 0 under reduced motion). */
export function readTimes(el: Element): MotionTimes {
  const cs = getComputedStyle(el);
  const get = (name: string, fb: number) => ms(cs.getPropertyValue(name).trim(), fb);
  return {
    travel: get('--ds-duration-travel', 5000),
    sweep: get('--ds-duration-sweep', 12000),
    trail: get('--ds-duration-trail', 20000),
    blip: get('--ds-duration-blip', 3000),
    done: get('--ds-duration-done', 180000),
    doneFailed: get('--ds-duration-done-failed', 600000),
    pulse: get('--ds-duration-pulse', 4000),
  };
}

export const ease = (x: number): number => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

/** The point at `f` (0 to 1) of the way along a path of points, by length. */
export function alongPath(path: readonly Pt[], f: number): Pt {
  const first = path[0] ?? { x: 0, y: 0 };
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as Pt;
    const b = path[i] as Pt;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    segs.push(d);
    total += d;
  }
  if (total === 0) return first;
  let at = Math.max(0, Math.min(1, f)) * total;
  for (let i = 0; i < segs.length; i++) {
    const d = segs[i] as number;
    if (at <= d || i === segs.length - 1) {
      const a = path[i] as Pt;
      const b = path[i + 1] as Pt;
      const k = d === 0 ? 1 : Math.min(1, at / d);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
    at -= d;
  }
  return first;
}

export const timeOf = (iso: string | undefined): number | null => {
  if (!iso) return null;
  const n = Date.parse(iso);
  return Number.isFinite(n) ? n : null;
};

/** LOOK320: a spiral from `a` to `b`: the distance from the centre changes evenly while the angle swings (eased), without
 * wrapping through the label gutter at the top. */
export function spiral(a: Pt, b: Pt, geo: Geo, steps = 24): Pt[] {
  const pa = polarOf(a, geo);
  const pb = polarOf(b, geo);
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const s = f * f * (3 - 2 * f);
    out.push(ring(pa.angle + (pb.angle - pa.angle) * s, pa.r + (pb.r - pa.r) * f, geo));
  }
  out[0] = a;
  out[out.length - 1] = b;
  return out;
}

/** The walk of a newly queued job: from its repository inward through each ring up to the ring of its step, at its lane
 * (leaning toward its machine as the steps go on). */
export function entryPath(
  repo: RepoPlace,
  lane: number,
  toward: number | undefined,
  gate: GateId,
  place: Pt,
  geo: Geo,
): Pt[] {
  const out: Pt[] = [repo.at];
  for (let g = 1; g < gate; g++) out.push(ring(leanAngle(lane, toward, g as GateId), GATE_R[g as GateId], geo));
  out.push(place);
  return out;
}

/** One move of a job: the path, when it started, and which kind of move it is. */
export interface Move {
  job: OrbitJob;
  /** `queue`: a newly queued job walking in from its repository. `step`: a waiting job moving to the next ring. `pick`: a job
   * a runner took, swinging from where it waited to its runner's sub-wedge. `done`: a job that ended, dropping from its
   * runner to the DONE ring. */
  phase: 'queue' | 'step' | 'pick' | 'done';
  path: Pt[];
  since: number;
}

export interface Flight {
  job: OrbitJob;
  phase: Move['phase'];
  /** How far along, 0 to 1 (eased). */
  at: number;
  pos: Pt;
  /** 1 for a waiting job's box; 0.55 when it docks in its runner (the size of a docked job). */
  scale: number;
}

/** Where a move is at `now`, or null when it is not under way. */
export function flightOf(m: Move, now: number, travel: number): Flight | null {
  if (travel <= 0) return null;
  const age = now - m.since;
  if (age < 0 || age >= travel) return null;
  const f = ease(age / travel);
  const scale = m.phase === 'pick' ? 1 - 0.45 * f : m.phase === 'done' ? 0.55 - 0.2 * f : 1;
  return { job: m.job, phase: m.phase, at: f, pos: alongPath(m.path, f), scale };
}

/** The progress of a running job against its usual length: 0 to 100, and whether it is past that length. */
export function progressOf(
  job: OrbitJob,
  now: number,
): { pct: number; over: boolean; secs: number; usual: number } | null {
  const since = timeOf(job.startedAt);
  if (!job.running || since === null || !job.typical || job.typical <= 0) return null;
  const secs = Math.max(0, (now - since) / 1000);
  return {
    pct: Math.min(100, (secs / job.typical) * 100),
    over: secs > job.typical,
    secs,
    usual: job.typical,
  };
}

/** The sweep's angle (degrees clockwise from the top) at `now`. */
export const sweepAngle = (now: number, period: number): number =>
  period <= 0 ? 0 : (((now / period) % 1) + 1) % 1 * 360;

/** The wedge behind the sweep line: a path from the centre out to the rim, `span` degrees wide, ending at `angle`. */
export function sweepWedge(angle: number, span: number, geo: Geo): string {
  const r = RIM_R - 22;
  const pts: string[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const p = ring(angle - span + (span * i) / steps, r, geo);
    pts.push(`L${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
  }
  return `M${geo.cx} ${geo.cy}${pts.join('')}Z`;
}

/** The angle (the sweep's own, in degrees) at which the sweep line passes a point of the drawing. */
export const angleOf = (p: Pt, geo: Geo): number =>
  (((Math.atan2((p.x - geo.cx) / geo.sx, (geo.cy - p.y) / geo.sy) * 180) / Math.PI) + 360) % 360;

/** The brightness of a blip at `angle`, 0 to 1: 1 as the sweep passes it, gone `fade` ms later (a quarter turn), so only the
 * blips near the sweep line are bright. */
export function blipLevel(now: number, angle: number, period: number, fade: number): number {
  if (period <= 0 || fade <= 0) return 1;
  const behind = ((((sweepAngle(now, period) - angle) % 360) + 360) % 360) / 360;
  return Math.max(0, 1 - (behind * period) / fade);
}

/** LOOK320: the first moment at or after `since` when the sweep crosses `angle`. */
export function nextPass(since: number, angle: number, period: number): number {
  if (period <= 0) return since;
  const ahead = (((angle - sweepAngle(since, period)) % 360) + 360) % 360;
  return since + (ahead / 360) * period;
}

/** LOOK320: the flash of a job that moved to a new ring: 1 when the sweep first passes it after the move began, fading to 0
 * over `fade` ms; null before that pass and after the fade (so it flashes once). */
export function advanceFlash(
  now: number,
  since: number,
  angle: number,
  period: number,
  fade: number,
): number | null {
  if (period <= 0 || fade <= 0) return null;
  const at = nextPass(since, angle, period);
  const age = now - at;
  if (age < 0 || age >= fade) return null;
  return Math.round((1 - age / fade) * 1000) / 1000;
}

/** LOOK320: how bright a finished job's mark is: 1 as it lands, fading over its window; null once gone. Steady (0.8) when
 * nothing fades (reduced motion). */
export function doneLevel(now: number, ended: number, window: number, fades: boolean): number | null {
  const age = now - ended;
  if (age < 0 || age >= window) return null;
  if (!fades) return 0.8;
  return Math.round(Math.max(0.12, 1 - age / window) * 1000) / 1000;
}

/** LOOK320: the pulse: a soft wave that leaves the centre every `period` ms and reaches the rim at the end of it. How bright
 * a ring at distance `r` is, 0 to 1: a bell round the wave front, `width` units wide, eased in and out. */
export function pulseLevel(now: number, r: number, period: number, rim: number, width = 34): number {
  if (period <= 0) return 0;
  const front = ((((now / period) % 1) + 1) % 1) * rim;
  const d = (r - front) / width;
  return Math.round(Math.exp(-d * d) * 1000) / 1000;
}

export interface TrailPoint {
  pos: Pt;
  /** 1 when the job has just passed, 0 when the track has faded away. */
  opacity: number;
}

/** The ghost points a job leaves along its path: one for each tenth of its way it has passed, each fading over `trail` ms
 * from the moment the job passed it. Empty once the whole track has faded. */
export function trailOf(
  path: readonly Pt[],
  since: number,
  now: number,
  travel: number,
  trail: number,
  steps = 10,
): TrailPoint[] {
  const out: TrailPoint[] = [];
  if (travel <= 0 || trail <= 0) return out;
  for (let i = 1; i < steps; i++) {
    const g = i / steps;
    const passed = since + g * travel;
    if (passed > now) break;
    const age = now - passed;
    if (age >= trail) continue;
    out.push({ pos: alongPath(path, ease(g)), opacity: Math.round((1 - age / trail) * 1000) / 1000 });
  }
  return out;
}
