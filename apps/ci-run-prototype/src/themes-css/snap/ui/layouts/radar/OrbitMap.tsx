// The orbit map of the Radar Overview (CRSP508, ported from the review prototype): the pool at the centre, systems as
// sectors, machines on a ring with their slots as cells, repositories on the rim. The seven gates are the seven rings:
// a waiting job sits on the ring of the gate that stops it, in the lane of its repository. Square geometry, text cells,
// no idle motion: a token moves only when the data moves it.
import {
  memo,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import {
  GATE_GLYPH,
  GATE_R,
  GATES,
  NATIVE_GEO,
  RIM_R,
  VIEW_ORBIT,
  describeNode,
  innerGeo,
  layoutOrbit,
  nameDy,
  placeLabels,
  reasonShort,
  ring,
  routeOf,
  type GateId,
  type Geo,
  type Metrics,
  type OrbitLayout,
  type OrbitModel,
} from './orbitData';
import { WORDS } from './overviewWords';
import { OrbitMotion } from './OrbitMotion';
import { NO_MOTION, type MotionFlags } from './motionFacts';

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
    const watch = new ResizeObserver(tell);
    watch.observe(el);
    const st = el.closest('.rdr-stage');
    if (st) watch.observe(st);
    window.addEventListener('resize', tell);
    return () => {
      watch.disconnect();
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
  const layout = useMemo(
    () => (adaptive ? layoutOrbit(model, geo, met) : layoutProp),
    [adaptive, model, geo, met, layoutProp],
  );
  const labels = useMemo(() => placeLabels(model, layout, met), [model, layout, met]);
  const { cx: CX, cy: CY } = geo;
  const mgeo = innerGeo(geo);
  const [focusId, setFocusId] = useState<string | null>(null);
  // LOOK314: the node under the pointer or with the focus lights its route (the lines and the nodes at their other ends)
  // like a picked one; a picked node keeps its own when nothing is hovered.
  const [hotId, setHotId] = useState<string | null>(null);
  const active = hotId ?? sel;
  const route = useMemo(() => routeOf(model, layout, active), [model, layout, active]);
  const any = active !== null;
  const dim = (id: string) => (any && !route.ids.has(id) ? 'true' : undefined);

  // Keyboard: one tab stop; arrows walk the nodes in identity order.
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
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown')
      next = Math.min(order.length - 1, at + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = Math.max(0, at - 1);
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
  const nodeProps = (id: string) => ({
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
      {/* sectors of the systems */}
      <g className="rdr-sectors" aria-hidden="true">
        {layout.sectors.map((s, i) => {
          const a = ring(s.from, 205, mgeo);
          const b = ring(s.to, 205, mgeo);
          const c = ring(s.to, 66, mgeo);
          const d = ring(s.from, 66, mgeo);
          const large = s.to - s.from > 180 ? 1 : 0;
          const label = labels.sys.get(s.system.id) ?? ring(s.mid, 222, mgeo);
          const [w1, ...rest] = s.system.name.split(' ');
          return (
            <g key={s.system.id} data-odd={i % 2 === 1 ? 'true' : undefined}>
              <path
                className="rdr-sector"
                d={`M${a.x} ${a.y}A${205 * mgeo.sx} ${205 * mgeo.sy} 0 ${large} 1 ${b.x} ${b.y}L${c.x} ${c.y}A${66 * mgeo.sx} ${66 * mgeo.sy} 0 ${large} 0 ${d.x} ${d.y}Z`}
              />
              <text
                className="rdr-sysname"
                x={label.x}
                y={label.y - 2}
                textAnchor="middle"
              >
                {w1}
                <tspan x={label.x} dy="18">
                  {rest.join(' ')}
                </tspan>
              </text>
            </g>
          );
        })}
      </g>

      {/* gate rings */}
      <g aria-hidden="true">
        {GATES.map((gid) => (
          <g
            key={gid}
            className="rdr-gate"
            data-on={gate === gid ? 'true' : undefined}
            data-open={model.stops[gid].length > 0 ? 'true' : undefined}
          >
            <circle cx={CX} cy={CY} r={GATE_R[gid] * geo.sx} />
            <text x={CX} y={CY - GATE_R[gid] * geo.sy + 4} textAnchor="middle">
              {gid}
            </text>
          </g>
        ))}
        <circle className="rdr-rim" cx={CX} cy={CY} r={(RIM_R - 22) * geo.sx} />
        {layout.repos.map((r) => {
          const a = ring(r.angle - 180 / repoCount, GATE_R[7] - 8, geo);
          const b = ring(r.angle - 180 / repoCount, RIM_R - 24, geo);
          return (
            <line
              key={r.repo.id}
              className="rdr-spoke"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
            />
          );
        })}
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

      {/* machines and their slots */}
      {layout.machines.map((m) => {
        const mc = m.machine;
        const d = describeNode(model, mc.id);
        const off = mc.state === 'offline';
        return (
          <g
            key={mc.id}
            className="rdr-machine"
            data-offline={off ? 'true' : undefined}
            data-dim={dim(mc.id)}
          >
            <g
              className="rdr-n rdr-body"
              data-tone={d?.tone}
              data-over={mc.over ? 'true' : undefined}
              {...nodeProps(mc.id)}
              data-dim={undefined}
            >
              <rect x={m.at.x - 26} y={m.at.y - 26} width="52" height="52" />
              <text
                x={m.at.x}
                y={m.at.y + 10}
                textAnchor="middle"
                className="rdr-glyph rdr-glyph--big"
              >
                {d?.glyph}
              </text>
              <text
                x={m.at.x + (m.at.x > CX + 20 ? -26 : m.at.x < CX - 20 ? 26 : 0)}
                y={m.at.y + nameDy(met.fs)}
                textAnchor={
                  m.at.x > CX + 20 ? 'start' : m.at.x < CX - 20 ? 'end' : 'middle'
                }
                className="rdr-name rdr-name--small"
              >
                {mc.name}
              </text>
              <g className="rdr-load" data-over={mc.over ? 'true' : undefined}>
                <rect
                  className="rdr-load__track"
                  x={m.at.x - 36}
                  y={m.at.y + 88}
                  width="72"
                  height="8"
                />
                {mc.load !== null ? (
                  <rect
                    className="rdr-load__fill"
                    x={m.at.x - 36}
                    y={m.at.y + 88}
                    width={(72 * clamp(mc.load)) / 100}
                    height="8"
                  />
                ) : null}
                {mc.budget !== null ? (
                  <rect
                    className="rdr-load__mark"
                    x={m.at.x - 36 + (72 * clamp(mc.budget)) / 100 - 1}
                    y={m.at.y + 85}
                    width="2"
                    height="14"
                  />
                ) : null}
                <text x={m.at.x + 42} y={m.at.y + 97} className="rdr-num">
                  {mc.load === null ? '–' : Math.round(mc.load)}
                  {mc.over ? '▲' : ''}
                </text>
              </g>
            </g>
            {m.slots.map((s) => (
              <g
                key={s.slot.id}
                className="rdr-n rdr-cell"
                data-held={s.slot.job ? 'true' : undefined}
                {...nodeProps(s.slot.id)}
              >
                <rect x={s.at.x - 9} y={s.at.y - 9} width="18" height="18" />
              </g>
            ))}
          </g>
        );
      })}

      {/* job tokens */}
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
                {t.job.gate === 1 && !t.docked ? (
                  <path
                    className="rdr-stub"
                    d="M0 -16V-29M-5 -29H5"
                    transform="rotate(180)"
                  />
                ) : null}
                <rect x="-16" y="-16" width="32" height="32" />
                <text y="6" textAnchor="middle" className="rdr-glyph">
                  {d?.glyph}
                </text>
              </g>
            </g>
          );
        })}
      </g>

      {/* LOOK315: the motion (jobs travelling, progress rings, flow along links, the sweep) */}
      <OrbitMotion
        model={model}
        layout={layout}
        flags={motion}
        frozenAt={frozenAt}
        svg={svg}
        dimmed={(j) => (dim(j.id) ?? (gate && j.gate !== gate ? 'true' : undefined)) === 'true'}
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
              GATE_R[gid] - 28,
              geo,
            );
            const right = p.x >= CX;
            const labels = gid === 1 ? selectedToken.job.labels.join(', ') : '';
            return (
              <>
                <line x1={selectedToken.at.x} y1={selectedToken.at.y} x2={p.x} y2={p.y} />
                <text
                  x={p.x + (right ? 8 : -8)}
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
