// Concept 11 Tree: the map. Work on the left, pool on the right, wires between. Three equal views (map, tree, table)
// of the same data, one switch, remembered. A side pane for the chosen node. A pause with a lasting mark.
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Ui } from '../../data.ts';
import { indexGraph } from '../../graph.ts';
import type { ConceptProps, GraphNode, MachineNode, PoolGraph } from '../../screens.ts';
import {
  buildWires,
  machineWorst,
  metaOf,
  poolRows,
  workRows,
  worstOf,
  type Row,
  type Scope,
  type Worst,
} from './model.ts';
import {
  GLYPH,
  JumpContext,
  describe,
  keep,
  remember,
  useLive,
  useMedia,
  type Cell,
  type Tone,
} from './parts.tsx';
import { TreeList, Wires, useToken } from './tree.tsx';

type View = 'map' | 'tree' | 'table';
const VIEWS: readonly View[] = ['map', 'tree', 'table'];
const STORE = 'c11.view';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href'>;

// ------------------------------------------------------------------------------------------ the pane

function pathOf(
  graph: PoolGraph,
  ui: Ui,
  id: string,
  live: ReturnType<typeof useLive>['live'],
) {
  const idx = indexGraph(graph);
  const meta = metaOf(graph);
  const node = idx.byId.get(id);
  const steps: { text: string; kind: string }[] = [];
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
    if (repo) steps.push({ text: repo.name, kind: 'repository' });
    if (jm) steps.push({ text: `${jm.workflow} #${jm.runId}`, kind: 'run' });
    steps.push({ text: node.name, kind: 'job' });
    if (jl?.reason && jl.gate) {
      const gate = graph.gates.order.find((x) => x.id === jl.gate);
      steps.push({
        text: `${ui.graph.gateWord} ${jl.gate} ${gate?.name ?? ''}: ${graph.gates.reasons[jl.reason].long}`,
        kind: 'gate',
      });
    }
    const m = jl?.machine ? idx.byId.get(jl.machine) : undefined;
    if (m) steps.push({ text: m.name, kind: 'machine' });
    const s = jl?.slot ? idx.byId.get(jl.slot) : undefined;
    if (s?.kind === 'slot')
      steps.push({ text: `${ui.graph.nodeKind.slot} ${s.n}`, kind: 'slot' });
    const r = jl?.runner ? idx.byId.get(jl.runner) : undefined;
    if (r) steps.push({ text: r.name, kind: 'runner' });
    const loose = node.labels.filter((l) => meta.loose.has(l));
    for (const l of loose)
      steps.push({ text: `${l}: ${ui.graph.looseLabel}`, kind: 'label' });
    return steps;
  }
  for (const n of chain(node)) steps.push({ text: n.name, kind: n.kind });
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
      <aside className="c11-pane" aria-label={g.pane.title}>
        <h3 className="c11-pane__title">{g.pane.title}</h3>
        <p className="c11-dim">{g.pane.pick}</p>
        <ol className="c11-gates-legend">
          {graph.gates.order.map((x) => (
            <li key={x.id}>
              <span className="c11-gate">{x.id}</span> <strong>{x.name}</strong>{' '}
              <span className="c11-dim">{x.passes}</span>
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
      className="c11-pane"
      data-sheet={sheet ? 'true' : undefined}
      aria-label={g.pane.title}
      role={sheet ? 'dialog' : undefined}
      aria-modal={sheet ? true : undefined}
    >
      <div className="c11-pane__a">
        <div className="c11-pane__head">
          <p className="c11-kind">{g.nodeKind[node.kind]}</p>
          <button ref={closeRef} type="button" className="c11-btn" onClick={onClose}>
            {g.pane.close}
          </button>
        </div>
        <h3 className="c11-pane__title" data-tone={cell.tone}>
          <span aria-hidden="true">{cell.glyph}</span> {node.name}
        </h3>
        <p className="c11-pane__state" data-tone={cell.tone}>
          {cell.word || cell.meta}
        </p>
        <Link className="c11-btn c11-btn--primary" to={dest}>
          {g.pane.open} <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="c11-pane__b">
        <dl className="c11-facts">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <h4 className="c11-pane__sub">{g.pane.youAreHere}</h4>
        <ol className="c11-path">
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
      className="c11-link"
      aria-pressed={sel === id}
      onClick={() => onSelect(id)}
    >
      {text}
    </button>
  );
  return (
    <div className="c11-tables">
      <table className="c11-table">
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
      <table className="c11-table">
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

export interface MapProps {
  p: P;
  scope?: Scope;
  /** Marks after rows (a suggestion acts here): node id to text. */
  marks?: Readonly<Record<string, string>>;
  /** Show only one outline. */
  only?: 'work' | 'pool';
  /** A pool row to add (the new machine of the wizard). */
  extraPool?: React.ReactNode;
  /** Keep the controls out: a local piece of the map. */
  compact?: boolean;
  id: string;
}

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

export function TreeMap({
  p,
  scope = { kind: 'all' },
  marks,
  only,
  compact,
  id,
}: MapProps) {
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
  const jump = useContext(JumpContext);
  const setFoldRef = st.setFold;
  useEffect(() => {
    if (!jump) return;
    const n = idx.byId.get(jump.id);
    if (!n) return;
    const open: Record<string, boolean> = {};
    let cur = n.parent ? idx.byId.get(n.parent) : undefined;
    while (cur) {
      open[cur.id] = true;
      cur = cur.parent ? idx.byId.get(cur.parent) : undefined;
    }
    // a job sits under its repository on the work side
    const jm = metaOf(graph).jobs.get(n.id);
    if (jm) open[jm.repo] = true;
    setFoldRef((f) => ({ ...f, ...open }));
    st.select(n.id);
    const id = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-key$=":${CSS.escape(n.id)}"]`,
      );
      el?.scrollIntoView({ block: 'center' });
      el?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump]);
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
      className="c11-map"
      aria-labelledby={`${id}-h`}
      data-compact={compact ? 'true' : undefined}
    >
      <header className="c11-map__bar">
        <h2 id={`${id}-h`} className="c11-map__title">
          <span aria-hidden="true">┌─ </span>
          {g.title}
        </h2>
        <div className="c11-map__ctl">
          <div role="group" aria-label={g.view.label} className="c11-seg">
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                className="c11-seg__b"
                aria-pressed={view === v}
                onClick={() => changeView(v)}
              >
                {g.view[v]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="c11-btn"
            aria-pressed={paused}
            onClick={togglePause}
          >
            <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span>{' '}
            {paused ? g.live.resume : g.live.pause}
          </button>
          {paused ? (
            <span className="c11-paused" role="status">
              {g.live.paused}
              {held > 0 ? (
                <span className="c11-paused__n">
                  {' '}
                  · {held} {g.live.held}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="c11-dim c11-livemark">
              <span className="c11-pulse" aria-hidden="true">
                ●
              </span>{' '}
              {ui.shell.live}
            </span>
          )}
        </div>
      </header>

      {!compact ? (
        <ol className="c11-chips" aria-label={g.gatesTitle}>
          {stopped.map(({ gate, n }) => (
            <li key={gate.id}>
              <button
                type="button"
                className="c11-chip"
                data-n={n > 0 ? 'some' : 'none'}
                aria-pressed={hotGate === gate.id}
                title={gate.passes}
                onClick={() => setHotGate((h) => (h === gate.id ? null : gate.id))}
              >
                <span className="c11-gate">{gate.id}</span> {gate.name}{' '}
                <strong>{n}</strong>
              </button>
            </li>
          ))}
        </ol>
      ) : null}

      <div className="c11-stage" data-pane={compact ? 'none' : 'side'}>
        <div className="c11-stage__main">
          {effective === 'table' ? (
            <TableView p={p} work={work} pool={pool} sel={st.sel} onSelect={st.select} />
          ) : effective === 'tree' || (narrow && effective === 'map') ? (
            <div className="c11-stack">
              {showWork ? (
                <div>
                  <h3 className="c11-col-h">{g.demand}</h3>
                  {outline('work')}
                </div>
              ) : null}
              {showPool ? (
                <div>
                  <h3 className="c11-col-h">{g.supply}</h3>
                  {outline('pool')}
                </div>
              ) : null}
            </div>
          ) : (
            <div
              className="c11-cols"
              data-only={only ?? 'both'}
              style={{ '--rows': rowsMax } as React.CSSProperties}
            >
              {showWork ? (
                <div className="c11-col">
                  <h3 className="c11-col-h">{g.demand}</h3>
                  {outline('work')}
                </div>
              ) : null}
              {showWork && showPool ? (
                <div className="c11-col c11-col--wires">
                  <h3 className="c11-col-h">{g.gatesTitle}</h3>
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
                <div className="c11-col">
                  <h3 className="c11-col-h">{g.supply}</h3>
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
}

// ------------------------------------------------------------------------------------------ the folded form

type FoldBy = 'system' | 'size' | 'repository';

interface Group {
  id: string;
  name: string;
  machines: MachineNode[];
  jobs: number;
  worst: Worst;
  over: number;
  offline: number;
}

const SIZE_ORDER = ['small', 'medium', 'large', 'xl'] as const;

export function groupBig(graph: PoolGraph, by: FoldBy, ui: Ui): Group[] {
  const big = graph.big;
  const idx = indexGraph(big);
  const machines = big.nodes.filter((n): n is MachineNode => n.kind === 'machine');
  const machineOfJob = new Map<string, string>();
  for (const e of big.edges) {
    if (e.kind === 'ticket') machineOfJob.set(e.from, e.to);
    if (e.kind === 'holds') machineOfJob.set(e.to, e.from.replace(/-s\d+$/, ''));
  }
  const jobsOfMachine = new Map<string, number>();
  for (const m of machineOfJob.values())
    jobsOfMachine.set(m, (jobsOfMachine.get(m) ?? 0) + 1);
  const groups = new Map<string, Group>();
  const touch = (id: string, name: string) => {
    let gr = groups.get(id);
    if (!gr) {
      gr = { id, name, machines: [], jobs: 0, worst: 'online', over: 0, offline: 0 };
      groups.set(id, gr);
    }
    return gr;
  };
  const add = (gr: Group, m: MachineNode) => {
    gr.machines.push(m);
    gr.jobs += jobsOfMachine.get(m.id) ?? 0;
    const w = machineWorst(m);
    gr.worst = worstOf(gr.worst, w);
    if (w === 'over') gr.over += 1;
    if (w === 'offline') gr.offline += 1;
  };
  if (by === 'system') {
    for (const m of machines) {
      const sys = m.parent ? idx.byId.get(m.parent) : undefined;
      add(touch(sys?.id ?? 'none', sys?.name ?? ''), m);
    }
  } else if (by === 'size') {
    for (const m of machines) {
      const sizes = (idx.children.get(m.id) ?? [])
        .filter((n) => n.kind === 'runner')
        .map((n) => (n.kind === 'runner' ? n.size : null));
      let top = -1;
      for (const s of sizes) if (s) top = Math.max(top, SIZE_ORDER.indexOf(s));
      const key = top < 0 ? 'none' : SIZE_ORDER[top]!;
      add(
        touch(key, top < 0 ? '—' : ui.graph.size[key as (typeof SIZE_ORDER)[number]]),
        m,
      );
    }
  } else {
    // by repository: a machine belongs to the repository that holds most of its jobs
    const repoOfJob = metaRepo(big);
    const best = new Map<string, Map<string, number>>();
    for (const [job, m] of machineOfJob) {
      const r = repoOfJob.get(job);
      if (!r) continue;
      const per = best.get(m) ?? new Map<string, number>();
      per.set(r, (per.get(r) ?? 0) + 1);
      best.set(m, per);
    }
    for (const m of machines) {
      const per = best.get(m.id);
      const top = per
        ? [...per.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
        : undefined;
      const repo = top ? idx.byId.get(top) : undefined;
      add(touch(repo?.id ?? 'none', repo?.name ?? '—'), m);
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function metaRepo(body: PoolGraph['big']): Map<string, string> {
  const idx = indexGraph(body);
  const out = new Map<string, string>();
  for (const n of body.nodes) {
    if (n.kind !== 'job') continue;
    const run = n.parent ? idx.byId.get(n.parent) : undefined;
    const wf = run?.parent ? idx.byId.get(run.parent) : undefined;
    if (wf?.parent) out.set(n.id, wf.parent);
  }
  return out;
}

const WORST_TONE: Record<Worst, Tone> = {
  offline: 'problem',
  over: 'problem',
  drained: 'warn',
  busy: 'info',
  online: 'ok',
};

export function FoldedPool({ p, id }: { p: P; id: string }) {
  const { ui } = p;
  const g = ui.graph;
  const { graph } = useLive();
  const [by, setBy] = useState<FoldBy>('system');
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const groups = useMemo(() => groupBig(graph, by, ui), [graph, by, ui]);
  const big = graph.big;
  const total = big.nodes.filter((n) => n.kind === 'machine').length;
  const jobs = big.nodes.filter((n) => n.kind === 'job').length;
  const word = (w: Worst) =>
    w === 'over'
      ? g.fold.overBudget
      : w === 'offline'
        ? g.machineState.offline
        : w === 'drained'
          ? g.machineState.drained
          : w === 'busy'
            ? g.machineState.busy
            : g.machineState.online;
  return (
    <section className="c11-fold" aria-labelledby={`${id}-h`}>
      <header className="c11-map__bar">
        <h2 id={`${id}-h`} className="c11-map__title">
          <span aria-hidden="true">├─ </span>
          {g.fold.folded}{' '}
          <span className="c11-dim">
            {total} {g.fold.machines} · {jobs} {g.fold.jobs}
          </span>
        </h2>
        <div role="group" aria-label={g.fold.by} className="c11-seg">
          {(['system', 'size', 'repository'] as const).map((b) => (
            <button
              key={b}
              type="button"
              className="c11-seg__b"
              aria-pressed={by === b}
              onClick={() => setBy(b)}
            >
              {g.fold[b]}
            </button>
          ))}
        </div>
      </header>
      <ul className="c11-groups">
        {groups.map((gr) => {
          const isOpen = open[`${by}:${gr.id}`] ?? false;
          const tone = WORST_TONE[gr.worst];
          return (
            <li key={gr.id} className="c11-group" data-tone={tone}>
              <button
                type="button"
                className="c11-group__head"
                aria-expanded={isOpen}
                onClick={() => setOpen((o) => ({ ...o, [`${by}:${gr.id}`]: !isOpen }))}
              >
                <span aria-hidden="true" className="c11-caret">
                  {isOpen ? '▾' : '▸'}
                </span>
                <span className="c11-name">{gr.name}</span>
                <span className="c11-meta">
                  {gr.machines.length} {g.fold.machines} · {gr.jobs} {g.fold.jobs}
                </span>
                <span className="c11-word" data-tone={tone}>
                  <span aria-hidden="true">{GLYPH[tone]}</span> {g.fold.worst}:{' '}
                  {word(gr.worst)}
                  {gr.over > 0 ? ` · ${gr.over} ${g.fold.overBudget}` : ''}
                  {gr.offline > 0 ? ` · ${gr.offline} ${g.machineState.offline}` : ''}
                </span>
                <span className="c11-dim c11-group__open">
                  {isOpen ? g.pane.close : g.fold.open}
                </span>
              </button>
              {isOpen ? (
                <ul className="c11-cells">
                  {gr.machines.map((m) => {
                    const w = machineWorst(m);
                    const t = WORST_TONE[w];
                    return (
                      <li key={m.id} data-tone={t} title={`${m.name}: ${word(w)}`}>
                        <span aria-hidden="true">{GLYPH[t]}</span> {m.name}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export type { Cell };
