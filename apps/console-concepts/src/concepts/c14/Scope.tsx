// Orbit local pieces (c14): "you are here" on the screens that are not the map. The scope of one machine (its slots,
// runners and tickets around it), the repositories-to-labels-to-runners route, and the joining machine.
import { Link } from 'react-router-dom';
import type { Ui } from '../../data.ts';
import type { GraphLive, GraphNode, PoolGraph, SlotNode } from '../../graphTypes.ts';
import { GATE_GLYPH, layoutOf, polar } from './model.ts';
import type { Pt } from './model.ts';
import { describe, looseLabels } from './words.ts';

const C: Pt = { x: 190, y: 190 };

/** One machine as its own small orbit: slots in a ring, runners as satellites, tickets on the outer ring. */
export function MachineScope({
  ui,
  graph,
  live,
  machine,
  onPick,
}: {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
  machine: string;
  onPick?: (id: string) => void;
}) {
  const g = ui.graph;
  const m = graph.nodes.find((n) => n.id === machine);
  if (!m || m.kind !== 'machine') return null;
  const slots = graph.nodes
    .filter((n): n is SlotNode => n.kind === 'slot' && n.parent === machine)
    .sort((a, b) => a.n - b.n);
  const runners = graph.nodes.filter((n) => n.kind === 'runner' && n.parent === machine);
  const tickets = live.tickets.filter((t) => t.to === machine);
  const d = describe(ui, graph, live, m);
  const ml = live.machines[machine];
  return (
    <svg
      className="c14-scope"
      viewBox="0 0 380 380"
      role="group"
      aria-label={`${g.nodeKind.machine} ${m.name}`}
    >
      {[70, 98, 152].map((r) => (
        <circle key={r} className="c14-scope__ring" cx={C.x} cy={C.y} r={r} />
      ))}
      <g
        className="c14-body"
        data-tone={d.tone}
        data-over={ml?.overBudget ? 'true' : undefined}
      >
        <rect x={C.x - 28} y={C.y - 28} width="56" height="56" />
        <text
          x={C.x}
          y={C.y + 10}
          textAnchor="middle"
          className="c14-glyph c14-glyph--big"
        >
          {d.glyph}
        </text>
      </g>
      {slots.map((s, k) => {
        const a = (360 * k) / slots.length;
        const p = polar(a, 70, C);
        const q = polar(a, 98, C);
        const job = live.slots[s.id];
        const r = runners.find((x) => x.kind === 'runner' && x.slot === s.n);
        const st = r && r.kind === 'runner' ? (live.runners[r.id] ?? r.state) : null;
        return (
          <g key={s.id}>
            <g className="c14-cell" data-held={job ? 'true' : undefined}>
              <rect x={p.x - 13} y={p.y - 13} width="26" height="26" />
              <text x={p.x} y={p.y + 5} textAnchor="middle" className="c14-num">
                {job ? '▶' : s.n}
              </text>
            </g>
            {st ? (
              <g className="c14-pip" data-s={st}>
                <rect x={q.x - 4} y={q.y - 4} width="8" height="8" />
              </g>
            ) : null}
          </g>
        );
      })}
      {tickets.map((t, k) => {
        const a = tickets.length === 1 ? 0 : (360 * k) / tickets.length;
        const p = polar(a, 152, C);
        const job = graph.nodes.find((n) => n.id === t.from);
        return (
          <g key={t.id}>
            <line className="c14-scope__wire" x1={C.x} y1={C.y} x2={p.x} y2={p.y} />
            <g
              className="c14-n c14-tok__in"
              data-tone={t.gate === 1 ? 'problem' : 'warn'}
              role={onPick ? 'button' : 'img'}
              tabIndex={onPick ? 0 : undefined}
              aria-label={`${job?.name ?? t.from}: ${g.facts.place} ${t.place}, ${g.reasons[t.reason].short}`}
              onClick={() => onPick?.(t.from)}
            >
              <rect x={p.x - 14} y={p.y - 14} width="28" height="28" />
              <text x={p.x} y={p.y + 5} textAnchor="middle" className="c14-glyph">
                {GATE_GLYPH[t.gate]}
              </text>
              <text x={p.x + 17} y={p.y - 10} className="c14-place">
                {t.place}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** The branch of one machine as an outline: slots with who holds them, runners, tickets. */
export function Branch({
  ui,
  graph,
  live,
  machine,
}: {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
  machine: string;
}) {
  const g = ui.graph;
  const layout = layoutOf(graph);
  const kids = [...(layout.idx.children.get(machine) ?? [])].filter(
    (n) => n.kind === 'slot' || n.kind === 'runner',
  );
  const tickets = live.tickets.filter((t) => t.to === machine);
  const lines: { n: GraphNode | null; ticket: (typeof tickets)[number] | null }[] = [
    ...kids.map((n) => ({ n, ticket: null })),
    ...tickets.map((t) => ({ n: layout.idx.byId.get(t.from) ?? null, ticket: t })),
  ];
  return (
    <ul className="c14-branch" aria-label={g.nodeKind.machine}>
      {lines.map((l, i) => {
        if (!l.n) return null;
        const d = describe(ui, graph, live, l.n);
        const last = i === lines.length - 1;
        return (
          <li key={`${l.n.id}-${l.ticket?.id ?? 'k'}`} data-tone={d.tone}>
            <span aria-hidden="true" className="c14-dim">
              {last ? '└─ ' : '├─ '}
            </span>
            <span aria-hidden="true">{d.glyph}</span>{' '}
            <span className="c14-dim">{d.kindWord}</span> {d.name}{' '}
            <span className="c14-dim">
              {l.ticket
                ? `${g.facts.place} ${l.ticket.place} · ${graph.gates.reasons[l.ticket.reason].short}`
                : d.state}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Repositories to labels to runners: every wire, and the wire that ends in the air. */
export function RepoRoute({
  ui,
  graph,
  live,
}: {
  ui: Ui;
  graph: PoolGraph;
  live: GraphLive;
}) {
  const g = ui.graph;
  const layout = layoutOf(graph);
  const labelNode = new Map(
    graph.nodes.flatMap((n) => (n.kind === 'label' ? [[n.name, n] as const] : [])),
  );
  const repos = layout.repos.map((r) => {
    const names = new Set<string>();
    for (const n of graph.nodes)
      if (
        n.kind === 'job' &&
        layout.repoOf.get(n.id) === r.node.id &&
        live.jobs[n.id]?.state !== 'done'
      )
        n.labels.forEach((l) => names.add(l));
    return { r, labels: [...names].filter((l) => l !== 'self-hosted') };
  });
  return (
    <ul className="c14-route" aria-label={g.title}>
      {repos.map(({ r, labels }) => {
        const d = describe(ui, graph, live, r.node);
        return (
          <li key={r.node.id} data-off={r.node.poolOn ? undefined : 'true'}>
            <span className="c14-route__repo">
              <span aria-hidden="true">{d.glyph}</span> {r.node.name}
            </span>
            {labels.length === 0 ? (
              <span className="c14-dim">{g.noJobs}</span>
            ) : (
              <ul className="c14-route__labels">
                {labels.map((l) => {
                  const ln = labelNode.get(l);
                  const loose = ln?.kind === 'label' && ln.carriedBy === 0;
                  return (
                    <li key={l} data-tone={loose ? 'problem' : 'ok'}>
                      <span aria-hidden="true" className="c14-wire">
                        {loose ? '──▷' : '──▶'}
                      </span>{' '}
                      <code>{l}</code>{' '}
                      <span aria-hidden="true" className="c14-wire">
                        {loose ? '──╳' : '──▶'}
                      </span>{' '}
                      {loose ? (
                        <span>⊘ {g.looseLabel}</span>
                      ) : (
                        <span>
                          {ln?.kind === 'label' ? ln.carriedBy : 0} {g.facts.runners}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The loose labels, named, for a line of text that explains the wire. */
export function looseOf(graph: PoolGraph, labels: readonly string[]): string[] {
  return looseLabels(graph, labels);
}

export { Link };
