// Orbit views (c14): the tree (tree view keyboard pattern), the table, the side pane, the gate strip and the controls.
// The same nodes and the same words as the map; none of these is a fallback, each is an equal view.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Ui } from '../../data.ts';
import type { GateId, GraphLive, GraphNode, PoolGraph } from '../../graphTypes.ts';
import type { ScreenId } from '../../screens.ts';
import { GATE_GLYPH, layoutOf } from './model.ts';
import { orbit } from './store.ts';
import type { View } from './store.ts';
import { describe, gateName, looseLabels } from './words.ts';

export const blocks = (pct: number | null, n = 10): string => {
  if (pct === null) return '·'.repeat(n);
  const f = Math.round((Math.max(0, Math.min(100, pct)) / 100) * n);
  return '█'.repeat(f) + '░'.repeat(n - f);
};

// ---------------------------------------------------------------------------------------------- tree

interface Row {
  id: string;
  node: GraphNode | null;
  group: string | null;
  level: number;
  parent: string | null;
  kids: number;
  pos: number;
  size: number;
  /** The box-drawing prefix: `│  ├─ `. */
  prefix: string;
}

const GROUP = {
  supply: 'group:supply',
  demand: 'group:demand',
  labels: 'group:labels',
} as const;

function useRows(
  ui: Ui,
  graph: PoolGraph,
  live: GraphLive,
  open: ReadonlySet<string>,
): Row[] {
  const layout = useMemo(() => layoutOf(graph), [graph]);
  return useMemo(() => {
    const rows: Row[] = [];
    const kidsOf = (id: string): GraphNode[] => [...(layout.idx.children.get(id) ?? [])];
    const visit = (
      id: string,
      node: GraphNode | null,
      group: string | null,
      level: number,
      parent: string | null,
      pos: number,
      size: number,
      trail: boolean[],
    ) => {
      const kids = group
        ? group === GROUP.supply
          ? graph.nodes.filter((n) => n.kind === 'pool')
          : group === GROUP.demand
            ? graph.nodes
                .filter((n) => n.kind === 'repository')
                .sort((a, b) => a.order - b.order)
            : graph.nodes
                .filter((n) => n.kind === 'label')
                .sort((a, b) => a.order - b.order)
        : kidsOf(id);
      const last = pos === size;
      const prefix =
        level === 0
          ? ''
          : `${trail.map((t) => (t ? '   ' : '│  ')).join('')}${last ? '└─ ' : '├─ '}`;
      rows.push({ id, node, group, level, parent, kids: kids.length, pos, size, prefix });
      if (!open.has(id)) return;
      kids.forEach((k, i) =>
        visit(
          k.id,
          k,
          null,
          level + 1,
          id,
          i + 1,
          kids.length,
          level === 0 ? [] : [...trail, last],
        ),
      );
    };
    [GROUP.supply, GROUP.demand, GROUP.labels].forEach((g, i) =>
      visit(g, null, g, 0, null, i + 1, 3, []),
    );
    void live;
    void ui;
    return rows;
  }, [graph, layout, open, live, ui]);
}

function ancestors(layout: ReturnType<typeof layoutOf>, id: string): string[] {
  const out: string[] = [];
  let cur = layout.idx.byId.get(id);
  while (cur?.parent) {
    out.push(cur.parent);
    cur = layout.idx.byId.get(cur.parent);
  }
  const kind = layout.idx.byId.get(id)?.kind;
  out.push(
    kind === 'label'
      ? GROUP.labels
      : kind === 'repository' || kind === 'workflow' || kind === 'run' || kind === 'job'
        ? GROUP.demand
        : GROUP.supply,
  );
  return out;
}

