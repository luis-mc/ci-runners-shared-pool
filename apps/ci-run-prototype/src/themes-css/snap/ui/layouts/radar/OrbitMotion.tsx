// LOOK315 (owner decision D546, 11 Dec): the motion layer of the Radar's orbit map. The Radar should show runs and their jobs
// being executed, so four kinds of motion are drawn over the map, each with its own switch in the page's control row and all
// on by default: jobs travel inward, a progress ring fills on each busy runner, dots flow along the link of a running job,
// and a sweep line turns and flashes the nodes that changed.
// One animation-frame loop moves everything, from the page's clock (`Date.now()` is the demo clock here, so `?pause=1` holds
// the picture still). No timer per dot. Under `prefers-reduced-motion: reduce` only still states are drawn: no travel, no
// flow, no sweep; the progress ring still shows its value, once a second.
import { memo, useEffect, useLayoutEffect, useMemo, useState, type RefObject } from 'react';
import {
  RIM_R,
  describeNode,
  ring,
  type OrbitJob,
  type OrbitLayout,
  type OrbitModel,
  type Pt,
} from './orbitData';
import {
  alongPath,
  angleOf,
  changedAtOf,
  flashOf,
  flightOf,
  progressOf,
  readTimes,
  sweepAngle,
  sweepWedge,
  type Flight,
  type MotionFlags,
  type MotionTimes,
} from './motionFacts';

const DEFAULT_TIMES: MotionTimes = { travel: 5000, sweep: 12000, flow: 2400, flash: 1500 };
/** How many dots stream along one link. */
const FLOW_DOTS = 3;
/** The width of the trail behind the sweep line, in degrees. */
const SWEEP_TRAIL = 36;
/** Half the side of the progress ring round a slot cell (the cell is 18 units wide). */
const ARC_HALF = 11;
const FLASH_HALF = 24;

function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export interface OrbitMotionProps {
  model: OrbitModel;
  layout: OrbitLayout;
  flags: MotionFlags;
  /** The clock a paused map holds (the Pause button of the workspace); left out, the page's clock. */
  frozenAt?: number | undefined;
  /** A job drawn dim (not on the lit route, or not at the chosen gate). */
  dimmed: (job: OrbitJob) => boolean;
  svg: RefObject<SVGSVGElement | null>;
}

