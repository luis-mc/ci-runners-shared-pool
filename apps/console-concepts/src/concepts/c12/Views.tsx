// The tree view, the table view and the side pane of the Gate Board: equal content to the map.
import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { JobNode, MachineNode, ScreenId } from '../../screens.ts';
import type { MapContext } from './Board.tsx';
import {
  MACHINE_GLYPH,
  RUNNER_GLYPH,
  blocks,
  gateKey,
  reasonGlyph,
  type Pick,
} from './model.ts';

// ---------------------------------------------------------------------------------------------- tree

interface TNode {
  id: string;
  label: ReactNode;
  text: string;
  pick: Pick | null;
  children: TNode[];
}

function jobWire(c: MapContext, id: string): string {
  const { ui, shape, live } = c;
  const g = ui.graph;
  const j = live.jobs[id];
  const n = shape.byId.get(id) as JobNode | undefined;
  if (!j || !n) return '';
  const m = j.machine ? shape.byId.get(j.machine)?.name : null;
  if (j.state === 'running')
    return `${g.jobState.running} ▸ ${m ?? ''} ${j.slot ? (shape.byId.get(j.slot)?.name ?? '') : ''}`;
  if (j.state === 'starting') return `${g.jobState.starting} ▸ ${m ?? ''}`;
  if (j.state !== 'queued') return g.jobState[j.state];
  const gate = j.gate ? c.graph.gates.order.find((x) => x.id === j.gate) : null;
  const loose = n.labels
    .map((name) => shape.labels.find((l) => l.name === name))
    .find((l) => l && l.carriedBy === 0);
  const why = j.reason ? g.reasons[j.reason].short : '';
  const head = gate ? `${g.gateWord} ${gate.id} ${gate.name}: ${why}` : why;
  if (loose) return `${head} · ${g.nodeKind.label} ${loose.name}: ${g.looseLabel}`;
  return `${head}${m ? ` ▸ ${m} #${j.place ?? ''}` : ''}`;
}