export function Tree({
  ui,
  graph,
  live,
  sel,
  onSelect,
}: {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
  sel: string | null;
  onSelect: (id: string | null) => void;
}) {
  const g = ui.graph;
  const layout = useMemo(() => layoutOf(graph), [graph]);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => {
    const s = new Set<string>([GROUP.supply, GROUP.demand, GROUP.labels]);
    for (const n of graph.nodes) {
      if (n.kind === 'pool' || n.kind === 'system') s.add(n.id);
      if (n.kind === 'job' && n.state !== 'done')
        ancestors(layout, n.id).forEach((a) => s.add(a));
    }
    return s;
  });
  const [focus, setFocus] = useState<string>(GROUP.supply);
  const box = useRef<HTMLDivElement>(null);
  const rows = useRows(ui, graph, live, open);

  // A node chosen on another view opens its way here.
  useEffect(() => {
    if (!sel) return;
    setOpen((o) => {
      const need = ancestors(layout, sel).filter((a) => !o.has(a));
      return need.length === 0 ? o : new Set([...o, ...need]);
    });
    setFocus(sel);
  }, [sel, layout]);

  const move = (id: string | undefined) => {
    if (!id) return;
    setFocus(id);
    box.current?.querySelector<HTMLElement>(`[data-rid="${CSS.escape(id)}"]`)?.focus();
  };
  const toggle = (id: string, to: boolean) =>
    setOpen((o) => {
      const s = new Set(o);
      if (to) s.add(id);
      else s.delete(id);
      return s;
    });

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = rows.findIndex((r) => r.id === focus);
    const row = rows[i];
    if (!row) return;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(rows[Math.min(rows.length - 1, i + 1)]?.id);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(rows[Math.max(0, i - 1)]?.id);
        break;
      case 'Home':
        e.preventDefault();
        move(rows[0]?.id);
        break;
      case 'End':
        e.preventDefault();
        move(rows[rows.length - 1]?.id);
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (row.kids > 0 && !open.has(row.id)) toggle(row.id, true);
        else if (row.kids > 0) move(rows[i + 1]?.id);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (row.kids > 0 && open.has(row.id)) toggle(row.id, false);
        else if (row.parent) move(row.parent);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (row.node) onSelect(row.id);
        else toggle(row.id, !open.has(row.id));
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey) {
          const k = e.key.toLowerCase();
          const hit = [...rows.slice(i + 1), ...rows.slice(0, i)].find((r) =>
            (r.node?.name ?? '').toLowerCase().startsWith(k),
          );
          if (hit) move(hit.id);
        }
    }
  };

  return (
    <div
      ref={box}
      className="c14-tree"
      role="tree"
      aria-label={g.title}
      onKeyDown={onKey}
    >
      {rows.map((r) => {
        const d = r.node ? describe(ui, graph, live, r.node) : null;
        const title =
          r.group === GROUP.supply
            ? g.supply
            : r.group === GROUP.demand
              ? g.demand
              : g.nodeKind.label;
        return (
          <div
            key={r.id}
            className="c14-row"
            role="treeitem"
            data-rid={r.id}
            data-tone={d?.tone}
            data-sel={sel === r.id ? 'true' : undefined}
            data-group={r.group ? 'true' : undefined}
            aria-level={r.level + 1}
            aria-posinset={r.pos}
            aria-setsize={r.size}
            aria-expanded={r.kids > 0 ? open.has(r.id) : undefined}
            aria-selected={sel === r.id}
            tabIndex={focus === r.id ? 0 : -1}
            onFocus={() => setFocus(r.id)}
            onClick={() => {
              setFocus(r.id);
              if (r.node) onSelect(sel === r.id ? null : r.id);
              else toggle(r.id, !open.has(r.id));
            }}
          >
            <span className="c14-row__tree" aria-hidden="true">
              {r.prefix}
              {r.kids > 0 ? (open.has(r.id) ? '▾ ' : '▸ ') : '  '}
            </span>
            {d ? (
              <>
                <span className="c14-row__glyph" aria-hidden="true">
                  {d.glyph}
                </span>
                <span className="c14-row__kind">{d.kindWord}</span>
                <span className="c14-row__name">{d.name}</span>
                <span className="c14-row__state">{d.state}</span>
                {d.why ? <span className="c14-row__why">{d.why}</span> : null}
              </>
            ) : (
              <span className="c14-row__group">{title}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- table

export function NodeTable({
  ui,
  graph,
  live,
  sel,
  onSelect,
}: {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
  sel: string | null;
  onSelect: (id: string | null) => void;
}) {
  const g = ui.graph;
  const nodes = useMemo(
    () =>
      graph.nodes.filter(
        (n) =>
          n.kind === 'system' ||
          n.kind === 'machine' ||
          n.kind === 'repository' ||
          n.kind === 'label' ||
          (n.kind === 'job' &&
            live.jobs[n.id] &&
            live.jobs[n.id]?.state !== 'done' &&
            live.jobs[n.id]?.state !== 'absent') ||
          (n.kind === 'runner' && graph.nodes.length < 400),
      ),
    [graph, live],
  );
  return (
    <div className="c14-tablewrap">
      <table className="c14-table">
        <caption>{g.title}</caption>
        <thead>
          <tr>
            <th scope="col">{ui.columns.kind}</th>
            <th scope="col">{ui.columns.state}</th>
            <th scope="col">{ui.columns.why}</th>
          </tr>
        </thead>
        <tbody>
          {nodes.map((n) => {
            const d = describe(ui, graph, live, n);
            return (
              <tr
                key={n.id}
                data-tone={d.tone}
                data-sel={sel === n.id ? 'true' : undefined}
              >
                <th scope="row">
                  <button
                    type="button"
                    aria-pressed={sel === n.id}
                    onClick={() => onSelect(sel === n.id ? null : n.id)}
                  >
                    <span aria-hidden="true">{d.glyph}</span>{' '}
                    <span className="c14-dim">{d.kindWord}</span> {d.name}
                  </button>
                </th>
                <td>{d.state}</td>
                <td>{d.why ?? ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pane

function Fact({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{k}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function Pane({
  ui,
  graph,
  live,
  sel,
  onSelect,
  onClose,
  href,
  sheet,
}: {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
  sel: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
  href: (s: ScreenId) => string;
  sheet: boolean;
}) {
  const g = ui.graph;
  const layout = useMemo(() => layoutOf(graph), [graph]);
  const node = sel ? layout.idx.byId.get(sel) : undefined;
  const name = (id: string | null | undefined) =>
    id ? (layout.idx.byId.get(id)?.name ?? id) : '—';
  const pick = (id: string | null | undefined) =>
    id ? (
      <button type="button" className="c14-link" onClick={() => onSelect(id)}>
        {name(id)}
      </button>
    ) : (
      '—'
    );
  const d = node ? describe(ui, graph, live, node) : null;
  const open: [ScreenId, string] | null =
    node?.kind === 'machine'
      ? ['machine', 'machine']
      : node?.kind === 'repository'
        ? ['repositories', 'repo']
        : node?.kind === 'job'
          ? ['jobs', 'job']
          : null;

  let body: React.ReactNode = <p className="c14-pane__empty">{g.pane.pick}</p>;
  if (node && d) {
    switch (node.kind) {
      case 'machine': {
        const l = live.machines[node.id];
        const tickets = live.tickets.filter((t) => t.to === node.id);
        const runners = graph.nodes.filter(
          (n) => n.kind === 'runner' && n.parent === node.id,
        );
        body = (
          <>
            <dl className="c14-facts">
              <Fact k={g.facts.load}>
                <code>{blocks(l?.load ?? null)}</code> {l?.load ?? '–'}% /{' '}
                {node.loadBudget}%{l?.overBudget ? ` ▲ ${ui.overBudget}` : ''}
              </Fact>
              <Fact k={g.facts.poolSize}>
                {node.poolSize
                  ? `${node.poolSize.cpus} ${ui.columns.cpu} · ${node.poolSize.memoryGib} ${ui.columns.memory}`
                  : '—'}
              </Fact>
              <Fact k={g.facts.slots}>
                {l?.slotsUsed ?? 0} {ui.shell.of} {node.slots}
              </Fact>
              <Fact k={g.facts.runners}>{runners.length}</Fact>
              <Fact k={g.facts.tickets}>{tickets.length}</Fact>
            </dl>
            {tickets.length > 0 ? (
              <ol className="c14-tickets">
                {tickets.map((t) => (
                  <li key={t.id}>
                    <span className="c14-tickets__n">{t.place}</span> {pick(t.from)}{' '}
                    <span className="c14-dim">
                      {GATE_GLYPH[t.gate]} {graph.gates.reasons[t.reason].short}
                    </span>
                  </li>
                ))}
              </ol>
            ) : null}
          </>
        );
        break;
      }
      case 'runner':
        body = (
          <dl className="c14-facts">
            <Fact k={g.facts.slots}>{node.slot}</Fact>
            <Fact k={ui.columns.machine}>{pick(node.parent)}</Fact>
            <Fact k={ui.columns.kind}>
              {node.size ? g.size[node.size] : '—'} · {g.isolation[node.isolation]} ·{' '}
              {ui.persistence[node.persistence]}
            </Fact>
            <Fact k={g.facts.labels}>{node.labels.join(' ')}</Fact>
          </dl>
        );
        break;
      case 'slot': {
        const job = live.slots[node.id];
        body = (
          <dl className="c14-facts">
            <Fact k={ui.columns.machine}>{pick(node.parent)}</Fact>
            <Fact k={ui.columns.kind}>{g.slot.kind[node.slotKind]}</Fact>
            <Fact k={ui.columns.job}>{job ? pick(job) : g.slot.free}</Fact>
          </dl>
        );
        break;
      }
      case 'label':
        body = (
          <dl className="c14-facts">
            <Fact k={g.carriedBy}>{node.carriedBy}</Fact>
            <Fact k={g.wantedBy}>{node.wantedBy}</Fact>
            {node.carriedBy === 0 && node.wantedBy > 0 ? (
              <Fact k={ui.severity['needs-you']}>⊘ {g.looseLabel}</Fact>
            ) : null}
          </dl>
        );
        break;
      case 'repository':
        body = (
          <dl className="c14-facts">
            <Fact k={ui.columns.pool}>{node.poolOn ? ui.poolOn : ui.poolOff}</Fact>
            <Fact k={ui.columns.priority}>{ui.priority[node.priority]}</Fact>
            <Fact k={ui.columns.parallelLimit}>{node.parallelLimit ?? ui.noLimit}</Fact>
            <Fact k={ui.columns.kind}>{g.routing[node.routing]}</Fact>
          </dl>
        );
        break;
      case 'job': {
        const j = live.jobs[node.id];
        const loose = j?.gate === 1 ? looseLabels(graph, node.labels) : [];
        body = (
          <>
            {j?.state === 'queued' && j.reason ? (
              <p className="c14-why" data-tone={d.tone}>
                <span aria-hidden="true">{d.glyph}</span> {node.name}{' '}
                {graph.gates.reasons[j.reason].long}
                {loose.length > 0 ? ` (${loose.join(', ')}: ${g.looseLabel})` : ''}
              </p>
            ) : null}
            <dl className="c14-facts">
              {j?.gate ? (
                <Fact k={g.gateWord}>
                  {j.gate} · {gateName(graph, j.gate)}
                </Fact>
              ) : null}
              {j?.place ? <Fact k={g.facts.place}>{j.place}</Fact> : null}
              <Fact k={ui.columns.machine}>{pick(j?.machine)}</Fact>
              <Fact k={ui.columns.repository}>{pick(layout.repoOf.get(node.id))}</Fact>
              <Fact k={g.facts.labels}>{node.labels.join(' ')}</Fact>
              <Fact k={g.facts.target}>{node.target ? ui.os[node.target] : '—'}</Fact>
              {j?.runner ? <Fact k={ui.columns.runner}>{pick(j.runner)}</Fact> : null}
            </dl>
          </>
        );
        break;
      }
      case 'system': {
        const ms = graph.nodes.filter(
          (n) => n.kind === 'machine' && n.parent === node.id,
        );
        body = (
          <dl className="c14-facts">
            <Fact k={ui.sections.machines}>{ms.length}</Fact>
            <Fact k={g.facts.runners}>
              {
                graph.nodes.filter(
                  (n) => n.kind === 'runner' && ms.some((m) => m.id === n.parent),
                ).length
              }
            </Fact>
          </dl>
        );
        break;
      }
      default:
        body = null;
    }
  }

  return (
    <aside
      className="c14-pane"
      data-sheet={sheet ? 'true' : undefined}
      aria-label={g.pane.title}
      data-tone={d?.tone}
    >
      <header className="c14-pane__head">
        <h3>
          {d ? (
            <>
              <span aria-hidden="true">{d.glyph}</span> {d.kindWord} <b>{d.name}</b>
            </>
          ) : (
            g.pane.title
          )}
        </h3>
        {d ? <span className="c14-pane__state">{d.state}</span> : null}
        <button type="button" className="c14-btn" onClick={onClose}>
          {g.pane.close}
        </button>
      </header>
      {body}
      {open ? (
        <Link className="c14-btn c14-btn--primary" to={href(open[0])}>
          {g.pane.open} ›
        </Link>
      ) : null}
    </aside>
  );
}

// ---------------------------------------------------------------------------------------------- gates and controls

/** The seven gates unrolled: the rings of the map, in order, with the jobs stopped at each. */
export function GateStrip({
  ui,
  graph,
  live,
  gate,
  onGate,
}: {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
  gate: GateId | null;
  onGate: (g: GateId | null) => void;
}) {
  const g = ui.graph;
  return (
    <ol className="c14-gates" aria-label={g.gatesTitle}>
      {graph.gates.order.map((x) => {
        const n = live.stopped[x.id].length;
        const reasons = [
          ...new Set(live.stopped[x.id].map((j) => live.jobs[j]?.reason).filter(Boolean)),
        ];
        return (
          <li key={x.id}>
            <button
              type="button"
              aria-pressed={gate === x.id}
              data-n={n > 0 ? 'true' : undefined}
              data-bad={x.id === 1 && n > 0 ? 'true' : undefined}
              onClick={() => onGate(gate === x.id ? null : x.id)}
              title={x.passes}
            >
              <span className="c14-gates__n">{x.id}</span>
              <span className="c14-gates__name">{x.name}</span>
              <span className="c14-gates__count">
                {GATE_GLYPH[x.id]} {n}
              </span>
              <span className="c14-gates__why">
                {reasons.length === 0
                  ? g.noJobs
                  : reasons
                      .map((r) => (r ? graph.gates.reasons[r].short : ''))
                      .join(', ')}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function ViewSwitch({ ui, view }: { ui: Ui; view: View }) {
  const g = ui.graph;
  const items: [View, string, string][] = [
    ['map', g.view.map, '◎'],
    ['tree', g.view.tree, '├'],
    ['table', g.view.table, '▦'],
  ];
  return (
    <div className="c14-seg" role="group" aria-label={g.view.label}>
      {items.map(([v, label, glyph]) => (
        <button
          key={v}
          type="button"
          aria-pressed={view === v}
          onClick={() => orbit.setView(v)}
        >
          <span aria-hidden="true">{glyph}</span> {label}
        </button>
      ))}
    </div>
  );
}
