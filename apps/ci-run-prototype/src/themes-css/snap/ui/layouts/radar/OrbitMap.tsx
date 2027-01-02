// The orbit map of the Radar Overview (CRSP508, ported from the review prototype): the pool at the centre, systems as
// sectors, machines on a ring with their slots as cells, repositories on the rim. The seven gates are the seven rings:
// a waiting job sits on the ring of the gate that stops it, in the lane of its repository. Square geometry, text cells,
// no idle motion: a token moves only when the data moves it.
import {
  memo,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  DONE_EDGE_R,
  DONE_WINDOW,
  GATE_GLYPH,
  GATE_R,
  RING_GATES,
  NATIVE_GEO,
  DONE_IN,
  PIE_IN,
  RIM_R,
  RUN_IN,
  RUN_OUT,
  VIEW_ORBIT,
  WAIT_LABEL_R,
  arcLabelAt,
  arcPath,
  box,
  describeNode,
  dockRoom,
  layoutOrbit,
  machineRects,
  machineParts,
  loadLabel,
  smallScale,
  loadTip,
  needsOwner,
  placeLabels,
  reasonShort,
  repoEdge,
  ring,
  routeOf,
  wedgePath,
  type DoneWindow,
  type GateId,
  type Geo,
  type Metrics,
  type OrbitLayout,
  type OrbitModel,
} from './orbitData';
import { GATE_NAMES, WORDS } from './overviewWords';
import { OrbitMotion, OrbitPulse } from './OrbitMotion';
import { NO_MOTION, readTimes, type MotionFlags } from './motionFacts';

