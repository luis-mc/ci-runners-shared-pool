// LOOK315 (owner decision D546, 11 Dec), LOOK319 (D555, D556): the pure facts of the Radar's motion, drawn like an air-traffic
// screen. Three kinds, each its own switch: trails (each job is a blip that moves inward from its repository through the queue
// rings to its place, leaving a fading track of its last positions), a progress ring on busy runners, and a sweep that lights
// each blip as it passes, the blip fading over one turn until lit again. Every position is a function of the
// clock (`now`, the demo clock on this page) and of the job's own times, so a page held at one second (`?pause=1`) draws
// the same picture every time and the motion needs no history.
import { RIM_R, ring, tokenAt, type Geo, type OrbitJob, type Pt, type RepoPlace } from './orbitData';

/** The four kinds of motion, each with its own switch in the Radar's control row. */
export interface MotionFlags {
  trails: boolean;
  progress: boolean;
  sweep: boolean;
}
export type MotionKind = keyof MotionFlags;
export const MOTION_KINDS: readonly MotionKind[] = ['trails', 'progress', 'sweep'];
export const NO_MOTION: MotionFlags = { trails: false, progress: false, sweep: false };
export const ALL_MOTION: MotionFlags = { trails: true, progress: true, sweep: true };

/** The lengths of the motion, in milliseconds of the page's clock; read from the `--ds-duration-*` tokens. */
export interface MotionTimes {
  /** A job moving from its repository to its place. */
  travel: number;
  /** One turn of the sweep. */
  sweep: number;
  /** How long the track of a job that moved stays before it has faded away. */
  trail: number;
  /** How long a blip, or a slot a job has just reached, takes to fade after the sweep passes it. */
  blip: number;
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
    trail: get('--ds-duration-trail', 20000),
    blip: get('--ds-duration-blip', 3000),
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

/** The path a job moves along. A job that was just queued comes in from its repository to its gate ring. A job a runner took
 * moves on from where it waited (`from`, the place the map last drew it at; else the last queue ring, the one before the
 * slot) into its slot, so the hand-off is one continuous move and the job never vanishes. */
export function pathOf(
  job: OrbitJob,
  repo: RepoPlace | undefined,
  repoCount: number,
  place: Pt | undefined,
  geo: Geo,
  from?: Pt | undefined,
): Pt[] | null {
  if (!repo || !place) return null;
  return job.running ? [from ?? tokenAt(repo, repoCount, 0, 1, 6, geo), place] : [repo.at, place];
}

/** When the job last changed state (queued, or taken by a runner), in ms; null when not known. */
export const sinceOf = (job: OrbitJob): number | null =>
  time(job.running ? job.startedAt : job.queuedAt);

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
  from?: Pt | undefined,
): Flight | null {
  const path = pathOf(job, repo, repoCount, place, geo, from);
  if (!path || !repo || !place || travel <= 0) return null;
  const since = sinceOf(job);
  if (since === null) return null;
  const age = now - since;
  if (age < 0 || age >= travel) return null;
  const f = ease(age / travel);
  if (job.running) {
    return {
      job,
      phase: 'pick',
      at: f,
      pos: alongPath(path, f),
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

/** The brightness of a blip at `angle`, 0 to 1: 1 as the sweep passes it, gone `fade` ms later (a quarter turn), so only the
 * blips near the sweep line are bright. */
export function blipLevel(now: number, angle: number, period: number, fade: number): number {
  if (period <= 0 || fade <= 0) return 1;
  const behind = ((((sweepAngle(now, period) - angle) % 360) + 360) % 360) / 360;
  return Math.max(0, 1 - (behind * period) / fade);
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
