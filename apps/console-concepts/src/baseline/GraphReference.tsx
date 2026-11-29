// A plain, unstyled reference of the pool graph, shown below the sections of Overview and Pool > Overview of the
// baseline: the supply tree and the demand tree as nested lists, the labels, and the gate table. It lets a map
// concept see the data (`graph`) rendered. No design; the words come from data.ts.
import { Fragment } from 'react';
import { indexGraph } from '../graph.ts';
import type { GraphNode, PoolGraph } from '../graphTypes.ts';
import type { Ui } from '../data.ts';

function describe(n: GraphNode, ui: Ui): string {
  const g = ui.graph;
  const kind = g.nodeKind[n.kind];
  switch (n.kind) {
    case 'machine':
      return `${kind} ${n.name}: ${g.machineState[n.state]}`;
    case 'runner':
      return `${kind} ${n.name}: ${g.runnerState[n.state]}`;
    case 'slot':
      return `${kind} ${n.name}: ${n.job ?? g.slot.free}`;
    case 'repository':
      return `${kind} ${n.name}: ${n.poolOn ? ui.poolOn : ui.poolOff}`;
    case 'job':
      return `${kind} ${n.name} (${n.id}): ${g.jobState[n.state]}${n.result ? ` ${g.result[n.result]}` : ''}`;
    default:
      return `${kind} ${n.name}`;
  }
}

function Branch({
  node,
  idx,
  ui,
}: {
  node: GraphNode;
  idx: ReturnType<typeof indexGraph>;
  ui: Ui;
}) {
  const kids = idx.children.get(node.id) ?? [];
  return (
    <li>
      {describe(node, ui)}
      {kids.length > 0 ? (
        <ul>
          {kids.map((k) => (
            <Branch key={k.id} node={k} idx={idx} ui={ui} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function GraphReference({ graph, ui }: { graph: PoolGraph; ui: Ui }) {
  const g = ui.graph;
  const idx = indexGraph(graph);
  const roots = (kind: 'pool' | 'repository') =>
    graph.nodes.filter((n) => n.kind === kind && n.parent === null);
  const labels = graph.nodes.filter((n) => n.kind === 'label');
  const name = (id: string) => idx.byId.get(id)?.name ?? id;
  return (
    <section aria-labelledby="bl-graph">
      <h2 id="bl-graph">{g.title}</h2>
      <h3>{g.supply}</h3>
      <ul>
        {roots('pool').map((n) => (
          <Branch key={n.id} node={n} idx={idx} ui={ui} />
        ))}
      </ul>
      <h3>{g.demand}</h3>
      <ul>
        {roots('repository').map((n) => (
          <Branch key={n.id} node={n} idx={idx} ui={ui} />
        ))}
      </ul>
      <h3>{g.nodeKind.label}</h3>
      <ul>
        {labels.map((n) =>
          n.kind === 'label' ? (
            <li key={n.id}>
              <code>{n.name}</code>: {g.carriedBy} {n.carriedBy}, {g.wantedBy}{' '}
              {n.wantedBy}
              {n.carriedBy === 0 ? `, ${g.looseLabel}` : ''}
            </li>
          ) : null,
        )}
      </ul>
      <h3>{g.gatesTitle}</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">{g.gateColumns.gate}</th>
            <th scope="col">{g.gateColumns.jobs}</th>
            <th scope="col">{g.gateColumns.reason}</th>
          </tr>
        </thead>
        <tbody>
          {graph.gates.order.map((gate) => {
            const here = graph.gates.stops.filter((s) => s.gate === gate.id);
            return (
              <tr key={gate.id}>
                <th scope="row">
                  {gate.id}. {gate.name}
                </th>
                <td>
                  {here.length === 0
                    ? g.noJobs
                    : here.map((s, i) => (
                        <Fragment key={s.job}>
                          {i > 0 ? ', ' : ''}
                          {name(s.job)} ({s.job})
                        </Fragment>
                      ))}
                </td>
                <td>
                  {here.length === 0
                    ? g.noJobs
                    : [
                        ...new Set(here.map((s) => graph.gates.reasons[s.reason].short)),
                      ].join(', ')}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
