// Concept 11 Tree: the outline (the tree view keyboard pattern of the WAI-ARIA authoring practices) and the gutter of
// wires between the two outlines.
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import type { Ui } from '../../data.ts';
import type { GraphLive, PoolGraph } from '../../screens.ts';
import { onPath, type Row, type Wire } from './model.ts';
import { GLYPH, type Cell } from './parts.tsx';

/** The row height is the one number the wires and the outlines share (CSS: --c11-row). */
export const ROW_PX = 28;

// ------------------------------------------------------------------------------------------ the outline

export interface TreeListProps {
  label: string;
  rows: readonly Row[];
  cells: readonly Cell[];
  sel: string | null;
  onSelect: (id: string) => void;
  onToggle: (row: Row) => void;
  onFocusId: (id: string | null) => void;
  /** Show where a job goes inside its row (the tree view and the phone). */
  inline?: boolean;
  /** A mark after the row, for example the suggestion that acts here. */
  marks?: Readonly<Record<string, string>> | undefined;
  className?: string | undefined;
}

export function TreeList(p: TreeListProps) {
  const { rows, cells, sel } = p;
  const ref = useRef<HTMLUListElement>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const typed = useRef({ text: '', at: 0 });
  const active = rows.some((r) => r.key === focusKey) ? focusKey : (rows[0]?.key ?? null);

  const sizes = useMemo(() => {
    const size = new Map<string | null, number>();
    const pos: number[] = [];
    rows.forEach((r, i) => {
      const n = (size.get(r.parent) ?? 0) + 1;
      size.set(r.parent, n);
      pos[i] = n;
    });
    return { size, pos };
  }, [rows]);

  const focusRow = useCallback((key: string | undefined) => {
    if (!key) return;
    setFocusKey(key);
    const el = ref.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
    el?.focus();
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const i = rows.findIndex((r) => r.key === active);
    if (i < 0) return;
    const row = rows[i]!;
    const go = (j: number) =>
      focusRow(rows[Math.max(0, Math.min(rows.length - 1, j))]?.key);
    let handled = true;
    switch (e.key) {
      case 'ArrowDown':
      case 'j':
        go(i + 1);
        break;
      case 'ArrowUp':
      case 'k':
        go(i - 1);
        break;
      case 'Home':
        go(0);
        break;
      case 'End':
        go(rows.length - 1);
        break;
      case 'ArrowRight':
        if (row.open === false) p.onToggle(row);
        else if (row.open === true) go(i + 1);
        break;
      case 'ArrowLeft':
        if (row.open === true) p.onToggle(row);
        else if (row.parent) focusRow(row.parent);
        break;
      case 'Enter':
      case ' ':
        p.onSelect(row.id);
        break;
      default:
        handled = false;
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const now = Date.now();
          const t = typed.current;
          t.text = now - t.at > 700 ? e.key : t.text + e.key;
          t.at = now;
          const q = t.text.toLowerCase();
          const from = t.text.length > 1 ? i : i + 1;
          const order = [...rows.slice(from), ...rows.slice(0, from)];
          const hit = order.find((r) =>
            (cells[rows.indexOf(r)]?.name ?? '').toLowerCase().startsWith(q),
          );
          if (hit) {
            focusRow(hit.key);
            handled = true;
          }
        }
    }
    if (handled) e.preventDefault();
  };

  return (
    <ul
      ref={ref}
      role="tree"
      aria-label={p.label}
      className={`c11-tree ${p.className ?? ''}`}
      onKeyDown={onKeyDown}
    >
      {rows.map((r, i) => {
        const c = cells[i]!;
        const selected = sel === r.id;
        const mark = p.marks?.[r.id];
        return (
          <li
            key={r.key}
            role="treeitem"
            aria-level={r.depth}
            aria-posinset={sizes.pos[i]}
            aria-setsize={sizes.size.get(r.parent)}
            aria-expanded={r.open === null ? undefined : r.open}
            aria-selected={selected}
            data-key={r.key}
            data-kind={r.kind}
            data-tone={c.tone}
            data-faded={c.faded ? 'true' : undefined}
            tabIndex={r.key === active ? 0 : -1}
            className="c11-row"
            onFocus={() => {
              setFocusKey(r.key);
              p.onFocusId(r.id);
            }}
            onBlur={() => p.onFocusId(null)}
            onClick={() => p.onSelect(r.id)}
          >
            <span className="c11-guide" aria-hidden="true">
              {r.guide}
            </span>
            <span
              className="c11-caret"
              aria-hidden="true"
              onClick={(e) => {
                if (r.open === null) return;
                e.stopPropagation();
                p.onToggle(r);
              }}
            >
              {r.open === null ? '·' : r.open ? '▾' : '▸'}
            </span>
            <span
              key={`${c.glyph}${c.word}`}
              className="c11-glyph"
              data-tone={c.tone}
              aria-hidden="true"
            >
              {c.glyph}
            </span>
            <span className="c11-name">{c.name}</span>
            {r.kind === 'repository' || r.kind === 'job' ? (
              <span className="c11-meta">{c.meta}</span>
            ) : r.kind === 'machine' ? (
              <span className="c11-meta">{c.meta}</span>
            ) : (
              <span className="c11-meta">{c.meta}</span>
            )}
            {c.held ? (
              <span className="c11-held">
                <span aria-hidden="true">◂ </span>
                {c.held.name}
              </span>
            ) : null}
            {c.labels ? (
              <span className="c11-labels">
                {c.labels.map((l) => (
                  <span
                    key={l.text}
                    className="c11-lab"
                    data-loose={l.loose ? 'true' : undefined}
                  >
                    {l.loose ? '✕ ' : ''}
                    {l.text}
                  </span>
                ))}
              </span>
            ) : null}
            {c.meter ? (
              <span className="c11-meter" data-over={c.meter.over ? 'true' : undefined}>
                <span aria-hidden="true" className="c11-meter__bar">
                  {[...c.meter.bar].map((ch, n) => (
                    <span
                      key={n}
                      className="c11-cell"
                      data-mark={n === c.meter!.mark ? 'true' : undefined}
                    >
                      {ch}
                    </span>
                  ))}
                </span>
                <span className="c11-meter__text">{c.meter.text}</span>
              </span>
            ) : null}
            {c.word ? (
              <span key={c.word} className="c11-word" data-tone={c.tone}>
                {c.word}
              </span>
            ) : null}
            {mark ? (
              <span className="c11-mark">
                <span aria-hidden="true">◆</span> {mark}
              </span>
            ) : null}
            {p.inline && c.to ? (
              <span key={c.to.text} className="c11-to" data-tone={c.to.tone}>
                <span aria-hidden="true">▸ </span>
                {c.to.text}
              </span>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

// ------------------------------------------------------------------------------------------ the wires

export interface WiresProps {
  wires: readonly Wire[];
  /** Rows on the left and on the right; the taller side sets the height. */
  rows: number;
  graph: PoolGraph;
  live: GraphLive;
  ui: Ui;
  hot: string | null;
  hotGate: number | null;
  /** The pool rows, to name a bundled wire's destination. */
  destName: (dest: string) => string;
  /** The job that just moved, if any: one token travels at a time. */
  token: { id: string; job: string } | null;
  onSelect: (id: string) => void;
}

function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(240);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setW(Math.max(80, Math.round(el.getBoundingClientRect().width)));
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export interface Geometry {
  d: string;
  /** Where the wire ends: x of the cross for a stop. */
  end: number;
  y1: number;
  y2: number | null;
}

export function geometry(w: Wire, lane: number, width: number): Geometry {
  const y1 = (w.from + 0.5) * ROW_PX;
  if (w.to === null) {
    const end = Math.round(width * 0.62);
    return { d: `M0 ${y1}H${end}`, end, y1, y2: null };
  }
  const y2 = (w.to + 0.5) * ROW_PX;
  return {
    d: `M0 ${y1}H${lane}V${y2}H${width}`,
    end: lane,
    y1,
    y2,
  };
}

export function Wires(p: WiresProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const g = p.ui.graph;
  const { lanes, geo } = useMemo(() => {
    const dests = [...new Set(p.wires.filter((w) => w.to !== null).map((w) => w.dest))];
    const toOf = new Map(
      p.wires.filter((w) => w.to !== null).map((w) => [w.dest, w.to!] as const),
    );
    dests.sort((a, b) => toOf.get(a)! - toOf.get(b)!);
    const start = width * 0.6;
    const step = Math.max(3, Math.min(8, (width * 0.34) / Math.max(1, dests.length)));
    const lane = new Map(dests.map((d, i) => [d, Math.round(start + i * step)] as const));
    const geo = new Map(
      p.wires.map((w) => [w.id, geometry(w, lane.get(w.dest) ?? 0, width)] as const),
    );
    return { lanes: lane, geo };
  }, [p.wires, width]);
  void lanes;
  const height = Math.max(1, p.rows) * ROW_PX;
  const token = p.token ? p.wires.find((w) => w.jobs.includes(p.token!.job)) : undefined;
  const tokenGeo = token ? geo.get(token.id) : undefined;
  const dim = p.hot !== null || p.hotGate !== null;
  const isHot = (w: Wire) =>
    (p.hot !== null && onPath(w, p.hot)) || (p.hotGate !== null && w.gate === p.hotGate);

  const label = (w: Wire): string => {
    const reason = w.reason ? p.graph.gates.reasons[w.reason].short : '';
    if (w.bundle) {
      if (w.kind === 'stop') return `${w.jobs.length} · ${w.gate} ${reason}`;
      return `${w.jobs.length} ${g.wire.jobsTo} ${p.destName(w.dest)}`;
    }
    if (w.kind === 'run')
      return p.live.jobs[w.jobs[0]!]?.state === 'starting'
        ? g.jobState.starting
        : g.jobState.running;
    return `${w.gate} ${reason}${w.place ? ` #${w.place}` : ''}`;
  };

  return (
    <div
      ref={ref}
      className="c11-wires"
      data-dim={dim ? 'true' : undefined}
      style={{ '--rows': Math.max(1, p.rows) } as React.CSSProperties}
    >
      <svg
        className="c11-wires__svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        focusable="false"
      >
        {p.wires.map((w) => {
          const gm = geo.get(w.id)!;
          return (
            <g
              key={w.id}
              className="c11-wire"
              data-kind={w.kind}
              data-hot={isHot(w) ? 'true' : undefined}
              data-bundle={w.bundle ? 'true' : undefined}
            >
              <path d={gm.d} />
              {w.to !== null ? (
                <path
                  className="c11-wire__head"
                  d={`M${width - 5} ${gm.y2! - 3}L${width} ${gm.y2!}L${width - 5} ${gm.y2! + 3}`}
                />
              ) : (
                <path
                  className="c11-wire__cut"
                  d={`M${gm.end} ${gm.y1 - 4}V${gm.y1 + 4}M${gm.end + 4} ${gm.y1 - 4}V${gm.y1 + 4}`}
                />
              )}
              {w.to !== null ? (
                <circle className="c11-wire__node" cx={gm.end} cy={gm.y1} r={2} />
              ) : null}
            </g>
          );
        })}
      </svg>
      {p.wires.map((w) => {
        const text = label(w);
        const first = w.jobs[0]!;
        return (
          <button
            key={w.id}
            type="button"
            className="c11-wlabel"
            data-kind={w.kind}
            data-hot={isHot(w) ? 'true' : undefined}
            data-bundle={w.bundle ? 'true' : undefined}
            title={text}
            style={{ '--y': w.from } as React.CSSProperties}
            onClick={() => p.onSelect(w.bundle ? w.repo : first)}
          >
            <span className="c11-wlabel__t">
              {w.bundle ? <span aria-hidden="true">≡ </span> : null}
              {text}
            </span>
            {w.kind === 'stop' ? (
              <span className="c11-caret-blink" aria-hidden="true">
                ▌
              </span>
            ) : null}
          </button>
        );
      })}
      {token && tokenGeo ? (
        <span
          key={p.token!.id}
          className="c11-token"
          data-kind={token.kind}
          style={{ '--path': `path('${tokenGeo.d}')` } as React.CSSProperties}
          aria-hidden="true"
        >
          {GLYPH.info}
        </span>
      ) : null}
    </div>
  );
}

/** A stable id of the first fresh event that moves a token, so one token travels at a time. */
export function useToken(
  fresh: readonly { t: number; kind: string; job?: string }[],
  paused: boolean,
): { id: string; job: string } | null {
  const [tok, setTok] = useState<{ id: string; job: string } | null>(null);
  useEffect(() => {
    if (paused) return;
    const ev = fresh.find(
      (e) =>
        e.job && (e.kind === 'started' || e.kind === 'queued' || e.kind === 'waiting'),
    );
    if (ev?.job) setTok({ id: `${ev.t}-${ev.kind}-${ev.job}`, job: ev.job });
  }, [fresh, paused]);
  return tok;
}
