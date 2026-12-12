// LOOK315 (owner decision D546, 11 Dec), LOOK319 (D555, D556), LOOK320 (owner 11 Dec): the motion layer of the Radar's orbit
// map. Distance from the centre is progress and angle is where: a job walks in from its repository through the seven step
// rings, swings along a spiral to its runner's sub-wedge when a runner takes it (its track shows it leave its repository and
// join that machine's cluster), drifts inward there as it runs, and drops to the DONE ring when it ends, where its result mark
// fades over a few minutes (a failed one stays longer). Three switches, all on by default: Trails (the moves and their
// fading tracks), Progress rings on busy runners, and a Sweep that lights each blip as it passes and flashes, once, a job that
// moved to a new ring since the last pass.
// One animation-frame loop moves everything, from the page's clock (`Date.now()` is the demo clock here, so `?pause=1` holds
// the picture still). Under `prefers-reduced-motion: reduce` only still states are drawn: no travel, no sweep, no flash, no
// fading; a track is one still line, a done mark is steady, the progress ring keeps its value (once a second).
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  GATE_R,
  RIM_R,
  RING_GATES,
  needsOwner,
  RUN_IN,
  RUN_OUT,
  RUN_R,
  describeNode,
  dockRoom,
  indexOrbit,
  leanAngle,
  ring,
  wedgePath,
  type GateId,
  type OrbitJob,
  type OrbitLayout,
  type OrbitModel,
  type Pt,
  type SlotPlace,
} from './orbitData';
import {
  advanceFlash,
  angleOf,
  blipLevel,
  doneLevel,
  entryPath,
  flightOf,
  progressOf,
  pulseLevel,
  readTimes,
  spiral,
  sweepAngle,
  sweepWedge,
  timeOf,
  trailOf,
  type Flight,
  type MotionFlags,
  type MotionTimes,
  type Move,
} from './motionFacts';
import { WORDS } from './overviewWords';

/** LOOK320: a finished job's mark by its result, so the result reads without colour: a filled square passed, a cross failed
 * (or timed out), an open square was cancelled or skipped. */
const shapeOf = (result: string): 'ok' | 'fail' | 'off' =>
  result === 'success'
    ? 'ok'
    : result === 'failure' || result === 'timed_out'
      ? 'fail'
      : 'off';

const DEFAULT_TIMES: MotionTimes = {
  travel: 5000,
  sweep: 12000,
  trail: 20000,
  blip: 3000,
  done: 180000,
  doneFailed: 600000,
  pulse: 4000,
};
/** The width of the trail behind the sweep line, in degrees. */
const SWEEP_TRAIL = 36;
/** The radius of the progress ring round a running job. */
const ARC_R = 13;
/** The blip's ring round a job's box. */
const BLIP_R = 17;
/** A blip never goes fully dark: a job the sweep passed a turn ago is still there. */
const BLIP_FLOOR = 0.12;
/** A blip with no sweep to light it (reduced motion): steady. */
const BLIP_STEADY = 0.6;
/** Half the side of a finished job's mark in the DONE ring. */
const DONE_HALF = 4.5;

function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(query).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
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