export interface OrbitMapProps {
  model: OrbitModel;
  layout: OrbitLayout;
  sel: string | null;
  onSelect: (id: string | null) => void;
  gate: GateId | null;
  /** The name at the centre, under the product name. */
  centre: string;
  product: string;
  /** A small number on a repository (the rank of a suggestion that acts on it), by repository node id. */
  marks?: ReadonlyMap<string, string> | undefined;
  /** The repository drawn lit (the row the pointer is on), by node id. */
  lit?: string | null | undefined;
  /** LOOK315: which of the four kinds of motion are drawn (travel, progress ring, flow, sweep); left out, none (the Overview). */
  motion?: MotionFlags | undefined;
  /** LOOK315: the time a paused map holds; left out, the page's clock. */
  frozenAt?: number | undefined;
  /** LOOK320: the step ring (and its step box) under the pointer or with the focus, and its setter; a press on a ring picks
   * that step as the step box does. */
  hotGate?: GateId | null | undefined;
  onHotGate?: ((g: GateId | null) => void) | undefined;
  onGate?: ((g: GateId | null) => void) | undefined;
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** LOOK279: the narrowest frame the drawing adapts to; narrower, the whole drawing scales with its text (legacy). */
const ADAPT_FROM = 700;

/** The drawing's geometry for a frame of `w` pixels: rings drawn across as far as the frame allows once the room the
 * repository names need is kept at each side; down at least as far (the page scrolls). Text and boxes keep their size. */
/** LOOK288: the most the drawing and its text grow past native size when the frame is larger (full screen). */
const MAX_GROW = 1.6;

/** How far the frame is larger than the native 1260 x 1000 drawing, from 1 up to MAX_GROW: the text grows with it. */
const growFor = (w: number, availH: number): number =>
  Math.min(MAX_GROW, Math.max(1, Math.min(w / 1260, availH / 1000)));

function geoFor(
  w: number,
  labelRoom: number,
  availH: number,
  grow: number,
  full: boolean,
): Geo {
  // full screen (grow above 1): the drawing fills the stage up to MAX_GROW; its text grows only as far as the frame does
  const cap = full ? MAX_GROW : 1;
  // one scale for both axes: the drawing stays a circle; it is as large as the frame's width (less the room the repository
  // names need) and the visible height allow, never above its native size nor below 0.85 of it (the page scrolls)
  const byW = (w / 2 - labelRoom) / RIM_R;
  // the margin keeps the rim labels in: 56 px on the page, 40 px in full screen where the stage is as tall as the screen
  const m = full ? 40 : 56;
  const byH = (availH / 2 - m) / RIM_R;
  const sc = Math.max(0.85, Math.min(cap, byW, byH));
  const h = Math.round(2 * (RIM_R * sc + m));
  return { cx: w / 2, cy: h / 2, sx: sc, sy: sc, w, h };
}

/** Measures text in the type face the drawing uses (read from a label of the drawing, in drawing units). */
function useMetrics(svg: RefObject<SVGSVGElement | null>, tick: number): Metrics {
  return useMemo(() => {
    const el = svg.current?.querySelector<SVGTextElement>('.rdr-name');
    const cs = el ? getComputedStyle(el) : null;
    const fs = cs ? parseFloat(cs.fontSize) || 14 : 14;
    const ctx =
      typeof document === 'undefined'
        ? null
        : document.createElement('canvas').getContext('2d');
    if (ctx && cs) ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    return {
      fs,
      w: (t: string) => (ctx && cs ? ctx.measureText(t).width : t.length * fs * 0.6),
    };
  }, [svg, tick]);
}

function OrbitMapView({
  model,
  layout: layoutProp,
  sel,
  onSelect,
  gate,
  centre,
  product,
  marks,
  lit,
  motion = NO_MOTION,
  frozenAt,
  hotGate,
  onHotGate,
  onGate,
}: OrbitMapProps) {
  const svg = useRef<SVGSVGElement>(null);
  // The frame: from 700 px the drawing is drawn at the frame's size, one unit one pixel, so text keeps its size and the
  // distances adapt (LOOK279); narrower, the whole drawing scales with its text.
  const [frameW, setFrameW] = useState(0);
  const [availH, setAvailH] = useState(900);
  const [full, setFull] = useState(false);
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const tell = () => {
      const w = Math.round(el.getBoundingClientRect().width);
      setFrameW((old) => (old === w ? old : w));
      // In full screen the stage is a column that fills the screen: the drawing fits the stage's own height.
      const stage = el.closest<HTMLElement>('.rdr-stage');
      const inFull = el.closest('.ds-view-frame[data-full]') !== null && stage !== null;
      let ah: number;
      if (inFull && stage) {
        const cs = getComputedStyle(stage);
        ah = Math.max(
          300,
          Math.round(
            stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom),
          ),
        );
      } else {
        const top = el.getBoundingClientRect().top + window.scrollY;
        ah = Math.max(700, Math.round(window.innerHeight - top - 56));
      }
      setAvailH((old) => (old === ah ? old : ah));
      setFull(inFull);
      if (w > 0)
        el.style.setProperty(
          '--rdr-k',
          w >= ADAPT_FROM ? String(inFull ? growFor(w, ah) : 1) : '1.6',
        );
    };
    tell();
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(tell);
    watch?.observe(el);
    const st = el.closest('.rdr-stage');
    if (st) watch?.observe(st);
    window.addEventListener('resize', tell);
    return () => {
      watch?.disconnect();
      window.removeEventListener('resize', tell);
    };
  }, []);
  const adaptive = frameW >= ADAPT_FROM;
  const met = useMetrics(svg, frameW * 10000 + availH + (adaptive ? 1 : 0));
  const geo = useMemo(() => {
    if (!adaptive) return NATIVE_GEO;
    const names = layoutProp.repos.map((r) => met.w(r.repo.name.replace(/^[^/]+\//, '')));
    const grow = full ? growFor(frameW, availH) : 1;
    const room = Math.min(190 * grow, Math.max(120, Math.max(0, ...names) + 44));
    return geoFor(frameW, room, availH, grow, full);
  }, [adaptive, frameW, availH, full, met, layoutProp.repos]);
  // LOOK320: how long a finished job stays in the DONE ring, from the tokens
  const [doneWin, setDoneWin] = useState<DoneWindow>(DONE_WINDOW);
  useLayoutEffect(() => {
    if (!svg.current) return;
    const t = readTimes(svg.current);
    setDoneWin((old) =>
      old.ok === t.done && old.failed === t.doneFailed
        ? old
        : { ok: t.done, failed: t.doneFailed },
    );
  }, []);
  const layout = useMemo(
    () => (adaptive ? layoutOrbit(model, geo, met, doneWin) : layoutProp),
    [adaptive, model, geo, met, layoutProp, doneWin],
  );
  const labels = useMemo(() => placeLabels(model, layout, met), [model, layout, met]);
  const { cx: CX, cy: CY } = geo;
  const [focusId, setFocusId] = useState<string | null>(null);
  // LOOK314: the node under the pointer or with the focus lights its route (the lines and the nodes at their other ends)
  // like a picked one; a picked node keeps its own when nothing is hovered.
  const [hotId, setHotId] = useState<string | null>(null);
  const active = hotId ?? sel;
  const route = useMemo(() => routeOf(model, layout, active), [model, layout, active]);
  const any = active !== null;
  const dim = (id: string) => (any && !route.ids.has(id) ? 'true' : undefined);

  // Keyboard: one tab stop; Left and Right walk the nodes in identity order.
  const order = useMemo(
    () => [
      ...layout.repos.map((r) => r.repo.id),
      ...layout.tokens.filter((t) => !t.docked).map((t) => t.job.id),
      ...layout.machines.map((m) => m.machine.id),
      ...layout.machines.flatMap((m) => m.slots.map((s) => s.slot.id)),
    ],
    [layout],
  );
  const stop = focusId && order.includes(focusId) ? focusId : (order[0] ?? null);
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const cur = (document.activeElement as HTMLElement | null)?.dataset['nid'];
    const at = cur ? order.indexOf(cur) : -1;
    let next = -1;
    // Left and Right walk the nodes (a roving group, UX-57); Up and Down are the page's own: they go on to the control
    // before or after the map in reading order, as on every page (UX-17), so the nodes never trap them.
    if (e.key === 'ArrowRight') next = Math.min(order.length - 1, at + 1);
    else if (e.key === 'ArrowLeft') next = Math.max(0, at - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = order.length - 1;
    else if (e.key === 'Escape') onSelect(null);
    else if (cur && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onSelect(cur);
    }
    if (next >= 0) {
      e.preventDefault();
      const id = order[next];
      if (id) {
        setFocusId(id);
        svg.current?.querySelector<SVGElement>(`[data-nid="${CSS.escape(id)}"]`)?.focus();
      }
    }
  };

  const aria = (id: string) => {
    const d = describeNode(model, id);
    return d ? `${d.kindWord} ${d.name}: ${d.state}${d.why ? `, ${d.why}` : ''}` : id;
  };
  // LOOK350 (UX-16): below ADAPT_FROM the drawing is a thumbnail (one unit is far less than a pixel), so its nodes are not
  // pressed there: a press is not 44 px. "Open full size" (and the step list under the drawing) is where a node is chosen.
  // An unmeasured frame (width 0: before the first measure, and in a test without layout) counts as wide: the nodes
  // are pressable until the frame says otherwise, which a browser does at once.
  const pressable = adaptive || frameW === 0;
  const nodeProps = (id: string) =>
    !pressable
      ? ({ 'data-nid': id, 'aria-hidden': true, 'data-dim': dim(id) } as const)
      : pressProps(id);
  const pressProps = (id: string) => ({
    'data-nid': id,
    role: 'button' as const,
    tabIndex: id === stop ? 0 : -1,
    'aria-label': aria(id),
    'aria-pressed': sel === id,
    'data-sel': sel === id ? 'true' : undefined,
    'data-dim': dim(id),
    onClick: () => {
      setFocusId(id);
      onSelect(sel === id ? null : id);
    },
    onFocus: () => {
      setFocusId(id);
      setHotId(id);
    },
    onBlur: () => setHotId(null),
    onPointerEnter: () => setHotId(id),
    onPointerLeave: () => setHotId(null),
  });

  const selectedToken = layout.tokens.find((t) => t.job.id === sel && !t.docked);
  const repoCount = Math.max(1, layout.repos.length);
  const waitingN = layout.tokens.filter((t) => !t.docked).length;
  const runningN = layout.tokens.filter((t) => t.docked).length;
  // a running job's box fits its runner wedge even on its diagonal
  const dockHalf = Math.min(13, Math.floor(dockRoom(geo) / Math.SQRT2));
  // LOOK320 (owner 11 Dec): each ring's words are written along it, nearest the top where they touch no node; a phone
  // writes the number and count only (the name is in the step box below)
  const narrow = !adaptive;
  const arcs = useMemo(() => {
    const avoid = [
      box(CX, CY, 56, 27),
      ...layout.repos.map((r) => box(r.at.x, r.at.y, 19)),
      ...layout.tokens.map((t) => box(t.at.x, t.at.y, 14)),
      ...layout.machines.flatMap((m) => machineRects(m.at, m.machine.name, met, true)),
      ...layout.done.map((d) => box(d.at.x, d.at.y, 6)),
      ...[...labels.repo.values()].map((l) => {
        const w = met.w(l.text);
        const x0 =
          l.anchor === 'start' ? l.x : l.anchor === 'end' ? l.x - w : l.x - w / 2;
        return { x0: x0 - 3, y0: l.y - met.fs * 0.85, x1: x0 + w + 3, y1: l.y + 3 };
      }),
    ];
    const h = met.fs * 0.9;
    const at = (key: string, r: number, text: string) => {
      const p = arcLabelAt(r, met.w(text), h, avoid, geo);
      return {
        key,
        r,
        ...p,
        d: arcPath(p.angle - 80, p.angle + 80, r, geo),
        chip: arcPath(p.angle - p.half, p.angle + p.half, r, geo),
      };
    };
    const ringText = (gid: GateId) =>
      narrow
        ? `${gid} ${model.stops[gid].length}`
        : `${gid} ${GATE_NAMES[gid]} ${model.stops[gid].length}`;
    const ringMap = new Map(
      RING_GATES.map((gid) => [gid, at(`g${gid}`, GATE_R[gid], ringText(gid))]),
    );
    // the band names keep clear of the rings' words too
    for (const l of ringMap.values())
      for (let i = 0; i <= 8; i++) {
        const p = ring(l.angle - l.half + (l.half * i) / 4, l.r, geo);
        avoid.push(box(p.x, p.y, 5, h / 2 + 2));
      }
    return {
      ring: ringMap,
      waiting: at('waiting', WAIT_LABEL_R, `${WORDS.bands.waiting} ${waitingN}`),
      running: at('running', RUN_OUT, `${WORDS.bands.running} ${runningN}`),
      done: at('done', DONE_EDGE_R, `${WORDS.bands.done} ${layout.done.length}`),
    };
  }, [layout, labels, met, geo, CX, CY, narrow, model, waitingN, runningN]);
  const uid = useId().replace(/:/g, '');
  // the words on a chip: a short thick arc in the scope's colour under them, so lines and blips do not cross them
  const arcChip = (a: { chip: string }) => <path className="rdr-arcchip" d={a.chip} />;
  const arcText = (
    a: { key: string; d: string; angle: number; clear: boolean },
    kids: ReactNode,
  ) => (
    <>
      <path id={`${uid}-${a.key}`} className="rdr-arcpath" d={a.d} />
      <textPath
        href={`#${uid}-${a.key}`}
        startOffset="50%"
        data-angle={a.angle}
        data-clear={a.clear ? 'true' : 'false'}
      >
        {kids}
      </textPath>
    </>
  );
  const hot = (gid: GateId) => ({
    onPointerEnter: () => onHotGate?.(gid),
    onPointerLeave: () => onHotGate?.(null),
    onClick: () => onGate?.(gate === gid ? null : gid),
  });

  return (
    <svg
      ref={svg}
      className="rdr-svg"
      viewBox={
        adaptive
          ? `0 0 ${geo.w} ${geo.h}`
          : `${VIEW_ORBIT.x} ${VIEW_ORBIT.y} ${VIEW_ORBIT.w} ${VIEW_ORBIT.h}`
      }
      style={adaptive ? { blockSize: geo.h } : undefined}
      role="group"
      aria-label={WORDS.title}
      onKeyDown={onKey}
    >
      {/* the pie: sectors of the systems, each machine's slice running out into the RUNNING band as its wedge */}
      <g className="rdr-sectors" aria-hidden="true">
        {layout.sectors.map((s, i) => {
          const label = labels.sys.get(s.system.id);
          return (
            <g key={s.system.id} data-odd={i % 2 === 1 ? 'true' : undefined}>
              <path
                className="rdr-sector"
                d={wedgePath(s.from, s.to, PIE_IN, RUN_IN, geo)}
              />
              {label ? (
                <text className="rdr-sysname" x={label.x} y={label.y} textAnchor="middle">
                  {s.system.name}
                </text>
              ) : null}
            </g>
          );
        })}
        {layout.machines.map((m) => (
          <path
            key={m.machine.id}
            className="rdr-mslice"
            data-mid={m.machine.id}
            data-slots={m.slots.length}
            d={wedgePath(m.from, m.to, DONE_IN, RUN_OUT, geo)}
          />
        ))}
      </g>

      {/* the WAITING band: the seven step rings, Labels outermost, Runner innermost; each one is its step box below */}
      <g className="rdr-rings">
        {RING_GATES.map((gid) => {
          const n = model.stops[gid].length;
          return (
            <g
              key={gid}
              className="rdr-gate"
              data-gate={gid}
              data-on={gate === gid ? 'true' : undefined}
              data-open={n > 0 ? 'true' : undefined}
              data-bad={n > 0 && needsOwner(gid) ? 'true' : undefined}
              data-hot={hotGate === gid ? 'true' : undefined}
            >
              <circle cx={CX} cy={CY} r={GATE_R[gid] * geo.sx} aria-hidden="true" />
            </g>
          );
        })}
      </g>
      <OrbitPulse
        model={model}
        geo={geo}
        on={motion.pulse ?? false}
        frozenAt={frozenAt}
        svg={svg}
      />
      {/* where the pointer finds a ring (the ring and its step box light together) */}
      <g className="rdr-gate-hits" aria-hidden="true">
        {RING_GATES.map((gid) => (
          <circle
            key={gid}
            className="rdr-gate__hit"
            data-gate={gid}
            cx={CX}
            cy={CY}
            r={GATE_R[gid] * geo.sx}
            {...hot(gid)}
          />
        ))}
      </g>
      <g aria-hidden="true">
        <circle className="rdr-rim" cx={CX} cy={CY} r={(RIM_R - 22) * geo.sx} />
        <circle className="rdr-band-edge" cx={CX} cy={CY} r={RUN_OUT * geo.sx} />
        {Array.from({ length: repoCount + 1 }, (_, i) => {
          const e = repoEdge(i, repoCount);
          const a = ring(e, GATE_R[6] - 12, geo);
          const b = ring(e, RIM_R - 24, geo);
          return (
            <line key={i} className="rdr-spoke" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
          );
        })}
        <circle className="rdr-done-edge" cx={CX} cy={CY} r={DONE_EDGE_R * geo.sx} />
      </g>
      {/* each ring's number, name and count, written along it over the pulse (a halo keeps it readable over lines) */}
      <g className="rdr-ring-labels">
        {RING_GATES.map((gid) => {
          const n = model.stops[gid].length;
          return (
            <g
              key={gid}
              className="rdr-gate rdr-gate--label"
              data-gate={gid}
              data-on={gate === gid ? 'true' : undefined}
              data-open={n > 0 ? 'true' : undefined}
              data-bad={n > 0 && needsOwner(gid) ? 'true' : undefined}
              data-hot={hotGate === gid ? 'true' : undefined}
            >
              {arcChip(arcs.ring.get(gid)!)}
              <text
                className="rdr-gate__label"
                textAnchor="middle"
                dominantBaseline="central"
                aria-hidden="true"
                {...hot(gid)}
              >
                {arcText(
                  arcs.ring.get(gid)!,
                  <>
                    <tspan className="rdr-gate__n">{gid}</tspan>{' '}
                    {narrow ? null : (
                      <>
                        <tspan className="rdr-gate__name">{GATE_NAMES[gid]}</tspan>{' '}
                      </>
                    )}
                    <tspan className="rdr-gate__count">{n}</tspan>
                  </>,
                )}
              </text>
            </g>
          );
        })}
      </g>
      {/* LOOK320: the band names, written along their band edges like range marks */}
      <g className="rdr-bands" aria-hidden="true">
        {arcChip(arcs.waiting)}
        <text
          className="rdr-band"
          data-band="waiting"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {arcText(
            arcs.waiting,
            <>
              {WORDS.bands.waiting} <tspan className="rdr-band__count">{waitingN}</tspan>
            </>,
          )}
        </text>
        {arcChip(arcs.running)}
        <text
          className="rdr-band"
          data-band="running"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {arcText(
            arcs.running,
            <>
              {WORDS.bands.running} <tspan className="rdr-band__count">{runningN}</tspan>
            </>,
          )}
        </text>
        {arcChip(arcs.done)}
        <text
          className="rdr-band"
          data-band="done"
          textAnchor="middle"
          dominantBaseline="central"
        >
          {arcText(
            arcs.done,
            <>
              {WORDS.bands.done}{' '}
              <tspan className="rdr-band__count">{layout.done.length}</tspan>
            </>,
          )}
        </text>
      </g>

      {/* the pool */}
      <g className="rdr-pool" aria-hidden="true">
        <rect x={CX - 56} y={CY - 27} width="112" height="54" />
        <text x={CX} y={CY - 4} textAnchor="middle" className="rdr-pool__name">
          {product}
        </text>
        <text x={CX} y={CY + 17} textAnchor="middle" className="rdr-pool__label">
          {centre}
        </text>
      </g>

      {/* the chosen path */}
      <g className="rdr-wires" aria-hidden="true">
        {route.lines.map((l, i) => (
          <line key={i} data-k={l.k} x1={l.a.x} y1={l.a.y} x2={l.b.x} y2={l.b.y} />
        ))}
      </g>

      {/* repositories on the rim */}
      {layout.repos.map((r) => {
        const lab = labels.repo.get(r.repo.id);
        const d = describeNode(model, r.repo.id);
        return (
          <g
            key={r.repo.id}
            className="rdr-n rdr-repo"
            data-tone={d?.tone}
            data-lit={lit === r.repo.id ? 'true' : undefined}
            {...nodeProps(r.repo.id)}
          >
            <rect x={r.at.x - 19} y={r.at.y - 19} width="38" height="38" />
            {/* LOOK350 (UX-16): an unpainted 44 px box is the node's hit area (the tile is 38 px) */}
            {adaptive ? (
              <rect
                className="rdr-hit"
                x={r.at.x - 22}
                y={r.at.y - 22}
                width="44"
                height="44"
              />
            ) : null}
            <text x={r.at.x} y={r.at.y + 7} textAnchor="middle" className="rdr-glyph">
              {d?.glyph}
            </text>
            {lab ? (
              <text x={lab.x} y={lab.y} textAnchor={lab.anchor} className="rdr-name">
                <title>{r.repo.name}</title>
                {lab.text}
              </text>
            ) : null}
            {marks?.get(r.repo.id) ? (
              <g className="rdr-mark">
                <rect x={r.at.x + 12} y={r.at.y - 36} width="26" height="22" />
                <text x={r.at.x + 25} y={r.at.y - 20} textAnchor="middle">
                  {marks.get(r.repo.id)}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}

      {/* machines in the pie, and their runners as sub-wedges of the RUNNING band */}
      {layout.machines.map((m) => {
        const mc = m.machine;
        const d = describeNode(model, mc.id);
        const off = mc.state === 'offline';
        const p = machineParts(m.at, mc.name, met);
        return (
          <g
            key={mc.id}
            className="rdr-machine"
            data-offline={off ? 'true' : undefined}
            data-dim={dim(mc.id)}
          >
            {m.slots.map((s) => (
              <g
                key={s.slot.id}
                className="rdr-n rdr-cell"
                data-held={s.slot.job ? 'true' : undefined}
                data-starting={layout.starting.has(s.slot.id) ? 'true' : undefined}
                data-hot={
                  hotGate === 7 && layout.starting.has(s.slot.id) ? 'true' : undefined
                }
                data-from={s.from.toFixed(2)}
                data-to={s.to.toFixed(2)}
                {...nodeProps(s.slot.id)}
              >
                <path
                  d={wedgePath(s.from + 0.6, s.to - 0.6, RUN_IN + 2, RUN_OUT - 2, geo)}
                />
              </g>
            ))}
            <g
              className="rdr-n rdr-body"
              data-tone={d?.tone}
              data-over={mc.over ? 'true' : undefined}
              {...nodeProps(mc.id)}
              {...(pressable && d
                ? {
                    // The name holds the words the node draws, in the order it draws them (axe: label in name).
                    'aria-label': `${d.kindWord} ${mc.name} ${loadLabel(mc, smallScale(met))}: ${d.state}${d.why ? `, ${d.why}` : ''}`,
                  }
                : {})}
              data-dim={undefined}
            >
              <rect x={p.box.x} y={p.box.y} width={p.box.s} height={p.box.s} />
              <text
                x={m.at.x}
                y={m.at.y + 8}
                textAnchor="middle"
                className="rdr-glyph rdr-glyph--big"
              >
                {d?.glyph}
              </text>{' '}
              <text
                x={m.at.x}
                y={p.nameY[0]}
                textAnchor="middle"
                className="rdr-name rdr-name--small"
              >
                <title>{mc.name}</title>
                {p.lines.map((l, i) => (
                  <tspan key={i} x={m.at.x} y={p.nameY[i]}>
                    {l}
                  </tspan>
                ))}
              </text>{' '}
              <g
                className="rdr-load"
                data-over={mc.over ? 'true' : undefined}
                role="img"
                aria-label={loadTip(mc)}
              >
                <title>{loadTip(mc)}</title>
                <rect
                  className="rdr-load__track"
                  x={p.bar.x}
                  y={p.bar.y}
                  width={p.bar.w}
                  height={p.bar.h}
                />
                {mc.load !== null ? (
                  <rect
                    className="rdr-load__fill"
                    x={p.bar.x}
                    y={p.bar.y}
                    width={(p.bar.w * clamp(mc.load)) / 100}
                    height={p.bar.h}
                  />
                ) : null}
                {mc.budget !== null ? (
                  <rect
                    className="rdr-load__mark"
                    x={p.bar.x + (p.bar.w * clamp(mc.budget)) / 100 - 1}
                    y={p.bar.y - 3}
                    width="2"
                    height={p.bar.h + 6}
                  />
                ) : null}
                <text
                  x={p.num.x}
                  y={p.num.y}
                  textAnchor="middle"
                  className="rdr-num"
                  data-short={smallScale(met) ? 'true' : undefined}
                >
                  {loadLabel(mc, smallScale(met))}
                </text>
              </g>
            </g>
          </g>
        );
      })}

      {/* job tokens: a waiting job on the ring of its step with that step's mark, a running one in its runner's sub-wedge */}
      <g className="rdr-tokens">
        {layout.tokens.map((t) => {
          const d = describeNode(model, t.job.id);
          return (
            <g
              key={t.job.id}
              className="rdr-tok"
              data-jid={t.job.id}
              style={{ '--x': t.at.x, '--y': t.at.y } as CSSProperties}
              data-docked={t.docked ? 'true' : undefined}
              data-gate={t.docked ? undefined : (t.job.gate ?? undefined)}
              data-mark={t.docked ? undefined : d?.glyph}
              data-stuck={t.stuck ? 'true' : undefined}
              data-hot={
                !t.docked &&
                hotGate !== null &&
                hotGate !== undefined &&
                t.job.gate === hotGate
                  ? 'true'
                  : undefined
              }
              data-tone={t.job.tone}
              data-dim={
                dim(t.job.id) ?? (gate && t.job.gate !== gate ? 'true' : undefined)
              }
            >
              <g
                className={t.docked ? 'rdr-tok__in' : 'rdr-n rdr-tok__in'}
                {...(t.docked
                  ? { 'aria-hidden': true as const }
                  : { ...nodeProps(t.job.id), 'data-dim': undefined })}
              >
                {t.stuck && !t.docked ? (
                  <circle className="rdr-tok__stuck" r="19" />
                ) : null}
                {t.docked ? (
                  <rect
                    x={-dockHalf}
                    y={-dockHalf}
                    width={dockHalf * 2}
                    height={dockHalf * 2}
                  />
                ) : (
                  <rect x="-13" y="-13" width="26" height="26" />
                )}
                <text y="5" textAnchor="middle" className="rdr-glyph rdr-tok__mark">
                  {d?.glyph}
                </text>
              </g>
            </g>
          );
        })}
      </g>

      {/* LOOK315, LOOK319, LOOK320: the motion (moves and trails, progress rings, the sweep, the DONE marks) */}
      <OrbitMotion
        model={model}
        layout={layout}
        flags={motion}
        frozenAt={frozenAt}
        svg={svg}
        dimmed={(j) =>
          (dim(j.id) ?? (gate && j.gate !== gate ? 'true' : undefined)) === 'true'
        }
      />

      {/* the reason, written at the chosen waiting job */}
      {selectedToken && selectedToken.job.gate ? (
        <g className="rdr-callout" aria-hidden="true">
          {(() => {
            const gid = selectedToken.job.gate;
            const p = ring(
              Math.atan2(
                (selectedToken.at.x - CX) / geo.sx,
                (CY - selectedToken.at.y) / geo.sy,
              ) *
                (180 / Math.PI),
              GATE_R[gid] - 11,
              geo,
            );
            const right = p.x >= CX;
            const labels = gid === 1 ? selectedToken.job.labels.join(', ') : '';
            return (
              <>
                <line x1={selectedToken.at.x} y1={selectedToken.at.y} x2={p.x} y2={p.y} />
                <text
                  x={p.x + (right ? 16 : -16)}
                  y={p.y + 4}
                  textAnchor={right ? 'start' : 'end'}
                >
                  {GATE_GLYPH[gid]} {reasonShort(selectedToken.job.reason ?? 'unknown')}
                  {labels ? ` · ${labels}` : ''}
                </text>
              </>
            );
          })()}
        </g>
      ) : null}
    </svg>
  );
}

export const OrbitMap = memo(OrbitMapView);
