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
} from 'react';
import {
  CX,
  CY,
  GATE_GLYPH,
  GATE_R,
  GATES,
  RIM_R,
  VIEW_ORBIT,
  describeNode,
  polar,
  reasonShort,
  routeOf,
  type GateId,
  type OrbitLayout,
  type OrbitModel,
} from './orbitData';
import { WORDS } from './overviewWords';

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
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** LOOK276: a rim label stays inside the drawing. The repository without its owner is drawn whole, measured, and cut with
 * an ellipsis only when it would pass the drawing's edge (the full name is the title of the text). */
function RimName({
  name,
  x,
  y,
  side,
}: {
  name: string;
  x: number;
  y: number;
  side: 'start' | 'end' | 'middle';
}) {
  const short = name.replace(/^[^/]+\//, '');
  const ref = useRef<SVGTextElement>(null);
  const [shown, setShown] = useState(short);
  useLayoutEffect(() => {
    const el = ref.current;
    const svg = el?.ownerSVGElement;
    if (!el || !svg) return;
    const fit = () => {
      const probe = el.cloneNode(false) as SVGTextElement;
      probe.textContent = short;
      svg.appendChild(probe);
      const w = probe.getComputedTextLength();
      probe.remove();
      // The visible part of the drawing, in drawing units (the picture can be cropped by its box).
      const m = svg.getScreenCTM();
      const box = svg.getBoundingClientRect();
      const seen = m
        ? {
            from: Math.max(VIEW_ORBIT.x, (box.left - m.e) / m.a),
            to: Math.min(VIEW_ORBIT.x + VIEW_ORBIT.w, (box.right - m.e) / m.a),
          }
        : { from: VIEW_ORBIT.x, to: VIEW_ORBIT.x + VIEW_ORBIT.w };
      const left = x - seen.from - 6;
      const right = seen.to - x - 6;
      const room =
        side === 'start' ? right : side === 'end' ? left : 2 * Math.min(left, right);
      if (w <= room) {
        setShown(short);
        return;
      }
      const keep = Math.max(3, Math.floor((short.length * room) / w) - 1);
      setShown(`${short.slice(0, keep)}…`);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(svg);
    return () => watch.disconnect();
  }, [short, x, side]);
  return (
    <text ref={ref} x={x} y={y} textAnchor={side} className="rdr-name">
      <title>{name}</title>
      {shown}
    </text>
  );
}

/** The system's name sits where no machine box is: the first spot (in the sector, from its middle outward, then around)
 * that keeps clear of every machine's node, name and load bar. */
function sysLabelAt(
  s: { from: number; to: number; mid: number },
  machines: readonly { at: { x: number; y: number } }[],
): { x: number; y: number } {
  const clear = (p: { x: number; y: number }) =>
    machines.every(
      (m) =>
        p.x < m.at.x - 95 ||
        p.x > m.at.x + 135 ||
        p.y < m.at.y - 70 ||
        p.y > m.at.y + 125,
    );
  const span = s.to - s.from;
  for (const r of [92, 116, 140, 164, 188, 212, 236]) {
    for (const f of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1, 0.9]) {
      const p = polar(s.from + span * f, r);
      if (clear(p)) return p;
    }
  }
  return polar(s.mid, 222);
}

function OrbitMapView({
  model,
  layout,
  sel,
  onSelect,
  gate,
  centre,
  product,
  marks,
  lit,
}: OrbitMapProps) {
  const svg = useRef<SVGSVGElement>(null);
  // The text keeps its size on screen: the CSS turns a label size into drawing units with this factor.
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const tell = () => {
      const w = el.getBoundingClientRect().width;
      // native size: a label is its size in pixels; scaled down (a phone): the text scales with the drawing
      if (w > 0) el.style.setProperty('--rdr-k', w >= VIEW_ORBIT.w - 1 ? '1' : '1.6');
    };
    tell();
    const watch = new ResizeObserver(tell);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const [focusId, setFocusId] = useState<string | null>(null);
  const route = useMemo(() => routeOf(model, layout, sel), [model, layout, sel]);
  const any = sel !== null;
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
    onFocus: () => setFocusId(id),
  });

  const selectedToken = layout.tokens.find((t) => t.job.id === sel && !t.docked);
  const repoCount = Math.max(1, layout.repos.length);

  return (
    <svg
      ref={svg}
      className="rdr-svg"
      viewBox={`${VIEW_ORBIT.x} ${VIEW_ORBIT.y} ${VIEW_ORBIT.w} ${VIEW_ORBIT.h}`}
      role="group"
      aria-label={WORDS.title}
      onKeyDown={onKey}
    >
      {/* sectors of the systems */}
      <g className="rdr-sectors" aria-hidden="true">
        {layout.sectors.map((s, i) => {
          const a = polar(s.from, 205);
          const b = polar(s.to, 205);
          const c = polar(s.to, 66);
          const d = polar(s.from, 66);
          const large = s.to - s.from > 180 ? 1 : 0;
          const label = sysLabelAt(s, layout.machines);
          const [w1, ...rest] = s.system.name.split(' ');
          return (
            <g key={s.system.id} data-odd={i % 2 === 1 ? 'true' : undefined}>
              <path
                className="rdr-sector"
                d={`M${a.x} ${a.y}A205 205 0 ${large} 1 ${b.x} ${b.y}L${c.x} ${c.y}A66 66 0 ${large} 0 ${d.x} ${d.y}Z`}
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
            <circle cx={CX} cy={CY} r={GATE_R[gid]} />
            <text x={CX} y={CY - GATE_R[gid] + 4} textAnchor="middle">
              {gid}
            </text>
          </g>
        ))}
        <circle className="rdr-rim" cx={CX} cy={CY} r={RIM_R - 22} />
        {layout.repos.map((r) => {
          const a = polar(r.angle - 180 / repoCount, GATE_R[7] - 8);
          const b = polar(r.angle - 180 / repoCount, RIM_R - 24);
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
        const right = Math.sin((r.angle * Math.PI) / 180);
        const side = Math.abs(right) < 0.3 ? 'middle' : right > 0 ? 'start' : 'end';
        const top = Math.cos((r.angle * Math.PI) / 180) > 0;
        const tx = r.at.x + (side === 'middle' ? 0 : right > 0 ? 26 : -26);
        const ty = r.at.y + (side === 'middle' ? (top ? -26 : 36) : 7);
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
            <RimName name={r.repo.name} x={tx} y={ty} side={side} />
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
                y={m.at.y + 80}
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

      {/* the reason, written at the chosen waiting job */}
      {selectedToken && selectedToken.job.gate ? (
        <g className="rdr-callout" aria-hidden="true">
          {(() => {
            const gid = selectedToken.job.gate;
            const p = polar(
              Math.atan2(selectedToken.at.x - CX, CY - selectedToken.at.y) *
                (180 / Math.PI),
              GATE_R[gid] - 28,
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