function OrbitMotionView({
  model,
  layout,
  flags,
  frozenAt,
  dimmed,
  svg,
}: OrbitMotionProps) {
  const reduced = useReducedMotion();
  const [times, setTimes] = useState<MotionTimes>(DEFAULT_TIMES);
  useLayoutEffect(() => {
    if (svg.current) setTimes(readTimes(svg.current));
  }, [svg, reduced]);

  // Motion that moves between data changes needs a frame loop; a still ring or a done mark needs the clock once a second.
  const animating = !reduced && (flags.trails || flags.sweep);
  const any = animating || flags.progress || layout.done.length > 0;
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
  const repoAt = useMemo(
    () => new Map(layout.repos.map((r) => [r.repo.id, r])),
    [layout.repos],
  );
  const slotOf = useMemo(() => {
    const out = new Map<string, SlotPlace>();
    for (const m of layout.machines)
      for (const s of m.slots) if (s.slot.job) out.set(s.slot.job, s);
    return out;
  }, [layout.machines]);

  // What the page has seen: where each waiting job last stood and on which ring, and where each running job last was. A job
  // that moved to the next ring moves on from where it stood; a job a runner takes swings on from where it waited; a job
  // that ends drops from where it ran.
  const waited = useRef(new Map<string, Pt>());
  const ringOf = useRef(new Map<string, GateId>());
  const advanced = useRef(new Map<string, { gate: GateId; from: Pt; since: number }>());
  const ran = useRef(new Map<string, Pt>());
  useMemo(() => {
    const clock = frozenAt ?? Date.now();
    for (const t of layout.tokens) {
      if (t.docked || !t.job.gate) continue;
      const before = ringOf.current.get(t.job.id);
      const from = waited.current.get(t.job.id);
      if (before !== undefined && before !== t.job.gate && from)
        advanced.current.set(t.job.id, { gate: t.job.gate, from, since: clock });
      ringOf.current.set(t.job.id, t.job.gate);
    }
    // frozenAt is read, not watched: a change is stamped when the page first sees it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout.tokens]);
  useEffect(() => {
    for (const t of layout.tokens) {
      if (t.docked) ran.current.set(t.job.id, t.at);
      else waited.current.set(t.job.id, t.at);
    }
  }, [layout.tokens]);

  // Every move of the picture, with the time it began.
  const moves = useMemo(() => {
    const out = new Map<string, Move>();
    for (const t of layout.tokens) {
      const rp = repoAt.get(t.job.repoId);
      if (!t.docked && t.job.gate) {
        const adv = advanced.current.get(t.job.id);
        if (adv && adv.gate === t.job.gate) {
          out.set(t.job.id, {
            job: t.job,
            phase: 'step',
            path: spiral(adv.from, t.at, geo, 8),
            since: adv.since,
          });
          continue;
        }
        const q = timeOf(t.job.queuedAt);
        if (q !== null && rp && t.lane !== undefined)
          out.set(t.job.id, {
            job: t.job,
            phase: 'queue',
            path: entryPath(rp, t.lane, t.toward, t.job.gate, t.at, geo),
            since: q,
          });
      } else if (t.docked) {
        const s = timeOf(t.job.startedAt);
        if (s === null || !rp) continue;
        const slot = slotOf.get(t.job.id);
        const from =
          waited.current.get(t.job.id) ??
          ring(leanAngle(rp.angle, slot?.angle, 7), GATE_R[7], geo);
        out.set(t.job.id, {
          job: t.job,
          phase: 'pick',
          path: spiral(from, t.at, geo),
          since: s,
        });
      }
    }
    for (const d of layout.done) {
      const from = ran.current.get(d.job.id) ?? ring(d.angle, RUN_R, geo);
      out.set(d.job.id, {
        job: d.job,
        phase: 'done',
        path: spiral(from, d.at, geo, 12),
        since: d.ended,
      });
    }
    return out;
  }, [layout.tokens, layout.done, repoAt, slotOf, geo]);

  const travelOn = flags.trails && !reduced && times.travel > 0;
  const flights = new Map<string, Flight>();
  if (travelOn)
    for (const m of moves.values()) {
      const f = flightOf(m, now, times.travel);
      if (f) flights.set(m.job.id, f);
    }

  // A job in flight is drawn here, so the token the map draws for it where its state puts it is hidden meanwhile.
  const flyingKey = [...flights.keys()]
    .filter((id) => moves.get(id)?.phase !== 'done')
    .sort()
    .join('|');
  useEffect(() => {
    const el = svg.current;
    if (!el) return undefined;
    const mark = (on: boolean) => {
      for (const id of flyingKey ? flyingKey.split('|') : [])
        el.querySelector(`[data-jid="${CSS.escape(id)}"]`)?.toggleAttribute(
          'data-flight',
          on,
        );
    };
    mark(true);
    return () => mark(false);
  }, [flyingKey, svg]);

  const running = layout.tokens.filter((t) => t.docked);
  const sweepOn = flags.sweep && !reduced && times.sweep > 0;
  const angle = sweepAngle(now, times.sweep);
  const tip = ring(angle, RIM_R - 22, geo);
  const trailMs = times.trail > 0 ? times.trail : DEFAULT_TIMES.trail;

  // The track of every job that moved lately: ghost points that fade (reduced motion: one still faint line).
  const trails = flags.trails
    ? [...moves.values()].flatMap((m) => {
        if (now < m.since || now - m.since >= trailMs + times.travel) return [];
        const points = reduced
          ? []
          : trailOf(m.path, m.since, now, times.travel, trailMs);
        if (!reduced && points.length === 0) return [];
        return [{ move: m, points }];
      })
    : [];

  // LOOK320: the DONE ring round the pool: a mark per finished job in the slice of the machine it ran on, shaped by its result
  // (a filled square passed, a cross failed, an open square cancelled) as well as coloured, named for screen readers and
  // with a tooltip, fading over its window (steady under reduced motion)
  const idx = indexOrbit(model);
  const shownDone = layout.done.flatMap((d) => {
    const window = d.job.tone === 'problem' ? times.doneFailed : times.done;
    const level = doneLevel(now, d.ended, window, !reduced);
    return level === null ? [] : [{ d, level }];
  });
  const agoOf = (ended: number) => {
    const min = Math.floor(Math.max(0, now - ended) / 60000);
    return min < 1 ? WORDS.done.justNow : WORDS.done.minAgo(min);
  };
  const doneRing = (
    <g
      className="rdr-done-ring"
      role="list"
      aria-label={WORDS.done.list(shownDone.length)}
    >
      {shownDone.map(({ d, level }) => {
        const f = flights.get(d.job.id);
        const at = f?.pos ?? d.at;
        const result = d.job.reason ?? 'success';
        const label = WORDS.done.mark(
          d.job.name,
          d.job.repository.replace(/^[^/]+\//, ''),
          WORDS.done.result[result] ?? result,
          agoOf(d.ended),
          idx.machine.get(d.machineId)?.name ?? '',
        );
        return (
          <g
            key={d.job.id}
            className="rdr-done"
            role="listitem"
            aria-label={label}
            data-job={d.job.id}
            data-machine={d.machineId}
            data-result={result}
            data-shape={shapeOf(result)}
            data-tone={d.job.tone}
            data-flight={f ? 'true' : undefined}
            data-dim={dimmed(d.job) ? 'true' : undefined}
            transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})`}
            opacity={level.toFixed(3)}
          >
            <title>{label}</title>
            <rect
              className="rdr-done__hit"
              x={-DONE_HALF - 2}
              y={-DONE_HALF - 2}
              width={DONE_HALF * 2 + 4}
              height={DONE_HALF * 2 + 4}
            />
            {shapeOf(result) === 'fail' ? (
              <path
                className="rdr-done__mark"
                d={`M${-DONE_HALF} ${-DONE_HALF}L${DONE_HALF} ${DONE_HALF}M${DONE_HALF} ${-DONE_HALF}L${-DONE_HALF} ${DONE_HALF}`}
              />
            ) : (
              <rect
                className="rdr-done__mark"
                x={-DONE_HALF}
                y={-DONE_HALF}
                width={DONE_HALF * 2}
                height={DONE_HALF * 2}
              />
            )}
          </g>
        );
      })}
    </g>
  );

  return (
    <>
      {doneRing}
      <g className="rdr-motion" aria-hidden="true">
        {sweepOn ? (
          <g className="rdr-sweep" data-angle={angle.toFixed(1)}>
            <path className="rdr-sweep__trail" d={sweepWedge(angle, SWEEP_TRAIL, geo)} />
            <line
              className="rdr-sweep__line"
              x1={geo.cx}
              y1={geo.cy}
              x2={tip.x}
              y2={tip.y}
            />
          </g>
        ) : null}

        {flags.trails && !reduced
          ? running.map((t) => {
              const since = timeOf(t.job.startedAt);
              const lit = since === null ? -1 : now - since - times.travel;
              const slot = slotOf.get(t.job.id);
              if (!slot || lit < 0 || lit >= times.blip) return null;
              return (
                <path
                  key={t.job.id}
                  className="rdr-slot-lit"
                  data-job={t.job.id}
                  d={wedgePath(
                    slot.from + 0.6,
                    slot.to - 0.6,
                    RUN_IN + 2,
                    RUN_OUT - 2,
                    geo,
                  )}
                  opacity={(1 - lit / times.blip).toFixed(3)}
                />
              );
            })
          : null}

        {trails.map(({ move, points }) => (
          <g
            key={move.job.id}
            className="rdr-trail"
            data-job={move.job.id}
            data-phase={move.phase}
            data-dim={dimmed(move.job) ? 'true' : undefined}
          >
            {reduced ? (
              <polyline
                className="rdr-trail__line"
                points={move.path
                  .map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`)
                  .join(' ')}
              />
            ) : (
              points.map((q, i) => (
                <circle
                  key={i}
                  className="rdr-trail__pt"
                  cx={q.pos.x.toFixed(1)}
                  cy={q.pos.y.toFixed(1)}
                  r={3}
                  opacity={q.opacity}
                />
              ))
            )}
          </g>
        ))}

        {/* LOOK320 (owner 11 Dec): a job the sweep lights shows its dotted line to its own repository, fading with its glow */}
        {sweepOn ? (
          <g className="rdr-sweep-links">
            {layout.tokens.map((t) => {
              const repo = repoAt.get(t.job.repoId)?.at;
              if (!repo) return null;
              const at = flights.get(t.job.id)?.pos ?? t.at;
              const level = blipLevel(now, angleOf(at, geo), times.sweep, times.blip);
              if (level < 0.02) return null;
              return (
                <line
                  key={t.job.id}
                  data-job={t.job.id}
                  data-repo={t.job.repoId}
                  data-dim={dimmed(t.job) ? 'true' : undefined}
                  x1={repo.x.toFixed(1)}
                  y1={repo.y.toFixed(1)}
                  x2={at.x.toFixed(1)}
                  y2={at.y.toFixed(1)}
                  opacity={level.toFixed(3)}
                />
              );
            })}
          </g>
        ) : null}
        {flags.sweep
          ? layout.tokens.map((t) => {
              const at = flights.get(t.job.id)?.pos ?? t.at;
              const level = sweepOn
                ? blipLevel(now, angleOf(at, geo), times.sweep, times.blip)
                : null;
              const bright =
                level === null ? BLIP_STEADY : BLIP_FLOOR + (1 - BLIP_FLOOR) * level;
              return (
                <circle
                  key={t.job.id}
                  className="rdr-blip"
                  data-job={t.job.id}
                  data-bright={bright.toFixed(3)}
                  data-dim={dimmed(t.job) ? 'true' : undefined}
                  cx={at.x.toFixed(1)}
                  cy={at.y.toFixed(1)}
                  r={
                    t.docked && !flights.has(t.job.id)
                      ? Math.min(BLIP_R, dockRoom(geo))
                      : BLIP_R
                  }
                  opacity={bright.toFixed(3)}
                />
              );
            })
          : null}

        {/* LOOK320: a job that moved to a new ring flashes once, when the sweep first passes it after the move began */}
        {sweepOn
          ? layout.tokens.map((t) => {
              const m = moves.get(t.job.id);
              if (!m || (m.phase !== 'step' && m.phase !== 'queue')) return null;
              const level = advanceFlash(
                now,
                m.since,
                angleOf(t.at, geo),
                times.sweep,
                times.blip,
              );
              if (level === null) return null;
              const at = flights.get(t.job.id)?.pos ?? t.at;
              return (
                <circle
                  key={t.job.id}
                  className="rdr-advance"
                  data-job={t.job.id}
                  data-gate={t.job.gate ?? undefined}
                  cx={at.x.toFixed(1)}
                  cy={at.y.toFixed(1)}
                  r={BLIP_R + 4}
                  opacity={level.toFixed(3)}
                />
              );
            })
          : null}

        {flags.progress
          ? running.map((t) => {
              const p = progressOf(t.job, now);
              if (!p) return null;
              const pct = Math.round(p.pct * 10) / 10;
              const arcR = Math.min(ARC_R, dockRoom(geo) - 3);
              const at = flights.get(t.job.id)?.pos ?? t.at;
              const x = at.x.toFixed(1);
              const y = at.y.toFixed(1);
              return (
                <g
                  key={t.job.id}
                  className="rdr-arc"
                  data-job={t.job.id}
                  data-pct={pct}
                  data-over={p.over ? 'true' : undefined}
                  data-dim={dimmed(t.job) ? 'true' : undefined}
                >
                  <circle className="rdr-arc__track" cx={x} cy={y} r={arcR} />
                  <circle
                    className="rdr-arc__fill"
                    cx={x}
                    cy={y}
                    r={arcR}
                    pathLength={100}
                    strokeDasharray={`${pct} 100`}
                    transform={`rotate(-90 ${x} ${y})`}
                  />
                </g>
              );
            })
          : null}

        {[...flights.values()]
          .filter((f) => f.phase !== 'done')
          .map((f) => {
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
                <rect x="-13" y="-13" width="26" height="26" />
                <text y="5" textAnchor="middle" className="rdr-glyph">
                  {d?.glyph}
                </text>
              </g>
            );
          })}
      </g>
    </>
  );
}

