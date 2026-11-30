// Concept 15 (Rack): the tree view (tree view keyboard pattern), the table view, and the wires drawn on demand.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, RefObject } from 'react';
import {
  MACHINE_GLYPH,
  RUNNER_GLYPH,
  jobGlyph,
  jobTone,
  machineMark,
  shortId,
} from './glyphs.ts';
import type { Ctx } from './parts.tsx';

// ---------------------------------------------------------------------------------------------- tree

interface TNode {
  id: string;
  /** The plain name, for typing a letter to jump. */
  name: string;
  text: string;
  tone: string;
  /** What select() receives; null for a node that only groups. */
  pick: string | null;
  kids: TNode[];
}

function buildTree(c: Ctx): TNode[] {
  const g = c.ui.graph;
  const { snap, graph } = c;
  const pool = graph.nodes.find((n) => n.kind === 'pool');
  const supply: TNode = {
    id: 'tree:pool',
    name: pool?.name ?? g.nodeKind.pool,
    text: `${g.nodeKind.pool} ${pool?.name ?? ''}`,
    tone: 'off',
    pick: null,
    kids: snap.systems.map((sys) => ({
      id: sys.id,
      name: sys.name,
      text: `${sys.name} · ${sys.machines.length} ${g.fold.machines}`,
      tone: 'off',
      pick: sys.id,
      kids: sys.machines.map((m) => {
        const mark = machineMark(m);
        return {
          id: m.id,
          name: m.name,
          text: `${mark.glyph} ${m.name} — ${m.overBudget && m.state !== 'offline' ? g.fold.overBudget : g.machineState[m.state]} · ${g.facts.load} ${m.load ?? '–'}% / ${m.budget}%`,
          tone: mark.tone,
          pick: m.id,
          kids: [
            ...m.slots.map((s) => {
              const j = s.job ? snap.jobs.get(s.job) : undefined;
              return {
                id: s.id,
                name: `${g.nodeKind.slot} ${s.n}`,
                text: `${j ? '■' : '□'} ${g.nodeKind.slot} ${s.n} ${g.slot.kind[s.kind]} — ${j ? `${g.slot.heldBy} ${shortId(j.id)} ${j.name}` : g.slot.free}`,
                tone: j ? jobTone(j.state, j.result) : 'off',
                pick: s.id,
                kids: [],
              };
            }),
            ...m.runners.map((r) => ({
              id: r.id,
              name: r.name,
              text: `${RUNNER_GLYPH[r.state]} ${r.name} — ${g.runnerState[r.state]}${r.size ? ` · ${g.size[r.size]}` : ''}`,
              tone: 'off',
              pick: r.id,
              kids: [],
            })),
          ],
        };
      }),
    })),
  };
  const jobNode = (jid: string): TNode => {
    const j = snap.jobs.get(jid)!;
    const m = j.machine ? snap.machines.get(j.machine) : null;
    const why =
      j.state === 'queued' && j.gate && j.reason
        ? ` — ${g.gateWord} ${j.gate}: ${g.reasons[j.reason].long}${m ? ` · ${m.name} #${j.place}` : ` · ✕ ${g.looseLabel}`}`
        : ` — ${g.jobState[j.state]}`;
    return {
      id: `job:${jid}`,
      name: j.name,
      text: `${jobGlyph(j.state, j.result)} ${shortId(j.id)} ${j.name}${why}`,
      tone: jobTone(j.state, j.result),
      pick: j.id,
      kids: [],
    };
  };
  const queue: TNode = {
    id: 'tree:queue',
    name: g.jobState.queued,
    text: `◷ ${g.jobState.queued} ${snap.queue.length}`,
    tone: 'warn',
    pick: null,
    kids: snap.lanes.map((lane) => ({
      id: `lane:${lane.key}`,
      name: lane.key,
      text: `${lane.key} · ${lane.jobs.length} ${g.fold.jobs}${lane.loose.length > 0 ? ` — ✕ ${g.looseLabel}` : ''}`,
      tone: lane.loose.length > 0 ? 'problem' : 'off',
      pick: null,
      kids: lane.jobs.slice(0, 60).map((j) => jobNode(j.id)),
    })),
  };
  const repos: TNode = {
    id: 'tree:repos',
    name: g.nodeKind.repository,
    text: g.nodeKind.repository,
    tone: 'off',
    pick: null,
    kids: graph.nodes
      .filter((n) => n.kind === 'repository')
      .map((r) => ({
        id: r.id,
        name: r.name,
        text: `${r.name}${r.kind === 'repository' ? ` — ${r.poolOn ? c.ui.poolOn : c.ui.poolOff}` : ''}`,
        tone: 'off',
        pick: r.id,
        kids: [...snap.jobs.values()]
          .filter(
            (j) => j.repoId === r.id && (j.state === 'queued' || j.state === 'running'),
          )
          .slice(0, 40)
          .map((j) => ({ ...jobNode(j.id), id: `repo-job:${j.id}` })),
      })),
  };
  return [supply, queue, repos];
}

