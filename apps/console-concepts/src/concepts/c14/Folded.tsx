// Orbit, folded (c14): the 120-machine pool of `graph.big`. A system folds into one counted node with its worst
// state showing; a repository folds its waiting jobs into one counted token per gate ring. Open a system and its
// machines show as a grid of cells (one cell per machine). Same rings, same places as the full map.
import { memo, useMemo } from 'react';
import type { Ui } from '../../data.ts';
import type { GateId, GraphLive, MachineNode, PoolGraph } from '../../graphTypes.ts';
import {
  CX,
  CY,
  GATE_R,
  MACHINE_R,
  RIM_R,
  VIEW,
  layoutOf,
  machineFacts,
  polar,
} from './model.ts';
import type { Tone } from './model.ts';

const ALL_GATES: readonly GateId[] = [1, 2, 3, 4, 5, 6, 7];

export interface FoldSummary {
  id: string;
  name: string;
  machines: readonly MachineNode[];
  counts: { total: number; offline: number; drained: number; over: number; busy: number };
  tone: Tone;
}

/** One summary per system, with the worst state counted. */
export function summarise(graph: PoolGraph, live: GraphLive): FoldSummary[] {
  const layout = layoutOf(graph);
  return layout.sectors.map((s) => {
    const machines = s.machines
      .map((id) => layout.machines.get(id)?.node)
      .filter((m): m is MachineNode => Boolean(m));
    let offline = 0;
    let drained = 0;
    let over = 0;
    let busy = 0;
    for (const m of machines) {
      const l = live.machines[m.id];
      const st = l?.state ?? m.state;
      if (st === 'offline') offline += 1;
      else if (st === 'drained' || st === 'paused') drained += 1;
      if (l?.overBudget) over += 1;
      if (st === 'busy') busy += 1;
    }
    const tone: Tone = offline > 0 || over > 0 ? 'problem' : drained > 0 ? 'warn' : 'ok';
    return {
      id: s.node.id,
      name: s.node.name,
      machines,
      counts: { total: machines.length, offline, drained, over, busy },
      tone,
    };
  });
}

/** Waiting jobs counted by repository and gate, as the folded map draws them. */
export function stopCounts(graph: PoolGraph, live: GraphLive): Map<string, number> {
  const layout = layoutOf(graph);
  const out = new Map<string, number>();
  for (const id of live.queue) {
    const j = live.jobs[id];
    const repo = layout.repoOf.get(id);
    if (!j || !j.gate || !repo) continue;
    const k = `${repo}|${j.gate}`;
    out.set(k, (out.get(k) ?? 0) + 1);
  }
  return out;
}

export interface FoldedProps {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
  sel: string | null;
  onSelect: (id: string | null) => void;
  gate: GateId | null;
  openSystem: string | null;
  onOpen: (id: string | null) => void;
}