export const OrbitMotion = memo(OrbitMotionView);

/** LOOK320 (owner 11 Dec): the pulse: at rest the step rings are thin and muted; a soft wave leaves the centre every
 * `--ds-duration-pulse` and brightens each ring in turn as it passes, in the ring's severity colour (yellow: jobs wait
 * there; red: they need you); a ring with no job is skipped (it keeps its time slot and stays muted). Off with its switch; none under reduced motion (the rings keep a soft tint instead); the
 * demo clock freezes it. */
function OrbitPulseView({
  model,
  geo,
  on,
  frozenAt,
  svg,
}: {
  model: OrbitModel;
  geo: OrbitLayout['geo'];
  on: boolean;
  frozenAt?: number | undefined;
  svg: RefObject<SVGSVGElement | null>;
}) {
  const reduced = useReducedMotion();
  const [period, setPeriod] = useState(DEFAULT_TIMES.pulse);
  useLayoutEffect(() => {
    if (svg.current) setPeriod(readTimes(svg.current).pulse);
  }, [svg, reduced]);
  const live = on && !reduced && period > 0;
  const [now, setNow] = useState(() => frozenAt ?? Date.now());
  useEffect(() => {
    if (frozenAt !== undefined) {
      setNow(frozenAt);
      return undefined;
    }
    if (!live) return undefined;
    let raf = 0;
    const step = () => {
      setNow(Date.now());
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [live, frozenAt]);
  if (!live) return null;
  return (
    <g className="rdr-pulse" aria-hidden="true">
      {RING_GATES.map((gid) => {
        const n = model.stops[gid].length;
        // an empty ring is skipped but keeps its time slot: the level still comes from the ring's radius, so the tempo and the cycle stay the same
        const level = n === 0 ? 0 : pulseLevel(now, GATE_R[gid], period, RIM_R);
        return (
          <circle
            key={gid}
            data-gate={gid}
            data-tone={n === 0 ? 'off' : needsOwner(gid) ? 'problem' : 'needs-you'}
            cx={geo.cx}
            cy={geo.cy}
            r={GATE_R[gid] * geo.sx}
            opacity={level.toFixed(3)}
          />
        );
      })}
    </g>
  );
}
export const OrbitPulse = memo(OrbitPulseView);