function OrbitMotionView({ model, layout, flags, frozenAt, dimmed, svg }: OrbitMotionProps) {
  const reduced = useReducedMotion();
  const [times, setTimes] = useState<MotionTimes>(DEFAULT_TIMES);
  useLayoutEffect(() => {
    if (svg.current) setTimes(readTimes(svg.current));
  }, [svg, reduced]);

  // Motion that moves between data changes needs a frame loop; a still ring needs the clock once a second.
  const animating = !reduced && (flags.travel || flags.flow || flags.sweep);
  const any = animating || flags.progress;
  const [now, setNow] = useState(() => frozenAt ?? Date.now());
  useEffect(() => {
    if (frozenAt !== undefined) {
      setNow(frozenAt);
      return undefined;
    }
    if (!any) return undefined;
    let raf = 0;
    let last = -1;
    const step = () => {
      const n = Date.now();
      const key = animating ? n : Math.floor(n / 1000);
      if (key !== last) {
        last = key;
        setNow(n);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [any, animating, frozenAt]);

  const geo = layout.geo;
  const repoAt = useMemo(() => new Map(layout.repos.map((r) => [r.repo.id, r])), [layout.repos]);
  const slotOf = useMemo(() => {
    const out = new Map<string, string>();
    for (const m of layout.machines) for (const s of m.slots) if (s.slot.job) out.set(s.slot.job, s.slot.id);
    return out;
  }, [layout.machines]);

  const travelOn = flags.travel && !reduced && times.travel > 0;
  const flights = useMemo(() => {
    const out = new Map<string, Flight>();
    if (!travelOn) return out;
    for (const t of layout.tokens) {
      const f = flightOf(t.job, repoAt.get(t.job.repoId), layout.repos.length, t.at, geo, now, times.travel);
      if (f) out.set(t.job.id, f);
    }
    return out;
  }, [travelOn, layout.tokens, layout.repos.length, repoAt, geo, now, times.travel]);

  // A job in flight is drawn here, so the token the map draws for it where its state puts it is hidden meanwhile.
  const flyingKey = [...flights.keys()].sort().join('|');
  useEffect(() => {
    const el = svg.current;
    if (!el) return undefined;
    const mark = (on: boolean) => {
      for (const id of flyingKey ? flyingKey.split('|') : [])
        el.querySelector(`[data-jid="${CSS.escape(id)}"]`)?.toggleAttribute('data-flight', on);
    };
    mark(true);
    return () => mark(false);
  }, [flyingKey, svg]);

  const running = layout.tokens.filter((t) => t.docked);
  const sweepOn = flags.sweep && !reduced && times.sweep > 0;
  const angle = sweepAngle(now, times.sweep);
  const tip = ring(angle, RIM_R - 22, geo);

  const flashes: { key: string; node: string; at: Pt; crossing: number }[] = [];
  if (sweepOn) {
    for (const t of layout.tokens) {
      const changed = changedAtOf(t.job);
      if (changed === null) continue;
      const node = t.docked ? (slotOf.get(t.job.id) ?? t.job.id) : t.job.id;
      const crossing = flashOf(changed, angleOf(t.at, geo), now, times.sweep, times.flash);
      if (crossing !== null) flashes.push({ key: `${node}@${Math.round(crossing)}`, node, at: t.at, crossing: Math.round(crossing) });
    }
  }

  return (
    <g className="rdr-motion" aria-hidden="true">
      {sweepOn ? (
        <g className="rdr-sweep" data-angle={angle.toFixed(1)}>
          <path className="rdr-sweep__trail" d={sweepWedge(angle, SWEEP_TRAIL, geo)} />
          <line className="rdr-sweep__line" x1={geo.cx} y1={geo.cy} x2={tip.x} y2={tip.y} />
        </g>
      ) : null}

      {flags.flow && !reduced
        ? running.map((t) => {
            const from = repoAt.get(t.job.repoId)?.at;
            if (!from || flights.has(t.job.id)) return null;
            const phase = (t.job.jobId % 7) / 7;
            return (
              <g
                key={t.job.id}
                className="rdr-flow"
                data-job={t.job.id}
                data-dim={dimmed(t.job) ? 'true' : undefined}
              >
                <line className="rdr-flow__link" x1={from.x} y1={from.y} x2={t.at.x} y2={t.at.y} />
                {Array.from({ length: FLOW_DOTS }, (_, i) => {
                  const p = alongPath([from, t.at], (now / times.flow + phase + i / FLOW_DOTS) % 1);
                  return <circle key={i} className="rdr-flow__dot" cx={p.x} cy={p.y} r={3} />;
                })}
              </g>
            );
          })
        : null}

      {flags.progress
        ? running.map((t) => {
            const p = progressOf(t.job, now);
            if (!p) return null;
            const pct = Math.round(p.pct * 10) / 10;
            return (
              <g
                key={t.job.id}
                className="rdr-arc"
                data-job={t.job.id}
                data-pct={pct}
                data-over={p.over ? 'true' : undefined}
                data-dim={dimmed(t.job) ? 'true' : undefined}
              >
                <rect
                  className="rdr-arc__track"
                  x={t.at.x - ARC_HALF}
                  y={t.at.y - ARC_HALF}
                  width={ARC_HALF * 2}
                  height={ARC_HALF * 2}
                />
                <rect
                  className="rdr-arc__fill"
                  x={t.at.x - ARC_HALF}
                  y={t.at.y - ARC_HALF}
                  width={ARC_HALF * 2}
                  height={ARC_HALF * 2}
                  pathLength={100}
                  strokeDasharray={`${pct} 100`}
                />
              </g>
            );
          })
        : null}

      {[...flights.values()].map((f) => {
        const d = describeNode(model, f.job.id);
        return (
          <g
            key={f.job.id}
            className="rdr-fly"
            data-job={f.job.id}
            data-phase={f.phase}
            data-at={f.at.toFixed(3)}
            data-tone={f.job.tone}
            data-dim={dimmed(f.job) ? 'true' : undefined}
            transform={`translate(${f.pos.x.toFixed(1)} ${f.pos.y.toFixed(1)}) scale(${f.scale.toFixed(3)})`}
          >
            <rect x="-16" y="-16" width="32" height="32" />
            <text y="6" textAnchor="middle" className="rdr-glyph">
              {d?.glyph}
            </text>
          </g>
        );
      })}

      {flashes.map((f) => (
        <rect
          key={f.key}
          className="rdr-flash"
          data-for={f.node}
          data-crossing={f.crossing}
          x={f.at.x - FLASH_HALF}
          y={f.at.y - FLASH_HALF}
          width={FLASH_HALF * 2}
          height={FLASH_HALF * 2}
        />
      ))}
    </g>
  );
}

export const OrbitMotion = memo(OrbitMotionView);