function FoldedView({
  ui,
  graph,
  live,
  sel,
  onSelect,
  gate,
  openSystem,
  onOpen,
}: FoldedProps) {
  const g = ui.graph;
  const layout = useMemo(() => layoutOf(graph), [graph]);
  const sums = useMemo(() => summarise(graph, live), [graph, live]);
  const stops = useMemo(() => stopCounts(graph, live), [graph, live]);
  return (
    <svg
      className="c14-svg"
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      role="group"
      aria-label={g.title}
    >
      <g aria-hidden="true">
        {layout.sectors.map((s, i) => {
          const a = polar(s.from, 205);
          const b = polar(s.to, 205);
          const c = polar(s.to, 66);
          const d = polar(s.from, 66);
          return (
            <path
              key={s.node.id}
              className="c14-sector"
              data-odd={i % 2 === 1 ? 'true' : undefined}
              d={`M${a.x} ${a.y}A205 205 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A66 66 0 0 0 ${d.x} ${d.y}Z`}
            />
          );
        })}
        {ALL_GATES.map((gid) => (
          <g key={gid} className="c14-gate" data-on={gate === gid ? 'true' : undefined}>
            <circle cx={CX} cy={CY} r={GATE_R[gid]} />
            <text x={CX} y={CY - GATE_R[gid] + 4} textAnchor="middle">
              {gid}
            </text>
          </g>
        ))}
        <circle className="c14-rim" cx={CX} cy={CY} r={RIM_R - 22} />
        <g className="c14-pool">
          <rect x={CX - 46} y={CY - 22} width="92" height="44" />
          <text x={CX} y={CY - 3} textAnchor="middle" className="c14-pool__name">
            {ui.product}
          </text>
          <text x={CX} y={CY + 14} textAnchor="middle" className="c14-pool__label">
            {
              (
                graph.nodes.find((n) => n.kind === 'pool') as
                  { label: string } | undefined
              )?.label
            }
          </text>
        </g>
      </g>

      {layout.repos.map((r) => {
        const right = Math.sin((r.angle * Math.PI) / 180);
        const side = Math.abs(right) < 0.3 ? 'middle' : right > 0 ? 'start' : 'end';
        const top = Math.cos((r.angle * Math.PI) / 180) > 0;
        return (
          <g
            key={r.node.id}
            className="c14-n c14-repo"
            data-off={r.node.poolOn ? undefined : 'true'}
            data-nid={r.node.id}
            role="button"
            tabIndex={0}
            aria-pressed={sel === r.node.id}
            data-sel={sel === r.node.id ? 'true' : undefined}
            aria-label={`${g.nodeKind.repository} ${r.node.name}`}
            onClick={() => onSelect(sel === r.node.id ? null : r.node.id)}
          >
            <rect x={r.at.x - 11} y={r.at.y - 11} width="22" height="22" />
            <text
              x={r.at.x + (side === 'middle' ? 0 : right > 0 ? 18 : -18)}
              y={r.at.y + (side === 'middle' ? (top ? -18 : 26) : 5)}
              textAnchor={side}
              className="c14-name c14-name--small"
            >
              {r.node.name}
            </text>
          </g>
        );
      })}

      {layout.repos.flatMap((r) =>
        ALL_GATES.map((gid) => {
          const n = stops.get(`${r.node.id}|${gid}`);
          if (!n) return null;
          const at = polar(r.angle, GATE_R[gid]);
          const tone: Tone = gid === 1 ? 'problem' : 'warn';
          return (
            <g
              key={`${r.node.id}|${gid}`}
              className="c14-n c14-fold-tok"
              data-tone={tone}
              data-dim={gate && gate !== gid ? 'true' : undefined}
              data-nid={`${r.node.id}|${gid}`}
              role="button"
              tabIndex={0}
              aria-label={`${r.node.name}: ${g.gateWord} ${gid}, ${n} ${g.fold.jobs}`}
              onClick={() => onSelect(r.node.id)}
            >
              <rect x={at.x - 15} y={at.y - 11} width="30" height="22" />
              <text x={at.x} y={at.y + 5} textAnchor="middle" className="c14-num">
                {n}
              </text>
            </g>
          );
        }),
      )}

      {sums.map((s) => {
        const sec = layout.sectors.find((x) => x.node.id === s.id);
        if (!sec) return null;
        const at = polar(sec.mid, MACHINE_R);
        const open = openSystem === s.id;
        if (open) {
          const cols = 10;
          const cell = 16;
          const rows = Math.ceil(s.machines.length / cols);
          const x0 = at.x - (cols * cell) / 2;
          const y0 = at.y - (rows * cell) / 2;
          return (
            <g key={s.id} className="c14-grid">
              <rect
                className="c14-grid__frame"
                x={x0 - 6}
                y={y0 - 6}
                width={cols * cell + 12}
                height={rows * cell + 12}
              />
              {s.machines.map((m, i) => {
                const f = machineFacts(m, live);
                const cx = x0 + (i % cols) * cell;
                const cy = y0 + Math.floor(i / cols) * cell;
                return (
                  <g
                    key={m.id}
                    className="c14-n c14-gcell"
                    data-tone={f.tone}
                    data-nid={m.id}
                    role="button"
                    tabIndex={-1}
                    data-sel={sel === m.id ? 'true' : undefined}
                    aria-label={`${g.nodeKind.machine} ${m.name}: ${g.machineState[live.machines[m.id]?.state ?? m.state]}`}
                    onClick={() => onSelect(m.id)}
                  >
                    <rect x={cx} y={cy} width="14" height="14" />
                    <text x={cx + 7} y={cy + 11} textAnchor="middle">
                      {f.glyph}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        }
        return (
          <g
            key={s.id}
            className="c14-n c14-fold"
            data-tone={s.tone}
            data-nid={s.id}
            role="button"
            tabIndex={0}
            aria-pressed={sel === s.id}
            data-sel={sel === s.id ? 'true' : undefined}
            aria-label={`${s.name}: ${s.counts.total} ${g.fold.machines}, ${s.counts.offline} ${g.machineState.offline}, ${s.counts.over} ${g.fold.overBudget}`}
            onClick={() => {
              onSelect(s.id);
              onOpen(s.id);
            }}
          >
            <rect x={at.x - 66} y={at.y - 40} width="132" height="80" />
            <text
              x={at.x}
              y={at.y - 20}
              textAnchor="middle"
              className="c14-name c14-name--small"
            >
              {s.name}
            </text>
            <text x={at.x} y={at.y - 1} textAnchor="middle" className="c14-num">
              {s.counts.total} {g.fold.machines}
            </text>
            <text x={at.x} y={at.y + 16} textAnchor="middle" className="c14-num">
              {s.counts.offline > 0
                ? `✕ ${s.counts.offline} ${g.machineState.offline}`
                : `● ${g.machineState.online}`}
            </text>
            <text x={at.x} y={at.y + 32} textAnchor="middle" className="c14-num">
              {s.counts.over > 0 ? `▲ ${s.counts.over} ${g.fold.overBudget}` : ''}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export const FoldedMap = memo(FoldedView);
