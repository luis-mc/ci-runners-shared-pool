// LOOK315 (owner decision D546, 11 Dec): the pure facts of the Radar's motion. Four kinds, each its own switch: jobs travel
// inward (from their repository through the queue rings to their place), a progress ring on busy runners, dots that flow
// along the link of a running job, and a sweep that flashes the nodes that changed. Every position is a function of the
// clock (`now`, the demo clock on this page) and of the job's own times, so a page held at one second (`?pause=1`) draws
// the same picture every time and the motion needs no history.
import { RIM_R, ring, tokenAt, type Geo, type OrbitJob, type Pt, type RepoPlace } from './orbitData';

/** The four kinds of motion, each with its own switch in the Radar's control row. */
export interface MotionFlags {
  travel: boolean;
  progress: boolean;
  flow: boolean;
  sweep: boolean;
}
export type MotionKind = keyof MotionFlags;
export const MOTION_KINDS: readonly MotionKind[] = ['travel', 'progress', 'flow', 'sweep'];
export const NO_MOTION: MotionFlags = { travel: false, progress: false, flow: false, sweep: false };
export const ALL_MOTION: MotionFlags = { travel: true, progress: true, flow: true, sweep: true };

/** The lengths of the motion, in milliseconds of the page's clock; read from the `--ds-duration-*` tokens. */
export interface MotionTimes {
  /** A job moving from its repository to its place. */
  travel: number;
  /** One turn of the sweep. */
  sweep: number;
  /** A dot along a link, end to end. */
  flow: number;
  /** The flash of a changed node. */
  flash: number;
}

const ms = (v: string, fallback: number): number => {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return fallback;
  return /ms\s*$/.test(v) ? n : /s\s*$/.test(v) ? n * 1000 : n;
};

/** The motion's lengths from the tokens of an element (0 under reduced motion: the tokens are 0 there). */
export function readTimes(el: Element): MotionTimes {
  const cs = getComputedStyle(el);
  const get = (name: string, fb: number) => ms(cs.getPropertyValue(name).trim(), fb);
  return {
    travel: get('--ds-duration-travel', 5000),
    sweep: get('--ds-duration-sweep', 12000),
    flow: get('--ds-duration-flow', 2400),
    flash: get('--ds-duration-flash', 1500),
  };
}

const ease = (x: number): number => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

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

const time = (iso: string | undefined): number | null => {
  if (!iso) return null;
  const n = Date.parse(iso);
  return Number.isFinite(n) ? n : null;
};

export interface Flight {
  job: OrbitJob;
  /** `queue`: a new waiting job moving from its repository to the ring of its gate. `pick`: a job a runner has taken,
   * moving from the innermost queue ring to its slot. */
  phase: 'queue' | 'pick';
  /** How far along, 0 to 1 (eased). */
  at: number;
  pos: Pt;
  /** 1 at the start, 0.55 when it docks in its slot (the size of a docked job). */
  scale: number;
}

/** Where a job in flight is, or null when it is not travelling (it is where its state puts it). A waiting job travels
 * for `travel` ms after it was queued; a running job travels for `travel` ms after it started. */
export function flightOf(
  job: OrbitJob,
  repo: RepoPlace | undefined,
  repoCount: number,
  place: Pt | undefined,
  geo: Geo,
  now: number,
  travel: number,
): Flight | null {
  if (!repo || !place || travel <= 0) return null;
  const since = time(job.running ? job.startedAt : job.queuedAt);
  if (since === null) return null;
  const age = now - since;
  if (age < 0 || age >= travel) return null;
  const f = ease(age / travel);
  if (job.running) {
    const innermost = tokenAt(repo, repoCount, 0, 1, 7, geo);
    return {
      job,
      phase: 'pick',
      at: f,
      pos: alongPath([repo.at, innermost, place], f),
      scale: 1 - 0.45 * f,
    };
  }
  return { job, phase: 'queue', at: f, pos: alongPath([repo.at, place], f), scale: 1 };
}

/** The progress of a running job against its usual length: 0 to 100, and whether it is past that length. */
export function progressOf(
  job: OrbitJob,
  now: number,
): { pct: number; over: boolean; secs: number; usual: number } | null {
  const since = time(job.startedAt);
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

/** Whether the node at `angle` that changed at `changedAt` is flashing at `now`: it flashes once, for `flash` ms, when the
 * sweep first crosses it after the change. Returns the time of that crossing (a key for one flash), or null. */
export function flashOf(
  changedAt: number,
  angle: number,
  now: number,
  period: number,
  flash: number,
): number | null {
  if (period <= 0 || flash <= 0 || now < changedAt) return null;
  const phase = angle / 360;
  const k = Math.ceil(changedAt / period - phase);
  const crossing = (k + phase) * period;
  return now >= crossing && now < crossing + flash ? crossing : null;
}

/** The latest change of a job a node shows: it was queued, or a runner took it. */
export const changedAtOf = (job: OrbitJob): number | null =>
  time(job.running ? job.startedAt : job.queuedAt);