interface Flat {
  node: TNode;
  level: number;
  parent: string | null;
  size: number;
  pos: number;
}

function flatten(nodes: TNode[], open: ReadonlySet<string>): Flat[] {
  const out: Flat[] = [];
  const walk = (list: TNode[], level: number, parent: string | null) =>
    list.forEach((node, i) => {
      out.push({ node, level, parent, size: list.length, pos: i + 1 });
      if (node.kids.length > 0 && open.has(node.id)) walk(node.kids, level + 1, node.id);
    });
  walk(nodes, 1, null);
  return out;
}

/** The tree view of the same data. Keys: Up, Down, Right (open or enter), Left (close or parent), Home, End, Enter, letters. */
export function TreeView({ c, label, big }: { c: Ctx; label: string; big: boolean }) {
  const roots = buildTree(c);
  const [open, setOpen] = useState<Set<string>>(
    () =>
      new Set([
        'tree:pool',
        'tree:queue',
        ...c.snap.systems.map((s) => s.id),
        ...(big || window.innerWidth < 700
          ? []
          : c.snap.systems.flatMap((s) => s.machines.map((m) => m.id))),
      ]),
  );
  const flat = flatten(roots, open);
  const [cur, setCur] = useState<string>(roots[0]!.id);
  const kbd = useRef(false);
  const treeRef = useRef<HTMLUListElement>(null);
  const at = Math.max(
    0,
    flat.findIndex((f) => f.node.id === cur),
  );

  useEffect(() => {
    if (!kbd.current) return;
    kbd.current = false;
    treeRef.current
      ?.querySelector<HTMLElement>(`[data-tid="${CSS.escape(cur)}"]`)
      ?.focus();
  }, [cur]);

  const move = (i: number) => {
    const f = flat[Math.max(0, Math.min(flat.length - 1, i))];
    if (f) {
      kbd.current = true;
      setCur(f.node.id);
    }
  };
  const toggle = (id: string, on: boolean) =>
    setOpen((o) => {
      const n = new Set(o);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const onKey = (e: KeyboardEvent) => {
    const f = flat[at];
    if (!f) return;
    const has = f.node.kids.length > 0;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(at + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(at - 1);
        break;
      case 'Home':
        e.preventDefault();
        move(0);
        break;
      case 'End':
        e.preventDefault();
        move(flat.length - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (has && !open.has(f.node.id)) toggle(f.node.id, true);
        else if (has) move(at + 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (has && open.has(f.node.id)) toggle(f.node.id, false);
        else if (f.parent) move(flat.findIndex((x) => x.node.id === f.parent));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (f.node.pick) c.select(f.node.pick);
        else if (has) toggle(f.node.id, !open.has(f.node.id));
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey) {
          const k = e.key.toLowerCase();
          const hit = [...flat.slice(at + 1), ...flat.slice(0, at)].find((x) =>
            x.node.name.toLowerCase().startsWith(k),
          );
          if (hit) move(flat.findIndex((x) => x === hit));
        }
    }
  };

  return (
    <ul className="c15-tree" role="tree" aria-label={label} ref={treeRef}>
      {flat.map((f) => {
        const has = f.node.kids.length > 0;
        const expanded = open.has(f.node.id);
        const selected = f.node.pick !== null && c.sel === f.node.pick;
        return (
          <li
            key={f.node.id}
            role="treeitem"
            aria-level={f.level}
            aria-setsize={f.size}
            aria-posinset={f.pos}
            aria-expanded={has ? expanded : undefined}
            aria-selected={selected}
            tabIndex={f.node.id === flat[at]?.node.id ? 0 : -1}
            data-tid={f.node.id}
            data-tone={f.node.tone}
            data-level={f.level}
            onKeyDown={onKey}
            onFocus={() => setCur(f.node.id)}
            onClick={(e) => {
              e.stopPropagation();
              setCur(f.node.id);
              if (f.node.pick) c.select(f.node.pick);
              else if (has) toggle(f.node.id, !expanded);
            }}
          >
            <span className="c15-tree__twig" aria-hidden="true">
              {'│ '.repeat(Math.max(0, f.level - 1))}
              {f.pos === f.size ? '└─' : '├─'}
            </span>
            <span className="c15-tree__fold" aria-hidden="true">
              {has ? (expanded ? '▾' : '▸') : ' '}
            </span>
            <span className="c15-tree__text">{f.node.text}</span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------------------------- table

/** The same data as two real tables: machines, and the jobs that wait. */
export function TableView({ c }: { c: Ctx }) {
  const g = c.ui.graph;
  const machines = c.snap.systems.flatMap((s) => s.machines);
  return (
    <div className="c15-tables">
      <table className="c15-table">
        <caption>{g.nodeKind.machine}</caption>
        <thead>
          <tr>
            <th scope="col">{g.nodeKind.machine}</th>
            <th scope="col">{g.nodeKind.system}</th>
            <th scope="col">{g.facts.load}</th>
            <th scope="col">{g.facts.slots}</th>
            <th scope="col">{g.facts.tickets}</th>
          </tr>
        </thead>
        <tbody>
          {machines.map((m) => {
            const mark = machineMark(m);
            const sys = c.snap.systems.find((s) => s.id === m.system);
            return (
              <tr
                key={m.id}
                data-tone={mark.tone}
                data-sel={c.sel === m.id ? 'true' : undefined}
              >
                <th scope="row">
                  <button
                    type="button"
                    onClick={() => c.select(m.id)}
                    aria-pressed={c.sel === m.id}
                  >
                    <span aria-hidden="true">{mark.glyph}</span> {m.name}
                  </button>{' '}
                  <small>
                    {m.overBudget && m.state !== 'offline'
                      ? g.fold.overBudget
                      : g.machineState[m.state]}
                  </small>
                </th>
                <td>{sys?.name}</td>
                <td>
                  {m.load ?? '–'}% / {m.budget}%
                </td>
                <td>
                  {m.used}/{m.slots.length}
                </td>
                <td>{m.tickets.length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <table className="c15-table">
        <caption>
          {g.jobState.queued} {c.snap.queue.length}
        </caption>
        <thead>
          <tr>
            <th scope="col">{g.nodeKind.job}</th>
            <th scope="col">{g.nodeKind.repository}</th>
            <th scope="col">{g.gateColumns.gate}</th>
            <th scope="col">{g.gateColumns.reason}</th>
            <th scope="col">{g.nodeKind.machine}</th>
          </tr>
        </thead>
        <tbody>
          {c.snap.queue.map((j) => {
            const m = j.machine ? c.snap.machines.get(j.machine) : null;
            return (
              <tr
                key={j.id}
                data-tone="warn"
                data-sel={c.sel === j.id ? 'true' : undefined}
              >
                <th scope="row">
                  <button
                    type="button"
                    onClick={() => c.select(j.id)}
                    aria-pressed={c.sel === j.id}
                  >
                    <span aria-hidden="true">◷</span> {shortId(j.id)} {j.name}
                  </button>
                </th>
                <td>{j.repo}</td>
                <td>
                  {g.gateWord} {j.gate}
                </td>
                <td>{j.reason ? g.reasons[j.reason].short : ''}</td>
                <td>{m ? `${m.name} #${j.place}` : `✕ ${g.looseLabel}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- wires

export interface Wire {
  from: string;
  to: string;
  tag: string;
}

interface Drawn {
  d: string;
  tx: number;
  ty: number;
  tag: string;
}

/** Wires on demand: drawn only for the chosen node, square corners, the gate word on the wire. */
export function Wires({
  box,
  wires,
  w,
  h,
  on,
}: {
  box: RefObject<HTMLElement | null>;
  wires: readonly Wire[];
  w: number;
  h: number;
  on: unknown;
}) {
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  const last = useRef('');
  useLayoutEffect(() => {
    const root = box.current;
    if (!root || wires.length === 0) {
      if (last.current !== '') {
        last.current = '';
        setDrawn([]);
      }
      return;
    }
    const r0 = root.getBoundingClientRect();
    const out: Drawn[] = [];
    for (const [i, wire] of wires.entries()) {
      const a = root.querySelector(`[data-node="${CSS.escape(wire.from)}"]`);
      const b = root.querySelector(`[data-node="${CSS.escape(wire.to)}"]`);
      if (!a || !b) continue;
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const x1 = Math.round(ra.left - r0.left + ra.width / 2);
      const y1 = Math.round(ra.bottom - r0.top);
      const x2 = Math.round(rb.left - r0.left + Math.min(rb.width / 2, 40 + i * 16));
      const y2 = Math.round(rb.top - r0.top);
      const ym = y2 > y1 ? Math.round((y1 + y2) / 2) + (i % 3) * 6 : y1 + 10;
      out.push({
        d: `M${x1} ${y1}V${ym}H${x2}V${y2}`,
        tx: Math.round((x1 + x2) / 2),
        ty: ym - 4,
        tag: wire.tag,
      });
    }
    const key = JSON.stringify(out);
    if (key !== last.current) {
      last.current = key;
      setDrawn(out);
    }
  });
  void on;
  void w;
  void h;
  if (drawn.length === 0) return null;
  return (
    <svg className="c15-wires" aria-hidden="true" focusable="false">
      {drawn.map((d, i) => (
        <g key={i}>
          <path d={d.d} />
          <text x={d.tx} y={d.ty}>
            {d.tag}
          </text>
        </g>
      ))}
    </svg>
  );
}

export { MACHINE_GLYPH };