function buildTree(c: MapContext): TNode[] {
  const { ui, shape, live } = c;
  const g = ui.graph;
  const supply: TNode[] = shape.systems.map((s) => ({
    id: s.id,
    label: <strong>{s.name}</strong>,
    text: s.name,
    pick: { kind: 'system', id: s.id },
    children: shape.machines
      .filter((m) => m.parent === s.id)
      .map((m) => {
        const ml = live.machines[m.id]!;
        const tickets = live.tickets.filter((t) => t.to === m.id);
        const runnerKids = shape.runnersOf(m.id).map<TNode>((r) => ({
          id: `t:${r.id}`,
          text: r.name,
          pick: null,
          label: (
            <>
              <span aria-hidden="true">
                {RUNNER_GLYPH[live.runners[r.id] ?? r.state]}
              </span>{' '}
              {r.name}{' '}
              <span className="c12-dim">
                {g.runnerState[live.runners[r.id] ?? r.state]}
              </span>
            </>
          ),
          children: [],
        }));
        return {
          id: m.id,
          text: m.name,
          pick: { kind: 'machine', id: m.id },
          label: (
            <>
              <strong>{m.name}</strong>{' '}
              <span
                data-tone={
                  ml.state === 'offline' || ml.overBudget
                    ? 'problem'
                    : ml.state === 'drained'
                      ? 'warn'
                      : 'ok'
                }
              >
                <span aria-hidden="true">
                  {ml.overBudget ? '✕' : MACHINE_GLYPH[ml.state]}
                </span>{' '}
                {ml.overBudget ? g.fold.overBudget : g.machineState[ml.state]}
              </span>{' '}
              <span className="c12-dim">
                {ml.load ?? '—'}% / {m.loadBudget}%
              </span>
            </>
          ),
          children: [
            ...shape.slotsOf(m.id).map<TNode>((s) => {
              const jid = live.slots[s.id];
              const job = jid ? shape.byId.get(jid) : null;
              return {
                id: s.id,
                text: `${g.nodeKind.slot} ${s.n}`,
                pick: { kind: 'slot', id: s.id },
                label: (
                  <>
                    <span aria-hidden="true">{job ? '▶' : '○'}</span> {g.nodeKind.slot}{' '}
                    {s.n} <span className="c12-dim">{g.slot.kind[s.slotKind]}</span>{' '}
                    {job ? `${g.slot.heldBy} ${job.name}` : g.slot.free}
                  </>
                ),
                children: [],
              };
            }),
            ...tickets.map<TNode>((t) => ({
              id: `t:${t.id}`,
              text: shape.byId.get(t.from)?.name ?? '',
              pick: { kind: 'job', id: t.from },
              label: (
                <>
                  <span aria-hidden="true">◷</span> {g.edgeKind.ticket} #{t.place}{' '}
                  {shape.byId.get(t.from)?.name}{' '}
                  <span className="c12-dim">{g.reasons[t.reason].short}</span>
                </>
              ),
              children: [],
            })),
            ...(runnerKids.length
              ? [
                  {
                    id: `t:${m.id}:runners`,
                    text: g.nodeKind.runner,
                    pick: null,
                    label: (
                      <>
                        {g.nodeKind.runner}{' '}
                        <span className="c12-dim">{runnerKids.length}</span>
                      </>
                    ),
                    children: runnerKids,
                  } satisfies TNode,
                ]
              : []),
          ],
        } satisfies TNode;
      }),
  }));

  const demand: TNode[] = shape.repos.map((r) => {
    const mine = shape.jobs.filter((j) => shape.repoOf(j.id)?.id === r.id);
    const open = mine.filter((j) =>
      ['queued', 'starting', 'running'].includes(live.jobs[j.id]?.state ?? ''),
    );
    const done = mine.filter((j) => live.jobs[j.id]?.state === 'done');
    const kid = (j: JobNode): TNode => {
      const jl = live.jobs[j.id]!;
      const reason = jl.reason ?? (jl.state === 'starting' ? 'starting' : null);
      return {
        id: j.id,
        text: j.name,
        pick: { kind: 'job', id: j.id },
        label: (
          <>
            <span aria-hidden="true">
              {jl.state === 'done' ? RES_GLYPH(jl.result) : reasonGlyph(reason)}
            </span>{' '}
            {j.name}{' '}
            <span className="c12-dim">
              {jobWire(c, j.id) || (jl.result ? g.result[jl.result] : '')}
            </span>
          </>
        ),
        children: [],
      };
    };
    return {
      id: r.id,
      text: r.name,
      pick: { kind: 'repository', id: r.id },
      label: (
        <>
          <strong>{r.name}</strong>{' '}
          <span data-tone={r.poolOn ? 'ok' : r.leftInstallation ? 'problem' : 'off'}>
            <span aria-hidden="true">
              {r.poolOn ? '✓' : r.leftInstallation ? '✕' : '○'}
            </span>{' '}
            {r.poolOn ? ui.poolOn : ui.poolOff}
          </span>{' '}
          <span className="c12-dim">{open.length}</span>
        </>
      ),
      children: [
        ...open.map(kid),
        ...(done.length
          ? [
              {
                id: `t:${r.id}:done`,
                text: g.jobState.done,
                pick: null,
                label: (
                  <>
                    {g.jobState.done} <span className="c12-dim">{done.length}</span>
                  </>
                ),
                children: done.slice(0, 6).map(kid),
              } satisfies TNode,
            ]
          : []),
      ],
    };
  });

  const labels: TNode[] = shape.labels.map((l) => ({
    id: l.id,
    text: l.name,
    pick: { kind: 'label', id: l.id },
    label: (
      <>
        <code>{l.name}</code>{' '}
        <span className="c12-dim">
          {g.carriedBy} {l.carriedBy} · {g.wantedBy} {l.wantedBy}
        </span>
        {l.carriedBy === 0 ? (
          <span data-tone="problem">
            {' '}
            <span aria-hidden="true">⊘</span> {g.looseLabel}
          </span>
        ) : null}
      </>
    ),
    children: [],
  }));

  return [
    {
      id: 'root:supply',
      text: g.supply,
      pick: null,
      label: <strong>{g.supply}</strong>,
      children: supply,
    },
    {
      id: 'root:demand',
      text: g.demand,
      pick: null,
      label: <strong>{g.demand}</strong>,
      children: demand,
    },
    {
      id: 'root:labels',
      text: g.nodeKind.label,
      pick: null,
      label: <strong>{g.nodeKind.label}</strong>,
      children: labels,
    },
  ];
}

const RES_GLYPH = (r: string | null) =>
  r === 'success'
    ? '✓'
    : r === 'cancelled'
      ? '○'
      : r === 'timed_out'
        ? '◔'
        : r
          ? '✕'
          : '·';

