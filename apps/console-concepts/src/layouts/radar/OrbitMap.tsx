// Orbit map (c14): the pool at the centre, systems as sectors, machines on a ring with their slots as cells and
// their runners as satellites, repositories on the rim. The seven gates are the seven rings: a waiting job sits on
// the ring of the gate that stops it, in the lane of its repository, and falls inward along its spoke when it starts.
// Square geometry, text cells, no idle motion: a token moves only when an event moves it.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { Ui } from '../../data.ts';
import type {
  GateId,
  GraphEvent,
  GraphLive,
  GraphNode,
  JobNode,
  LabelNode,
  MachineNode,
  PoolGraph,
} from '../../graphTypes.ts';
import {
  CX,
  CY,
  GATE_GLYPH,
  GATE_R,
  MACHINE_R,
  RIM_R,
  VIEW_ORBIT,
  layoutOf,
  machineFacts,
  polar,
  tokenAt,
} from './model.ts';
import type { Pt, Tone } from './model.ts';
import { describe, looseLabels } from './words.ts';

export interface Ghost {
  system: string;
  glyph: string;
  tone: Tone;
  label: string;
}

export interface MapProps {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
  fresh: readonly GraphEvent[];
  sel: string | null;
  onSelect: (id: string | null) => void;
  gate: GateId | null;
  /** The new machine of the wizard, drawn in the place kept free in its sector. */
  ghost?: Ghost | undefined;
  /** A mark (a rank) on a repository. */
  marks?: ReadonlyMap<string, string>;
  /** The repository of the row in focus on the Suggestions page. */
  lit?: string | null;
}

const ALL_GATES: readonly GateId[] = [1, 2, 3, 4, 5, 6, 7];
const bar = (n: number) => Math.max(0, Math.min(100, n));

/** Ids that stay lit for a chosen node and the lines drawn between them. */
function route(
  id: string | null,
  graph: PoolGraph,
  live: GraphLive,
  at: (id: string) => Pt | null,
  repoOf: ReadonlyMap<string, string>,
  slotOfRunner: (runner: string) => string | null,
) {
  const ids = new Set<string>();
  const lines: { a: Pt; b: Pt; k: 'path' | 'ticket' }[] = [];
  if (!id) return { ids, lines, any: false };
  const node = graph.nodes.find((n) => n.id === id);
  if (!node) return { ids, lines, any: false };
  ids.add(id);
  const link = (a: string, b: string, k: 'path' | 'ticket') => {
    const pa = at(a);
    const pb = at(b);
    if (pa && pb) lines.push({ a: pa, b: pb, k });
  };
  const addJob = (jid: string, withMachine: boolean) => {
    const j = live.jobs[jid];
    ids.add(jid);
    const repo = repoOf.get(jid);
    if (repo) {
      ids.add(repo);
      link(repo, j?.slot && j.state !== 'queued' ? j.slot : jid, 'path');
    }
    if (j?.state === 'queued' && j.machine && withMachine) {
      ids.add(j.machine);
      link(jid, j.machine, 'ticket');
    }
    if (j?.slot) {
      ids.add(j.slot);
      const m = graph.nodes.find((n) => n.id === j.slot)?.parent;
      if (m) ids.add(m);
    }
    if (j?.runner) ids.add(j.runner);
  };
  switch (node.kind) {
    case 'job':
      addJob(id, true);
      break;
    case 'machine':
      for (const t of live.tickets) if (t.to === id) addJob(t.from, true);
      for (const [s, j] of Object.entries(live.slots))
        if (j && s.startsWith(`${id}-s`)) {
          ids.add(s);
          ids.add(j);
        }
      for (const n of graph.nodes)
        if (n.kind === 'runner' && n.parent === id) ids.add(n.id);
      break;
    case 'repository':
      for (const [jid, r] of repoOf) {
        const j = live.jobs[jid];
        if (
          r === id &&
          j &&
          (j.state === 'queued' || j.state === 'running' || j.state === 'starting')
        )
          addJob(jid, false);
      }
      break;
    case 'runner': {
      if (node.parent) ids.add(node.parent);
      const s = slotOfRunner(id);
      if (s) {
        ids.add(s);
        const j = live.slots[s];
        if (j) addJob(j, false);
      }
      break;
    }
    case 'slot': {
      if (node.parent) ids.add(node.parent);
      const j = live.slots[id];
      if (j) addJob(j, false);
      break;
    }
    case 'label': {
      for (const n of graph.nodes) {
        if (
          n.kind === 'job' &&
          n.labels.includes(node.name) &&
          live.jobs[n.id]?.state === 'queued'
        )
          addJob(n.id, false);
        if (n.kind === 'runner' && n.labels.includes(node.name)) ids.add(n.id);
      }
      break;
    }
    case 'system':
      for (const n of graph.nodes)
        if (n.kind === 'machine' && n.parent === id) ids.add(n.id);
      break;
    default:
      break;
  }
  return { ids, lines, any: true };
}

