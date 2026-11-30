// PoolTree: the map. Work on the left, pool on the right, wires between. Three equal views (map, tree, table)
// of the same data, one switch, remembered. A side pane for the chosen node. A pause with a lasting mark.
import './PoolTree.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Ui } from '../../data.ts';
import { indexGraph } from '../../graph.ts';
import type { GraphNode, MachineNode, PoolGraph } from '../../screens.ts';
import { keep, remember, useLive, useMedia, withLive, type PartEnv } from '../live.tsx';
import { buildWires, metaOf, poolRows, workRows, type Row, type Scope } from './model.ts';
import { describe, type Cell } from './cells.tsx';
import { TreeList, Wires, useToken } from './tree.tsx';

type View = 'map' | 'tree' | 'table';
const VIEWS: readonly View[] = ['map', 'tree', 'table'];
const STORE = 'parts.pooltree.view';

type P = Pick<PartEnv, 'data' | 'ui' | 'href'>;

// ------------------------------------------------------------------------------------------ the pane

export function pathOf(
  graph: PoolGraph,
  ui: Ui,
  id: string,
  live: ReturnType<typeof useLive>['live'],
) {
  const idx = indexGraph(graph);
  const meta = metaOf(graph);
  const node = idx.byId.get(id);
  const steps: { text: string; kind: string; id?: string }[] = [];
  if (!node) return steps;
  const chain = (n: GraphNode | undefined) => {
    const up: GraphNode[] = [];
    let cur = n;
    while (cur) {
      up.unshift(cur);
      cur = cur.parent ? idx.byId.get(cur.parent) : undefined;
    }
    return up;
  };
  if (node.kind === 'job') {
    const jm = meta.jobs.get(node.id);
    const jl = live.jobs[node.id];
    const repo = jm ? idx.byId.get(jm.repo) : undefined;
    if (repo) steps.push({ text: repo.name, kind: 'repository', id: repo.id });
    if (jm) steps.push({ text: `${jm.workflow} #${jm.runId}`, kind: 'run' });
    steps.push({ text: node.name, kind: 'job', id: node.id });
    if (jl?.reason && jl.gate) {
      const gate = graph.gates.order.find((x) => x.id === jl.gate);
      steps.push({
        text: `${ui.graph.gateWord} ${jl.gate} ${gate?.name ?? ''}: ${graph.gates.reasons[jl.reason].long}`,
        kind: 'gate',
      });
    }
    const m = jl?.machine ? idx.byId.get(jl.machine) : undefined;
    if (m) steps.push({ text: m.name, kind: 'machine', id: m.id });
    const s = jl?.slot ? idx.byId.get(jl.slot) : undefined;
    if (s?.kind === 'slot')
      steps.push({ text: `${ui.graph.nodeKind.slot} ${s.n}`, kind: 'slot', id: s.id });
    const r = jl?.runner ? idx.byId.get(jl.runner) : undefined;
    if (r) steps.push({ text: r.name, kind: 'runner', id: r.id });
    const loose = node.labels.filter((l) => meta.loose.has(l));
    for (const l of loose)
      steps.push({ text: `${l}: ${ui.graph.looseLabel}`, kind: 'label' });
    return steps;
  }
  for (const n of chain(node)) steps.push({ text: n.name, kind: n.kind, id: n.id });
  if (node.kind === 'machine') {
    const lm = live.machines[node.id];
    for (const t of live.tickets.filter((x) => x.to === node.id)) {
      const j = idx.byId.get(t.from);
      steps.push({
        text: `#${t.place} ${j?.name ?? t.from}: ${graph.gates.reasons[t.reason].short}`,
        kind: 'ticket',
      });
    }
    void lm;
  }
  return steps;
}