interface Row {
  node: TNode;
  level: number;
  prefix: string;
  setsize: number;
  pos: number;
}

export function TreeView({ c }: { c: MapContext }) {
  const tree = useMemo(() => buildTree(c), [c]);
  const [closed, setClosed] = useState<ReadonlySet<string>>(
    () => new Set(['root:labels']),
  );
  const [cur, setCur] = useState<string>('');
  const ref = useRef<HTMLUListElement>(null);
  const isOpen = (id: string) => !closed.has(id);

  const rows: Row[] = [];
  const walk = (list: TNode[], level: number, trail: string) => {
    list.forEach((node, i) => {
      const last = i === list.length - 1;
      rows.push({
        node,
        level,
        prefix: level === 0 ? '' : `${trail}${last ? '└─ ' : '├─ '}`,
        setsize: list.length,
        pos: i + 1,
      });
      if (node.children.length && isOpen(node.id))
        walk(
          node.children,
          level + 1,
          level === 0 ? '' : `${trail}${last ? '   ' : '│  '}`,
        );
    });
  };
  walk(tree, 0, '');
  const active = rows.some((r) => r.node.id === cur) ? cur : (rows[0]?.node.id ?? '');
  const parentOf = new Map<string, string>();
  const index = (list: TNode[], p: string | null) =>
    list.forEach((n) => {
      if (p) parentOf.set(n.id, p);
      index(n.children, n.id);
    });
  index(tree, null);

  const focus = (id: string) => {
    setCur(id);
    ref.current?.querySelector<HTMLElement>(`[data-tid="${CSS.escape(id)}"]`)?.focus();
  };
  const toggle = (id: string, open: boolean) =>
    setClosed((s) => {
      const n = new Set(s);
      if (open) n.delete(id);
      else n.add(id);
      return n;
    });

  const onKey = (e: KeyboardEvent<HTMLLIElement>, r: Row) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const i = rows.indexOf(r);
    const has = r.node.children.length > 0;
    switch (e.key) {
      case 'ArrowDown':
        if (rows[i + 1]) focus(rows[i + 1]!.node.id);
        break;
      case 'ArrowUp':
        if (rows[i - 1]) focus(rows[i - 1]!.node.id);
        break;
      case 'Home':
        focus(rows[0]!.node.id);
        break;
      case 'End':
        focus(rows[rows.length - 1]!.node.id);
        break;
      case 'ArrowRight':
        if (has && !isOpen(r.node.id)) toggle(r.node.id, true);
        else if (has) focus(r.node.children[0]!.id);
        break;
      case 'ArrowLeft':
        if (has && isOpen(r.node.id)) toggle(r.node.id, false);
        else if (parentOf.get(r.node.id)) focus(parentOf.get(r.node.id)!);
        break;
      case 'Enter':
      case ' ':
        if (r.node.pick) c.setPick(r.node.pick);
        else if (has) toggle(r.node.id, !isOpen(r.node.id));
        break;
      default: {
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const ch = e.key.toLowerCase();
          const hit =
            rows.slice(i + 1).find((x) => x.node.text.toLowerCase().startsWith(ch)) ??
            rows.find((x) => x.node.text.toLowerCase().startsWith(ch));
          if (hit) focus(hit.node.id);
          break;
        }
        return;
      }
    }
    e.preventDefault();
  };

  return (
    <ul className="c12-tree" role="tree" aria-label={c.ui.graph.title} ref={ref}>
      {rows.map((r) => {
        const has = r.node.children.length > 0;
        const sel =
          r.node.pick &&
          c.pick &&
          r.node.pick.kind === c.pick.kind &&
          r.node.pick.id === c.pick.id;
        return (
          <li
            key={r.node.id}
            role="treeitem"
            aria-level={r.level + 1}
            aria-setsize={r.setsize}
            aria-posinset={r.pos}
            aria-expanded={has ? isOpen(r.node.id) : undefined}
            aria-selected={r.node.pick ? Boolean(sel) : undefined}
            data-tid={r.node.id}
            data-root={r.level === 0 ? 'true' : undefined}
            data-selected={sel ? 'true' : undefined}
            tabIndex={r.node.id === active ? 0 : -1}
            onKeyDown={(e) => {
              if (e.target === e.currentTarget) onKey(e, r);
            }}
            onFocus={(e) => {
              if (e.target === e.currentTarget) setCur(r.node.id);
            }}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              if (r.node.pick) c.setPick(r.node.pick);
              if (has) toggle(r.node.id, !isOpen(r.node.id));
            }}
          >
            <span className="c12-tree__prefix" aria-hidden="true">
              {r.prefix}
              {has ? (isOpen(r.node.id) ? '▾ ' : '▸ ') : '· '}
            </span>
            <span className="c12-tree__label">{r.node.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------------------------- table

export function TableView({ c }: { c: MapContext }) {
  const { ui, shape, live, graph, setPick } = c;
  const g = ui.graph;
  const jobs = shape.jobs.filter((j) => {
    const s = live.jobs[j.id]?.state;
    return s === 'queued' || s === 'starting' || s === 'running';
  });
  return (
    <div className="c12-tables">
      <table className="c12-table">
        <caption>{g.nodeKind.job}</caption>
        <thead>
          <tr>
            <th scope="col">{g.nodeKind.job}</th>
            <th scope="col">{g.nodeKind.repository}</th>
            <th scope="col">{ui.columns.status}</th>
            <th scope="col">{g.gateWord}</th>
            <th scope="col">{ui.actions.why}</th>
            <th scope="col">{g.nodeKind.machine}</th>
            <th scope="col">{g.facts.place}</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => {
            const jl = live.jobs[j.id]!;
            const gate = jl.gate ? graph.gates.order.find((x) => x.id === jl.gate) : null;
            const reason = jl.reason ?? (jl.state === 'starting' ? 'starting' : null);
            return (
              <tr key={j.id} data-picked={c.pick?.id === j.id ? 'true' : undefined}>
                <th scope="row">
                  <button
                    type="button"
                    className="c12-link"
                    onClick={() => setPick({ kind: 'job', id: j.id })}
                  >
                    {j.name}
                  </button>
                </th>
                <td>{shape.repoOf(j.id)?.name}</td>
                <td>
                  <span aria-hidden="true">{reasonGlyph(reason)}</span>{' '}
                  {g.jobState[jl.state]}
                </td>
                <td>
                  {gate
                    ? `${gate.id} ${gate.name}`
                    : jl.state === 'starting'
                      ? `7 ${graph.gates.order[6]!.name}`
                      : '—'}
                </td>
                <td>{reason ? g.reasons[reason].short : '—'}</td>
                <td>{jl.machine ? shape.byId.get(jl.machine)?.name : '—'}</td>
                <td>{jl.place ?? '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <table className="c12-table">
        <caption>{g.nodeKind.machine}</caption>
        <thead>
          <tr>
            <th scope="col">{g.nodeKind.machine}</th>
            <th scope="col">{ui.columns.status}</th>
            <th scope="col">{g.facts.load}</th>
            <th scope="col">{g.facts.slots}</th>
            <th scope="col">{g.facts.tickets}</th>
          </tr>
        </thead>
        <tbody>
          {shape.machines.map((m) => {
            const ml = live.machines[m.id]!;
            return (
              <tr key={m.id}>
                <th scope="row">
                  <button
                    type="button"
                    className="c12-link"
                    onClick={() => setPick({ kind: 'machine', id: m.id })}
                  >
                    {m.name}
                  </button>
                </th>
                <td>
                  <span aria-hidden="true">
                    {ml.overBudget ? '✕' : MACHINE_GLYPH[ml.state]}
                  </span>{' '}
                  {ml.overBudget ? g.fold.overBudget : g.machineState[ml.state]}
                </td>
                <td>
                  {ml.load ?? '—'}% / {m.loadBudget}%
                </td>
                <td>
                  {ml.slotsUsed} / {m.slots}
                </td>
                <td>{ml.tickets}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pane

export function Pane({
  c,
  open,
  placeholder = true,
}: {
  c: MapContext;
  open: (s: ScreenId) => void;
  placeholder?: boolean;
}) {
  const { ui, shape, live, graph, pick, setPick } = c;
  const g = ui.graph;
  if (!pick)
    return placeholder ? (
      <aside className="c12-pane" aria-label={g.pane.title} data-empty="true">
        <h2 className="c12-pane__title">{g.pane.title}</h2>
        <p className="c12-dim">
          <span aria-hidden="true">▸</span> {g.pane.pick}
        </p>
      </aside>
    ) : null;
  const node = pick.kind === 'gate' ? null : shape.byId.get(pick.id);
  const fact = (k: string, v: ReactNode) => (
    <div key={k}>
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
  const jobBtn = (id: string) => (
    <button
      key={id}
      type="button"
      className="c12-link"
      onClick={() => setPick({ kind: 'job', id })}
    >
      {shape.byId.get(id)?.name}
    </button>
  );
  let title = node?.name ?? '';
  let kind: string = node ? g.nodeKind[node.kind] : g.gateWord;
  let body: ReactNode = null;
  let target: ScreenId | null = null;

  if (pick.kind === 'job' && node?.kind === 'job') {
    const j = live.jobs[node.id]!;
    const repo = shape.repoOf(node.id);
    const gate = j.gate ? graph.gates.order.find((x) => x.id === j.gate) : null;
    const reason = j.reason ?? (j.state === 'starting' ? 'starting' : null);
    target = 'jobs';
    body = (
      <>
        <p
          className="c12-pane__state"
          data-tone={j.state === 'running' ? 'info' : 'warn'}
        >
          <span aria-hidden="true">{reasonGlyph(reason)}</span> {g.jobState[j.state]}
          {reason ? ` · ${g.reasons[reason].long}` : ''}
        </p>
        <dl className="c12-facts">
          {fact(g.nodeKind.repository, repo?.name)}
          {fact(g.nodeKind.run, `#${shape.runId(node.id) ?? ''}`)}
          {gate ? fact(g.gateWord, `${gate.id}. ${gate.name}`) : null}
          {fact(
            g.facts.labels,
            node.labels.map((l) => <code key={l}>{l} </code>),
          )}
          {node.target ? fact(g.facts.target, ui.os[node.target]) : null}
          {j.machine ? fact(g.nodeKind.machine, shape.byId.get(j.machine)?.name) : null}
          {j.place ? fact(g.facts.place, j.place) : null}
          {j.slot ? fact(g.nodeKind.slot, shape.byId.get(j.slot)?.name) : null}
        </dl>
        <PathLine c={c} id={node.id} />
      </>
    );
  } else if (pick.kind === 'machine' && node?.kind === 'machine') {
    const m = node as MachineNode;
    const ml = live.machines[m.id]!;
    target = 'machine';
    body = (
      <>
        <p
          className="c12-pane__state"
          data-tone={
            ml.state === 'offline' || ml.overBudget
              ? 'problem'
              : ml.state === 'drained'
                ? 'warn'
                : 'ok'
          }
        >
          <span aria-hidden="true">{ml.overBudget ? '✕' : MACHINE_GLYPH[ml.state]}</span>{' '}
          {ml.overBudget ? g.fold.overBudget : g.machineState[ml.state]}
        </p>
        <p className="c12-pane__meter">
          <span className="c12-dim">{g.facts.load}</span>{' '}
          <span aria-hidden="true">{blocks(ml.load ?? 0, 14)}</span> {ml.load ?? '—'}%{' '}
          <span className="c12-dim">/ {m.loadBudget}%</span>
        </p>
        <dl className="c12-facts">
          {fact(
            g.facts.poolSize,
            m.poolSize ? `${m.poolSize.cpus} · ${m.poolSize.memoryGib} GiB` : '—',
          )}
          {fact(g.facts.slots, `${ml.slotsUsed} / ${m.slots}`)}
          {fact(g.facts.tickets, ml.tickets)}
          {fact(g.nodeKind.runner, shape.runnersOf(m.id).length)}
        </dl>
        <ul className="c12-list">
          {live.tickets
            .filter((t) => t.to === m.id)
            .map((t) => (
              <li key={t.id}>
                #{t.place} {jobBtn(t.from)}{' '}
                <span className="c12-dim">{g.reasons[t.reason].short}</span>
              </li>
            ))}
        </ul>
      </>
    );
  } else if (pick.kind === 'repository' && node?.kind === 'repository') {
    target = 'repositories';
    const mine = shape.jobs.filter(
      (j) =>
        shape.repoOf(j.id)?.id === node.id &&
        ['queued', 'starting', 'running'].includes(live.jobs[j.id]?.state ?? ''),
    );
    body = (
      <>
        <p
          className="c12-pane__state"
          data-tone={node.poolOn ? 'ok' : node.leftInstallation ? 'problem' : 'off'}
        >
          <span aria-hidden="true">
            {node.poolOn ? '✓' : node.leftInstallation ? '✕' : '○'}
          </span>{' '}
          {node.poolOn ? ui.poolOn : ui.poolOff} · {g.routing[node.routing]}
        </p>
        <dl className="c12-facts">
          {fact(ui.columns.priority, ui.priority[node.priority])}
          {fact(ui.columns.parallelLimit, node.parallelLimit ?? ui.noLimit)}
        </dl>
        <ul className="c12-list">
          {mine.map((j) => (
            <li key={j.id}>
              {jobBtn(j.id)}{' '}
              <span className="c12-dim">{g.jobState[live.jobs[j.id]!.state]}</span>
            </li>
          ))}
        </ul>
      </>
    );
  } else if (pick.kind === 'slot' && node?.kind === 'slot') {
    const jid = live.slots[node.id];
    target = 'machine';
    body = (
      <dl className="c12-facts">
        {fact(g.nodeKind.machine, shape.byId.get(node.parent ?? '')?.name)}
        {fact(g.facts.slots, `${node.n} · ${g.slot.kind[node.slotKind]}`)}
        {fact(g.slot.heldBy, jid ? jobBtn(jid) : g.slot.free)}
      </dl>
    );
  } else if (pick.kind === 'label' && node?.kind === 'label') {
    body = (
      <>
        <p
          className="c12-pane__state"
          data-tone={node.carriedBy === 0 ? 'problem' : 'ok'}
        >
          <span aria-hidden="true">{node.carriedBy === 0 ? '⊘' : '✓'}</span>{' '}
          {node.carriedBy === 0 ? g.looseLabel : `${g.carriedBy} ${node.carriedBy}`}
        </p>
        <dl className="c12-facts">
          {fact(g.carriedBy, node.carriedBy)}
          {fact(g.wantedBy, node.wantedBy)}
        </dl>
      </>
    );
  } else if (pick.kind === 'gate') {
    const gid = Number(pick.id.replace('gate-', ''));
    const gate = graph.gates.order.find((x) => x.id === gid);
    title = gate ? `${gate.id}. ${gate.name}` : '';
    kind = g.gateWord;
    body = gate ? (
      <>
        <p>{gate.passes}</p>
        <ul className="c12-list">
          {gate.reasons.map((r) => (
            <li key={r}>
              <span aria-hidden="true">{reasonGlyph(r)}</span> {g.reasons[r].short}
            </li>
          ))}
        </ul>
        <ul className="c12-list">
          {(live.stopped[gate.id] ?? []).map((id) => (
            <li key={id}>{jobBtn(id)}</li>
          ))}
        </ul>
      </>
    ) : null;
  } else if (pick.kind === 'system' && node) {
    body = (
      <ul className="c12-list">
        {shape.machines
          .filter((m) => m.parent === node.id)
          .map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="c12-link"
                onClick={() => setPick({ kind: 'machine', id: m.id })}
              >
                {m.name}
              </button>
            </li>
          ))}
      </ul>
    );
  }

  return (
    <aside className="c12-pane" aria-label={g.pane.title} data-kind={pick.kind}>
      <header className="c12-pane__head">
        <p className="c12-pane__kind">{kind}</p>
        <h2 className="c12-pane__title">{title}</h2>
        <button
          type="button"
          className="c12-btn c12-pane__close"
          onClick={() => setPick(null)}
        >
          {g.pane.close}
        </button>
      </header>
      {body}
      {target ? (
        <button
          type="button"
          className="c12-btn c12-btn--primary"
          onClick={() => open(target!)}
        >
          {g.pane.open} <span aria-hidden="true">↵</span>
        </button>
      ) : null}
    </aside>
  );
}

/** The path of a job as text: repository, gate, machine, slot. The picture's equal in words. */
function PathLine({ c, id }: { c: MapContext; id: string }) {
  const { shape, live, ui, graph } = c;
  const j = live.jobs[id]!;
  const repo = shape.repoOf(id);
  const gate = j.gate ? graph.gates.order.find((x) => x.id === j.gate) : null;
  const steps = [
    repo?.name,
    gate ? `${gate.id} ${gate.name}` : null,
    j.machine ? shape.byId.get(j.machine)?.name : null,
    j.slot ? shape.byId.get(j.slot)?.name : null,
  ].filter(Boolean);
  return (
    <p className="c12-pathline">
      <span className="c12-dim">{ui.graph.pane.youAreHere}</span> {steps.join(' ▸ ')}
    </p>
  );
}

export { gateKey };