function useRecent<T>(items: readonly T[], keep: number): readonly T[] {
  const [shown, setShown] = useState<readonly T[]>([]);
  useEffect(() => {
    if (items.length === 0) return;
    setShown((old) => [...old, ...items]);
    const t = window.setTimeout(() => setShown((old) => old.slice(items.length)), keep);
    return () => window.clearTimeout(t);
  }, [items, keep]);
  return shown;
}

function OrbitMapView(p: MapProps) {
  const { ui, graph, live, fresh, sel, onSelect, gate, ghost, marks, lit } = p;
  const g = ui.graph;
  const layout = useMemo(() => layoutOf(graph), [graph]);
  const svg = useRef<SVGSVGElement>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  const slotOfRunner = (rid: string) => {
    const r = graph.nodes.find((n) => n.id === rid);
    if (!r || r.kind !== 'runner' || !r.parent) return null;
    return (
      layout.machines.get(r.parent)?.slots.find((s) => s.node.n === r.slot)?.node.id ??
      null
    );
  };

  // Where every token sits now.
  const tokens = useMemo(() => {
    const out: {
      job: JobNode;
      at: Pt;
      docked: boolean;
      gate: GateId | null;
      state: 'queued' | 'starting' | 'running';
    }[] = [];
    for (const n of graph.nodes) {
      if (n.kind !== 'job') continue;
      const j = live.jobs[n.id];
      if (!j) continue;
      if (j.state === 'queued' && j.gate) {
        const at = tokenAt(layout, n.id, j.gate);
        if (at) out.push({ job: n, at, docked: false, gate: j.gate, state: 'queued' });
      } else if ((j.state === 'running' || j.state === 'starting') && j.slot) {
        const at = layout.slotAt.get(j.slot)?.at;
        if (at) out.push({ job: n, at, docked: true, gate: null, state: j.state });
      } else if (j.state === 'starting') {
        const at = tokenAt(layout, n.id, 7);
        if (at) out.push({ job: n, at, docked: false, gate: 7, state: 'starting' });
      }
    }
    return out;
  }, [graph, layout, live]);

  const tokenAtId = useMemo(() => new Map(tokens.map((t) => [t.job.id, t.at])), [tokens]);
  const where = (id: string): Pt | null =>
    tokenAtId.get(id) ??
    layout.machines.get(id)?.at ??
    layout.slotAt.get(id)?.at ??
    layout.repos.find((r) => r.node.id === id)?.at ??
    null;
  const lit_ = route(sel, graph, live, where, layout.repoOf, slotOfRunner);
  const dim = (id: string) => (lit_.any && !lit_.ids.has(id) ? 'true' : undefined);

  // Arrivals and results: shown once, for the length of one move.
  const arrivals = useRecent(
    useMemo(
      () =>
        fresh.filter((e) => e.kind === 'queued').map((e) => ('job' in e ? e.job : '')),
      [fresh],
    ),
    700,
  );
  const results = useRecent(
    useMemo(
      () =>
        fresh.flatMap((e) =>
          e.kind === 'finished'
            ? [{ k: `${e.t}-${e.job}`, job: e.job, ok: e.result === 'success' }]
            : [],
        ),
      [fresh],
    ),
    1100,
  );
  const delay = (job: string) => {
    const i = fresh
      .filter((e) => 'job' in e)
      .findIndex((e) => 'job' in e && e.job === job);
    return i < 0 ? 0 : Math.min(i, 3) * 0.45;
  };

  // Keyboard: one tab stop; arrows walk the nodes in identity order.
  const order = useMemo(
    () => [
      ...layout.repos.map((r) => r.node.id),
      ...tokens.filter((t) => !t.docked).map((t) => t.job.id),
      ...layout.sectors.flatMap((s) => s.machines),
      ...[...layout.machines.values()].flatMap((m) => m.slots.map((s) => s.node.id)),
    ],
    [layout, tokens],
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
        svg.current?.querySelector<SVGElement>(`[data-nid="${id}"]`)?.focus();
      }
    }
  };

  const nodeOf = (id: string): GraphNode | undefined => layout.idx.byId.get(id);
  const aria = (id: string) => {
    const n = nodeOf(id);
    if (!n) return id;
    const d = describe(ui, graph, live, n);
    return `${d.kindWord} ${d.name}: ${d.state}${d.why ? `, ${d.why}` : ''}`;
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

  const selectedToken = tokens.find((t) => t.job.id === sel && !t.docked);
  const selectedLive = sel ? live.jobs[sel] : undefined;
  const loose = selectedToken ? looseLabels(graph, selectedToken.job.labels) : [];
  const counts = (gid: GateId) => live.stopped[gid].length;

  return (
    <svg
      ref={svg}
      className="c14-svg c14-svg--orbit"
      viewBox={`${VIEW_ORBIT.x} ${VIEW_ORBIT.y} ${VIEW_ORBIT.w} ${VIEW_ORBIT.h}`}
      role="group"
      aria-label={g.title}
      onKeyDown={onKey}
    >
      {/* sectors of the systems */}
      <g className="c14-sectors" aria-hidden="true">
        {layout.sectors.map((s, i) => {
          const a = polar(s.from, 205);
          const b = polar(s.to, 205);
          const c = polar(s.to, 66);
          const d = polar(s.from, 66);
          const large = s.to - s.from > 180 ? 1 : 0;
          const label = polar(s.mid, 92);
          const [w1, ...rest] = s.node.name.split(' ');
          return (
            <g key={s.node.id} data-odd={i % 2 === 1 ? 'true' : undefined}>
              <path
                className="c14-sector"
                d={`M${a.x} ${a.y}A205 205 0 ${large} 1 ${b.x} ${b.y}L${c.x} ${c.y}A66 66 0 ${large} 0 ${d.x} ${d.y}Z`}
              />
              <text
                className="c14-sysname"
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
        {ALL_GATES.map((gid) => (
          <g
            key={gid}
            className="c14-gate"
            data-on={gate === gid ? 'true' : undefined}
            data-open={counts(gid) > 0 ? 'true' : undefined}
          >
            <circle cx={CX} cy={CY} r={GATE_R[gid]} />
            <text x={CX} y={CY - GATE_R[gid] + 4} textAnchor="middle">
              {gid}
            </text>
          </g>
        ))}
        <circle className="c14-rim" cx={CX} cy={CY} r={RIM_R - 22} />
        {layout.repos.map((r) => {
          const a = polar(r.angle - 180 / layout.repos.length, GATE_R[7] - 8);
          const b = polar(r.angle - 180 / layout.repos.length, RIM_R - 24);
          return (
            <line
              key={r.node.id}
              className="c14-spoke"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
            />
          );
        })}
      </g>

      {/* the pool */}
      <g className="c14-pool" aria-hidden="true">
        <rect x={CX - 56} y={CY - 27} width="112" height="54" />
        <text x={CX} y={CY - 4} textAnchor="middle" className="c14-pool__name">
          {ui.product}
        </text>
        <text x={CX} y={CY + 17} textAnchor="middle" className="c14-pool__label">
          {
            (graph.nodes.find((n) => n.kind === 'pool') as { label: string } | undefined)
              ?.label
          }
        </text>
      </g>

      {/* the chosen path */}
      <g className="c14-wires" aria-hidden="true">
        {lit_.lines.map((l, i) => (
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
        const d = describe(ui, graph, live, r.node);
        const mark = marks?.get(r.node.id);
        return (
          <g
            key={r.node.id}
            className="c14-n c14-repo"
            data-tone={d.tone}
            data-off={r.node.poolOn ? undefined : 'true'}
            data-lit={lit === r.node.id ? 'true' : undefined}
            {...nodeProps(r.node.id)}
          >
            <rect x={r.at.x - 19} y={r.at.y - 19} width="38" height="38" />
            <text x={r.at.x} y={r.at.y + 7} textAnchor="middle" className="c14-glyph">
              {d.glyph}
            </text>
            <text x={tx} y={ty} textAnchor={side} className="c14-name">
              {r.node.name}
            </text>
            {mark ? (
              <g className="c14-mark">
                <rect x={r.at.x + 12} y={r.at.y - 36} width="26" height="22" />
                <text x={r.at.x + 25} y={r.at.y - 20} textAnchor="middle">
                  {mark}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}

      {/* machines, slots, runners */}
      {[...layout.machines.values()].map((m) => {
        const l = live.machines[m.node.id];
        const f = machineFacts(m.node, live);
        const load = l?.load ?? null;
        const budget = m.node.loadBudget;
        const off = (l?.state ?? m.node.state) === 'offline';
        return (
          <g
            key={m.node.id}
            className="c14-machine"
            data-offline={off ? 'true' : undefined}
            data-dim={dim(m.node.id)}
          >
            <g
              className="c14-n c14-body"
              data-tone={f.tone}
              data-over={l?.overBudget ? 'true' : undefined}
              {...nodeProps(m.node.id)}
              data-dim={undefined}
            >
              <rect x={m.at.x - 26} y={m.at.y - 26} width="52" height="52" />
              <text
                x={m.at.x}
                y={m.at.y + 10}
                textAnchor="middle"
                className="c14-glyph c14-glyph--big"
              >
                {f.glyph}
              </text>
              <text
                x={m.at.x + (m.at.x > CX + 20 ? -26 : m.at.x < CX - 20 ? 26 : 0)}
                y={m.at.y + 80}
                textAnchor={
                  m.at.x > CX + 20 ? 'start' : m.at.x < CX - 20 ? 'end' : 'middle'
                }
                className="c14-name c14-name--small"
              >
                {m.node.name}
              </text>
              <g className="c14-load" data-over={l?.overBudget ? 'true' : undefined}>
                <rect
                  className="c14-load__track"
                  x={m.at.x - 36}
                  y={m.at.y + 88}
                  width="72"
                  height="8"
                />
                {load !== null ? (
                  <rect
                    className="c14-load__fill"
                    x={m.at.x - 36}
                    y={m.at.y + 88}
                    width={(72 * bar(load)) / 100}
                    height="8"
                  />
                ) : null}
                <rect
                  className="c14-load__mark"
                  x={m.at.x - 36 + (72 * bar(budget)) / 100 - 1}
                  y={m.at.y + 85}
                  width="2"
                  height="14"
                />
                <text x={m.at.x + 42} y={m.at.y + 97} className="c14-num">
                  {load === null ? '–' : `${Math.round(load)}`}
                  {l?.overBudget ? '▲' : ''}
                </text>
              </g>
            </g>
            {m.slots.map((s) => {
              const held = live.slots[s.node.id];
              return (
                <g
                  key={s.node.id}
                  className="c14-n c14-cell"
                  data-held={held ? 'true' : undefined}
                  {...nodeProps(s.node.id)}
                >
                  <rect x={s.at.x - 9} y={s.at.y - 9} width="18" height="18" />
                </g>
              );
            })}
            {m.runners.map((r) => {
              const st = live.runners[r.node.id] ?? r.node.state;
              return (
                <g
                  key={r.node.id}
                  className="c14-pip"
                  data-s={st}
                  data-dim={dim(r.node.id)}
                  aria-hidden="true"
                >
                  <rect x={r.at.x - 5} y={r.at.y - 5} width="10" height="10" />
                </g>
              );
            })}
          </g>
        );
      })}

      {/* the machine that is about to join */}
      {ghost
        ? (() => {
            const s = layout.sectors.find((x) => x.node.id === ghost.system);
            if (!s) return null;
            return (
              <g
                className="c14-ghost"
                data-tone={ghost.tone}
                role="img"
                aria-label={ghost.label}
              >
                <rect x={s.next.at.x - 26} y={s.next.at.y - 26} width="52" height="52" />
                <text
                  x={s.next.at.x}
                  y={s.next.at.y + 10}
                  textAnchor="middle"
                  className="c14-glyph c14-glyph--big"
                >
                  {ghost.glyph}
                </text>
              </g>
            );
          })()
        : null}

      {/* job tokens: they move only when an event moves them */}
      <g className="c14-tokens">
        {tokens.map((t) => {
          const j = live.jobs[t.job.id];
          const d = describe(ui, graph, live, t.job);
          const bounds =
            t.gate === 1 && !t.docked ? (
              <path
                className="c14-stub"
                d="M0 -16V-29M-5 -29H5"
                transform="rotate(180)"
              />
            ) : null;
          return (
            <g
              key={t.job.id}
              className="c14-tok"
              style={
                {
                  '--x': t.at.x,
                  '--y': t.at.y,
                  '--d': delay(t.job.id),
                } as React.CSSProperties
              }
              data-docked={t.docked ? 'true' : undefined}
              data-arrive={arrivals.includes(t.job.id) ? 'true' : undefined}
              data-tone={d.tone}
              data-dim={dim(t.job.id) ?? (gate && t.gate !== gate ? 'true' : undefined)}
            >
              <g
                className={t.docked ? 'c14-tok__in' : 'c14-n c14-tok__in'}
                {...(t.docked
                  ? { 'aria-hidden': true as const }
                  : { ...nodeProps(t.job.id), 'data-dim': undefined })}
              >
                {bounds}
                <rect x="-16" y="-16" width="32" height="32" />
                <text y="6" textAnchor="middle" className="c14-glyph">
                  {d.glyph}
                </text>
              </g>
              {j?.state === 'queued' && j.place !== null && !t.docked ? (
                <text className="c14-place" x="17" y="-11">
                  {j.place}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>

      {/* the reason, written at the chosen waiting job */}
      {selectedToken && selectedLive?.reason && selectedLive.gate ? (
        <g className="c14-callout" aria-hidden="true">
          {(() => {
            const p = polar(
              Math.atan2(selectedToken.at.x - CX, CY - selectedToken.at.y) *
                (180 / Math.PI),
              GATE_R[selectedLive.gate] - 28,
            );
            const right = p.x >= CX;
            return (
              <>
                <line x1={selectedToken.at.x} y1={selectedToken.at.y} x2={p.x} y2={p.y} />
                <text
                  x={p.x + (right ? 8 : -8)}
                  y={p.y + 4}
                  textAnchor={right ? 'start' : 'end'}
                >
                  {GATE_GLYPH[selectedLive.gate]}{' '}
                  {graph.gates.reasons[selectedLive.reason].short}
                  {loose.length > 0 ? ` · ${loose.join(', ')}` : ''}
                </text>
              </>
            );
          })()}
        </g>
      ) : null}

      {/* one result glyph at the repository when a job ends */}
      <g aria-hidden="true">
        {results.map((r) => {
          const repo = layout.repos.find((x) => x.node.id === layout.repoOf.get(r.job));
          if (!repo) return null;
          return (
            <text
              key={r.k}
              className="c14-flash"
              data-ok={r.ok ? 'true' : 'false'}
              x={repo.at.x}
              y={repo.at.y - 28}
              textAnchor="middle"
            >
              {r.ok ? '✓' : '✕'}
            </text>
          );
        })}
      </g>
    </svg>
  );
}

export const OrbitMap = memo(OrbitMapView);

export { MACHINE_R };
export type { LabelNode, MachineNode };