export function Pane({
  p,
  sel,
  onClose,
  sheet,
}: {
  p: P;
  sel: string | null;
  onClose: () => void;
  sheet: boolean;
}) {
  const { ui, href } = p;
  const g = ui.graph;
  const { graph, live } = useLive();
  const idx = indexGraph(graph);
  const node = sel ? idx.byId.get(sel) : undefined;
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (sheet && node) closeRef.current?.focus();
  }, [sheet, node]);
  if (!node) {
    if (sheet) return null;
    return (
      <aside className="pt-pane" aria-label={g.pane.title}>
        <h3 className="pt-pane__title">{g.pane.title}</h3>
        <p className="pt-dim">{g.pane.pick}</p>
        <ol className="pt-gates-legend">
          {graph.gates.order.map((x) => (
            <li key={x.id}>
              <span className="pt-gate">{x.id}</span> <strong>{x.name}</strong>{' '}
              <span className="pt-dim">{x.passes}</span>
            </li>
          ))}
        </ol>
      </aside>
    );
  }
  const cell = describe(
    {
      key: node.id,
      id: node.id,
      side: 'pool',
      kind: node.kind,
      depth: 1,
      open: null,
      parent: null,
      guide: '',
    },
    graph,
    live,
    ui,
  );
  const steps = pathOf(graph, ui, node.id, live);
  const facts: [string, string][] = [];
  if (node.kind === 'machine') {
    const ml = live.machines[node.id]!;
    facts.push([g.facts.load, ml.load === null ? '—' : `${ml.load}%`]);
    facts.push([g.facts.budget, `${node.loadBudget}%`]);
    facts.push([
      g.facts.poolSize,
      node.poolSize ? `${node.poolSize.cpus} · ${node.poolSize.memoryGib} GiB` : '—',
    ]);
    facts.push([g.facts.slots, `${ml.slotsUsed}/${node.slots}`]);
    facts.push([g.facts.tickets, String(ml.tickets)]);
  } else if (node.kind === 'job') {
    const jl = live.jobs[node.id];
    facts.push([g.facts.target, node.target ? ui.os[node.target] : '—']);
    facts.push([g.facts.labels, node.labels.join(' ')]);
    if (jl?.place) facts.push([g.facts.place, String(jl.place)]);
  } else if (node.kind === 'runner') {
    facts.push([g.facts.labels, node.labels.join(' ')]);
    facts.push([
      g.nodeKind.runner,
      `${node.size ? g.size[node.size] : '—'} · ${g.isolation[node.isolation]}`,
    ]);
  } else if (node.kind === 'repository') {
    facts.push([ui.columns.priority, ui.priority[node.priority]]);
    facts.push([
      ui.columns.parallelLimit,
      node.parallelLimit ? String(node.parallelLimit) : ui.noLimit,
    ]);
  } else if (node.kind === 'slot') {
    facts.push([g.slot.kind.ci, g.slot.kind[node.slotKind]]);
  }
  const dest =
    node.kind === 'machine' ||
    node.kind === 'slot' ||
    node.kind === 'runner' ||
    node.kind === 'system'
      ? node.kind === 'machine' && node.id === 'm-linux-2'
        ? href('machine')
        : href('machines')
      : node.kind === 'repository'
        ? href('repositories')
        : href('jobs');
  return (
    <aside
      className="pt-pane"
      data-sheet={sheet ? 'true' : undefined}
      aria-label={g.pane.title}
      role={sheet ? 'dialog' : undefined}
      aria-modal={sheet ? true : undefined}
    >
      <div className="pt-pane__a">
        <div className="pt-pane__head">
          <p className="pt-kind">{g.nodeKind[node.kind]}</p>
          <button ref={closeRef} type="button" className="pt-btn" onClick={onClose}>
            {g.pane.close}
          </button>
        </div>
        <h3 className="pt-pane__title" data-tone={cell.tone}>
          <span aria-hidden="true">{cell.glyph}</span> {node.name}
        </h3>
        <p className="pt-pane__state" data-tone={cell.tone}>
          {cell.word || cell.meta}
        </p>
        <Link className="pt-btn pt-btn--primary" to={dest}>
          {g.pane.open} <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="pt-pane__b">
        <dl className="pt-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <h4 className="pt-pane__sub">{g.pane.youAreHere}</h4>
        <ol className="pt-path">
          {steps.map((s, i) => (
            <li key={`${s.kind}-${i}`} data-kind={s.kind}>
              <span aria-hidden="true">{i === steps.length - 1 ? '└─ ' : '├─ '}</span>
              {s.text}
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}

// ------------------------------------------------------------------------------------------ table view

function TableView({
  p,
  work,
  pool,
  onSelect,
  sel,
}: {
  p: P;
  work: readonly Row[];
  pool: readonly Row[];
  onSelect: (id: string) => void;
  sel: string | null;
}) {
  const { ui } = p;
  const g = ui.graph;
  const { graph, live } = useLive();
  const jobs = work.filter((r) => r.kind === 'job');
  const machines = pool.filter((r) => r.kind === 'machine');
  const idx = indexGraph(graph);
  const meta = metaOf(graph);
  const pick = (id: string, text: string) => (
    <button
      type="button"
      className="pt-link"
      aria-pressed={sel === id}
      onClick={() => onSelect(id)}
    >
      {text}
    </button>
  );
  return (
    <div className="pt-tables">
      <table className="pt-table">
        <caption>{g.demand}</caption>
        <thead>
          <tr>
            <th scope="col">{ui.columns.job}</th>
            <th scope="col">{ui.columns.repository}</th>
            <th scope="col">{ui.columns.status}</th>
            <th scope="col">{g.gateWord}</th>
            <th scope="col">{ui.columns.why}</th>
            <th scope="col">{ui.columns.machine}</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((r) => {
            const c = describe(r, graph, live, ui);
            const jl = live.jobs[r.id]!;
            const jm = meta.jobs.get(r.id)!;
            const machine = jl.machine ? (idx.byId.get(jl.machine)?.name ?? '') : '—';
            return (
              <tr key={r.key} data-tone={c.tone}>
                <th scope="row">{pick(r.id, c.name)}</th>
                <td data-label={ui.columns.repository}>{idx.byId.get(jm.repo)?.name}</td>
                <td data-tone={c.tone} data-label={ui.columns.status}>
                  <span aria-hidden="true">{c.glyph}</span> {g.jobState[jl.state]}
                </td>
                <td data-label={g.gateWord}>{jl.gate ?? '—'}</td>
                <td data-label={ui.columns.why}>
                  {jl.reason ? graph.gates.reasons[jl.reason].long : '—'}
                </td>
                <td data-label={ui.columns.machine}>
                  {machine}
                  {jl.place ? ` #${jl.place}` : ''}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <table className="pt-table">
        <caption>{g.supply}</caption>
        <thead>
          <tr>
            <th scope="col">{ui.columns.machine}</th>
            <th scope="col">{ui.columns.state}</th>
            <th scope="col">{ui.columns.load}</th>
            <th scope="col">{ui.columns.loadBudget}</th>
            <th scope="col">{ui.columns.slots}</th>
            <th scope="col">{g.facts.tickets}</th>
          </tr>
        </thead>
        <tbody>
          {machines.map((r) => {
            const c = describe(r, graph, live, ui);
            const n = idx.byId.get(r.id) as MachineNode;
            const ml = live.machines[r.id]!;
            return (
              <tr key={r.key} data-tone={c.tone}>
                <th scope="row">{pick(r.id, c.name)}</th>
                <td data-tone={c.tone} data-label={ui.columns.state}>
                  <span aria-hidden="true">{c.glyph}</span> {c.word}
                </td>
                <td data-label={ui.columns.load}>
                  {ml.load === null ? '—' : `${ml.load}%`}
                </td>
                <td data-label={ui.columns.loadBudget}>{n.loadBudget}%</td>
                <td data-label={ui.columns.slots}>
                  {ml.slotsUsed}/{n.slots}
                </td>
                <td data-label={g.facts.tickets}>{ml.tickets}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------------------------------ the map

/** What a layout passes: its own props as `env`, the rest are optional. */
export interface PoolTreeProps {
  env: PartEnv;
  scope?: Scope;
  /** Marks after rows (a suggestion acts here): node id to text. */
  marks?: Readonly<Record<string, string>>;
  /** Show only one outline. */
  only?: 'work' | 'pool';
  /** A pool row to add (the new machine of the wizard). */
  /** Keep the controls out: a local piece of the map. */
  compact?: boolean;
  id?: string;
}

const ALL: Scope = { kind: 'all' };

export function useMapState(graph: PoolGraph, ui: Ui) {
  const [fold, setFold] = useState<Record<string, boolean>>({});
  const [sel, setSel] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [paneOpen, setPaneOpen] = useState(false);
  const toggle = useCallback(
    (row: Row) =>
      setFold((f) => ({ ...f, [row.id]: !(f[row.id] ?? (row.open as boolean)) })),
    [],
  );
  const select = useCallback((id: string) => {
    setSel(id);
    setPaneOpen(true);
  }, []);
  return {
    fold,
    setFold,
    sel,
    setSel,
    focus,
    setFocus,
    paneOpen,
    setPaneOpen,
    toggle,
    select,
    graph,
    ui,
  };
}

export const PoolTree = withLive(function PoolTree({
  env: p,
  scope = ALL,
  marks,
  only,
  compact,
  id = 'pool-tree',
}: PoolTreeProps) {
  const { ui } = p;
  const g = ui.graph;
  const { graph, live, fresh, paused, held, toggle: togglePause } = useLive();
  const st = useMapState(graph, ui);
  const narrow = useMedia('(max-width: 759px)');
  const sheetPane = useMedia('(max-width: 1099px)');
  const [view, setView] = useState<View>(() => {
    const v = remember(STORE);
    return VIEWS.find((x) => x === v) ?? 'map';
  });
  const effective: View = view;
  const [hotGate, setHotGate] = useState<number | null>(null);
  const changeView = (v: View) => {
    setView(v);
    keep(STORE, v);
  };
  useEffect(() => {
    if (remember(STORE) === null && narrow) setView('tree');
  }, [narrow]);

  const work = useMemo(() => workRows(graph, st.fold, scope), [graph, st.fold, scope]);
  const pool = useMemo(() => poolRows(graph, st.fold, scope), [graph, st.fold, scope]);
  const workCells = useMemo(
    () => work.map((r) => describe(r, graph, live, ui)),
    [work, graph, live, ui],
  );
  const poolCells = useMemo(
    () => pool.map((r) => describe(r, graph, live, ui)),
    [pool, graph, live, ui],
  );
  const wires = useMemo(
    () => buildWires(graph, live, work, pool),
    [graph, live, work, pool],
  );
  const token = useToken(fresh, paused);
  const idx = indexGraph(graph);
  const destName = (dest: string) => idx.byId.get(dest)?.name ?? dest;
  const hotId = st.focus ?? st.sel;
  const hotNode = hotId ? idx.byId.get(hotId) : undefined;
  const hot = hotNode?.kind === 'label' ? hotNode.name : hotId;
  const routeChips = useMemo(
    () => (st.sel ? pathOf(graph, ui, st.sel, live) : []),
    [st.sel, graph, ui, live],
  );
  const showWork = only !== 'pool';
  const showPool = only !== 'work';
  const rowsMax = Math.max(showWork ? work.length : 0, showPool ? pool.length : 0);
  const freshIds = new Set(fresh.map((e) => ('job' in e ? e.job : '')));

  const stopped = graph.gates.order.map((x) => ({
    gate: x,
    n: live.stopped[x.id]?.length ?? 0,
  }));

  const pane = (
    <Pane
      p={p}
      sel={st.sel}
      sheet={sheetPane && st.paneOpen}
      onClose={() => {
        st.setPaneOpen(false);
        st.setSel(null);
      }}
    />
  );

  const outline = (side: 'work' | 'pool') => {
    const rows = side === 'work' ? work : pool;
    const cells = side === 'work' ? workCells : poolCells;
    return (
      <TreeList
        label={side === 'work' ? g.demand : g.supply}
        rows={rows}
        cells={cells}
        sel={st.sel}
        marks={marks}
        inline={effective === 'tree' || only !== undefined}
        onSelect={st.select}
        onToggle={st.toggle}
        onFocusId={st.setFocus}
        className={freshIds.size > 0 ? 'has-fresh' : ''}
      />
    );
  };

  return (
    <section
      className="pt-map"
      aria-labelledby={`${id}-h`}
      data-compact={compact ? 'true' : undefined}
    >
      <header className="pt-map__bar">
        <h2 id={`${id}-h`} className="pt-map__title">
          <span aria-hidden="true">┌─ </span>
          {g.title}
        </h2>
        <div className="pt-map__ctl">
          <div role="group" aria-label={g.view.label} className="pt-seg">
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                className="pt-seg__b"
                aria-pressed={view === v}
                onClick={() => changeView(v)}
              >
                {g.view[v]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="pt-btn"
            aria-pressed={paused}
            onClick={togglePause}
          >
            <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span>{' '}
            {paused ? g.live.resume : g.live.pause}
          </button>
          {paused ? (
            <span className="pt-paused" role="status">
              {g.live.paused}
              {held > 0 ? (
                <span className="pt-paused__n">
                  {' '}
                  · {held} {g.live.held}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="pt-dim pt-livemark">
              <span className="pt-pulse" aria-hidden="true">
                ●
              </span>{' '}
              {ui.shell.live}
            </span>
          )}
        </div>
      </header>

      {!compact ? (
        <ol className="pt-chips" aria-label={g.gatesTitle}>
          {stopped.map(({ gate, n }) => (
            <li key={gate.id}>
              <button
                type="button"
                className="pt-chip"
                data-n={n > 0 ? 'some' : 'none'}
                aria-pressed={hotGate === gate.id}
                title={gate.passes}
                onClick={() => setHotGate((h) => (h === gate.id ? null : gate.id))}
              >
                <span className="pt-gate">{gate.id}</span> {gate.name}{' '}
                <strong>{n}</strong>
              </button>
            </li>
          ))}
        </ol>
      ) : null}

      {narrow && st.sel ? (
        <ol className="pt-route" aria-label={g.pane.youAreHere}>
          {routeChips.map((c, i) => (
            <li key={`${c.kind}-${i}`}>
              {c.id ? (
                <button
                  type="button"
                  className="pt-chiplink"
                  data-kind={c.kind}
                  aria-pressed={st.sel === c.id}
                  onClick={() => st.select(c.id!)}
                >
                  {c.text}
                </button>
              ) : (
                <span className="pt-chiplink" data-kind={c.kind}>
                  {c.text}
                </span>
              )}
              {i < routeChips.length - 1 ? <span aria-hidden="true"> ▸</span> : null}
            </li>
          ))}
        </ol>
      ) : null}

      <div className="pt-stage" data-pane={compact ? 'none' : 'side'}>
        <div className="pt-stage__main">
          {effective === 'table' ? (
            <TableView p={p} work={work} pool={pool} sel={st.sel} onSelect={st.select} />
          ) : effective === 'tree' || (narrow && effective === 'map') ? (
            <div className="pt-stack">
              {showWork ? (
                <div>
                  <h3 className="pt-col-h">{g.demand}</h3>
                  {outline('work')}
                </div>
              ) : null}
              {showPool ? (
                <div>
                  <h3 className="pt-col-h">{g.supply}</h3>
                  {outline('pool')}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              className="pt-cols"
              data-only={only ?? 'both'}
              style={{ '--rows': rowsMax } as React.CSSProperties}
            >
              {showWork ? (
                <div className="pt-col">
                  <h3 className="pt-col-h">{g.demand}</h3>
                  {outline('work')}
                </div>
              ) : null}
              {showWork && showPool ? (
                <div className="pt-col pt-col--wires">
                  <h3 className="pt-col-h">{g.gatesTitle}</h3>
                  <Wires
                    wires={wires}
                    rows={rowsMax}
                    graph={graph}
                    live={live}
                    ui={ui}
                    hot={hot}
                    hotGate={hotGate}
                    destName={destName}
                    token={token}
                    onSelect={st.select}
                  />
                </div>
              ) : null}
              {showPool ? (
                <div className="pt-col">
                  <h3 className="pt-col-h">{g.supply}</h3>
                  {outline('pool')}
                </div>
              ) : null}
            </div>
          )}
        </div>
        {!compact ? pane : null}
      </div>
    </section>
  );
});

export type { Cell };
