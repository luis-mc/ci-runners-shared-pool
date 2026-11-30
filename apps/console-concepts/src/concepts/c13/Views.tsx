// Concept 13: the tree and the table (the two other equal views of the same graph) and the pane of a chosen node.
import { useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { GraphNode } from '../../screens.ts';
import type { Ui } from '../../data.ts';
import { useC13 } from './ctx.ts';
import * as M from './model.ts';
import type { View } from './model.ts';
import { Needle, loadText, stateWord } from './Board.tsx';

// ---------------------------------------------------------------------------------------------- words of a wire

/** What a job waits for, or where it runs, in one line: the wire target named in text. */
export function wireText(v: View, ui: Ui, jobId: string): string {
  const g = ui.graph;
  const j = v.live.jobs[jobId];
  if (!j) return '';
  if (j.state === 'queued' && j.reason) {
    const gate = j.gate
      ? `${g.gateWord} ${j.gate} ${g.gates[M.gateKey(j.gate)].name}`
      : '';
    const loose = M.labelsOfJob(v, jobId).filter((l) => l.carriedBy === 0);
    const where = j.machine
      ? ` · ${v.idx.byId.get(j.machine)?.name}${j.place ? ` · ${g.facts.place} ${j.place}` : ''}`
      : '';
    if (j.reason === 'no_runner_with_labels' && loose.length > 0)
      return `${g.reasons[j.reason].long}: ${loose.map((l) => l.name).join(', ')} (${g.looseLabel}) · ${gate}`;
    return `${g.reasons[j.reason].long} · ${gate}${where}`;
  }
  if ((j.state === 'running' || j.state === 'starting') && j.machine) {
    const slot = j.slot ? M.nodeOf(v, j.slot) : null;
    return `${v.idx.byId.get(j.machine)?.name} · ${g.nodeKind.slot} ${slot?.kind === 'slot' ? slot.n : ''}`;
  }
  return '';
}

// ---------------------------------------------------------------------------------------------- tree

interface Row {
  key: string;
  level: number;
  /** The node it stands for, or null for a heading row. */
  id: string | null;
  text: ReactNode;
  kids: string[];
  parent: string | null;
  plain: string;
}

function nodeText(v: View, ui: Ui, n: GraphNode): { text: ReactNode; plain: string } {
  const g = ui.graph;
  switch (n.kind) {
    case 'machine': {
      const s = stateWord(v, ui, n);
      return {
        plain: n.name,
        text: (
          <>
            <span data-tone={s.tone}>
              <span aria-hidden="true">{s.glyph}</span> {n.name}
            </span>{' '}
            <small>
              {s.word} · {loadText(v, ui, n)}
            </small>
          </>
        ),
      };
    }
    case 'runner': {
      const st = v.live.runners[n.id] ?? n.state;
      return {
        plain: n.name,
        text: (
          <>
            {n.name}{' '}
            <small>
              {g.runnerState[st]}
              {n.size ? ` · ${g.size[n.size]}` : ''}
            </small>
          </>
        ),
      };
    }
    case 'slot': {
      const job = v.live.slots[n.id];
      return {
        plain: `${g.nodeKind.slot} ${n.n}`,
        text: (
          <>
            {g.nodeKind.slot} {n.n}{' '}
            <small>
              {g.slot.kind[n.slotKind]} ·{' '}
              {job ? `${g.slot.heldBy} ${M.nodeOf(v, job)?.name}` : g.slot.free}
            </small>
          </>
        ),
      };
    }
    case 'label':
      return {
        plain: n.name,
        text: (
          <>
            <code>{n.name}</code>{' '}
            <small>
              {g.carriedBy} {n.carriedBy} · {g.wantedBy} {n.wantedBy}
              {n.carriedBy === 0 ? ` · ⊘ ${g.looseLabel}` : ''}
            </small>
          </>
        ),
      };
    case 'repository':
      return {
        plain: n.name,
        text: (
          <>
            {n.name}{' '}
            <small>
              {n.poolOn ? `✓ ${ui.poolOn}` : `○ ${ui.poolOff}`} ·{' '}
              {ui.priority[n.priority]}
            </small>
          </>
        ),
      };
    case 'run':
      return { plain: `#${n.runId}`, text: <>#{n.runId}</> };
    case 'job': {
      const live = v.live.jobs[n.id]!;
      return {
        plain: n.name,
        text: (
          <>
            <span data-tone={M.jobTone(live)}>
              <span aria-hidden="true">{M.jobGlyph(live)}</span> {n.name}
            </span>{' '}
            <small>
              {M.jobWord(live, g)}
              {wireText(v, ui, n.id) ? ` · ${wireText(v, ui, n.id)}` : ''}
            </small>
          </>
        ),
      };
    }
    case 'backend':
      return { plain: n.name, text: <>{ui.backend[n.backend]}</> };
    case 'system':
    case 'pool':
    case 'workflow':
    default:
      return { plain: n.name, text: <>{n.name}</> };
  }
}

function buildRows(
  v: View,
  ui: Ui,
  jobIds: ReadonlySet<string>,
  groups: M.FoldGroup[] | null,
): Row[] {
  const g = ui.graph;
  const rows: Row[] = [];
  const add = (r: Row) => rows.push(r);
  const kidsOf = (id: string, pred: (n: GraphNode) => boolean) =>
    (v.idx.children.get(id) ?? []).filter(pred);
  const live = (id: string): boolean => {
    const n = M.nodeOf(v, id);
    if (!n) return false;
    if (n.kind === 'job') return jobIds.has(n.id);
    return (v.idx.children.get(id) ?? []).some((k) => live(k.id));
  };
  const walk = (
    n: GraphNode,
    level: number,
    parent: string,
    pred: (x: GraphNode) => boolean,
  ) => {
    const kids = kidsOf(n.id, pred);
    const key = `n:${n.id}`;
    const t = nodeText(v, ui, n);
    add({
      key,
      level,
      id: n.id,
      text: t.text,
      plain: t.plain,
      kids: kids.map((k) => `n:${k.id}`),
      parent,
    });
    for (const k of kids) walk(k, level + 1, key, pred);
  };
  // Supply.
  const supplyKey = 'h:supply';
  if (groups) {
    add({
      key: supplyKey,
      level: 1,
      id: null,
      text: <>{g.supply}</>,
      plain: g.supply,
      kids: groups.map((x) => `f:${x.id}`),
      parent: null,
    });
    for (const grp of groups) {
      const w = M.worstOf(v, grp.machines);
      add({
        key: `f:${grp.id}`,
        level: 2,
        id: null,
        plain: grp.name,
        text: (
          <>
            {grp.name}{' '}
            <small data-tone={w.tone}>
              {grp.machines.length} {g.fold.machines} · {M.MACHINE_GLYPH[w.tone]}{' '}
              {g.fold.worst}: {w.down > 0 ? `${w.down} ${g.machineState.offline} ` : ''}
              {w.over > 0 ? `${w.over} ${ui.overBudget} ` : ''}
              {w.notTaking > 0 ? `${w.notTaking} ${g.machineState.drained}` : ''}
            </small>
          </>
        ),
        kids: grp.machines.map((m) => `n:${m.id}`),
        parent: supplyKey,
      });
      for (const m of grp.machines) {
        const s = stateWord(v, ui, m);
        add({
          key: `n:${m.id}`,
          level: 3,
          id: m.id,
          plain: m.name,
          text: (
            <span data-tone={s.tone}>
              <span aria-hidden="true">{s.glyph}</span> {m.name} <small>{s.word}</small>
            </span>
          ),
          kids: [],
          parent: `f:${grp.id}`,
        });
      }
    }
  } else {
    const pool = v.body.nodes.find((n) => n.kind === 'pool');
    add({
      key: supplyKey,
      level: 1,
      id: null,
      text: <>{g.supply}</>,
      plain: g.supply,
      kids: pool ? [`n:${pool.id}`] : [],
      parent: null,
    });
    if (pool) walk(pool, 2, supplyKey, () => true);
  }
  // Labels.
  const labelKey = 'h:labels';
  const labels = M.nodesOf(v, 'label');
  add({
    key: labelKey,
    level: 1,
    id: null,
    text: <>{g.nodeKind.label}</>,
    plain: g.nodeKind.label,
    kids: labels.map((l) => `n:${l.id}`),
    parent: null,
  });
  for (const l of labels) {
    const t = nodeText(v, ui, l);
    add({
      key: `n:${l.id}`,
      level: 2,
      id: l.id,
      text: t.text,
      plain: t.plain,
      kids: [],
      parent: labelKey,
    });
  }
  // Demand.
  const demandKey = 'h:demand';
  const repos = [...M.repoNodes(v)].sort((a, b) => a.name.localeCompare(b.name));
  add({
    key: demandKey,
    level: 1,
    id: null,
    text: <>{g.demand}</>,
    plain: g.demand,
    kids: repos.map((r) => `n:${r.id}`),
    parent: null,
  });
  for (const r of repos) {
    if (groups) {
      const mine = [...jobIds].filter((id) => M.repoOfJob(v, id) === r.id).sort();
      const t = nodeText(v, ui, r);
      add({
        key: `n:${r.id}`,
        level: 2,
        id: r.id,
        text: t.text,
        plain: t.plain,
        kids: mine.map((id) => `n:${id}`),
        parent: demandKey,
      });
      for (const id of mine) {
        const jt = nodeText(v, ui, M.nodeOf(v, id)!);
        add({
          key: `n:${id}`,
          level: 3,
          id,
          text: jt.text,
          plain: jt.plain,
          kids: [],
          parent: `n:${r.id}`,
        });
      }
    } else {
      walk(r, 2, demandKey, (x) => (x.kind === 'job' ? jobIds.has(x.id) : live(x.id)));
      const first = rows.find((x) => x.key === `n:${r.id}`);
      if (first) first.parent = demandKey;
    }
  }
  return rows;
}

export function TreeView() {
  const c = useC13();
  const { ui } = c.p;
  const v = c.view;
  const jobIds = useMemo(() => {
    if (v.big)
      return new Set(
        Object.entries(v.live.jobs)
          .filter(([, j]) => j.state === 'queued' || j.state === 'starting')
          .map(([id]) => id),
      );
    return new Set(M.boardJobs(v).map((j) => j.id));
  }, [v]);
  const groups = useMemo(() => (v.big ? M.foldGroups(v, c.foldBy) : null), [v, c.foldBy]);
  const rows = useMemo(() => buildRows(v, ui, jobIds, groups), [v, ui, jobIds, groups]);
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(['h:supply', 'h:labels', 'h:demand']),
  );
  const [cur, setCur] = useState<string>('h:supply');
  const box = useRef<HTMLUListElement>(null);
  const byKey = useMemo(() => new Map(rows.map((r) => [r.key, r])), [rows]);

  const visible = useMemo(() => {
    const out: Row[] = [];
    const show = (r: Row) => {
      out.push(r);
      if (r.kids.length > 0 && open.has(r.key))
        for (const k of r.kids) show(byKey.get(k)!);
    };
    for (const r of rows) if (r.level === 1) show(r);
    return out;
  }, [rows, open, byKey]);

  const focusRow = (key: string) => {
    setCur(key);
    window.requestAnimationFrame(() =>
      box.current?.querySelector<HTMLElement>(`[data-row="${CSS.escape(key)}"]`)?.focus(),
    );
  };
  const setOpenKey = (key: string, on: boolean) =>
    setOpen((o) => {
      const n = new Set(o);
      if (on) n.add(key);
      else n.delete(key);
      return n;
    });

  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const key = (e.target as HTMLElement).closest<HTMLElement>('[data-row]')?.dataset.row;
    if (!key) return;
    const r = byKey.get(key);
    if (!r) return;
    const at = visible.findIndex((x) => x.key === key);
    const go = (i: number) => {
      const t = visible[Math.max(0, Math.min(visible.length - 1, i))];
      if (t) focusRow(t.key);
    };
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        go(at + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        go(at - 1);
        break;
      case 'Home':
        e.preventDefault();
        go(0);
        break;
      case 'End':
        e.preventDefault();
        go(visible.length - 1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (r.kids.length > 0) {
          if (!open.has(key)) setOpenKey(key, true);
          else focusRow(r.kids[0]!);
        }
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (r.kids.length > 0 && open.has(key)) setOpenKey(key, false);
        else if (r.parent) focusRow(r.parent);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (r.id) c.select(r.id);
        else setOpenKey(key, !open.has(key));
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const ch = e.key.toLowerCase();
          const next = [...visible.slice(at + 1), ...visible.slice(0, at + 1)].find((x) =>
            x.plain.toLowerCase().startsWith(ch),
          );
          if (next) focusRow(next.key);
        }
    }
  };

  return (
    <ul
      ref={box}
      className="c13-tree"
      role="tree"
      aria-label={ui.graph.view.tree}
      onKeyDown={onKey}
    >
      {visible.map((r, i) => {
        const expandable = r.kids.length > 0;
        const isOpen = open.has(r.key);
        const setSize = visible.filter(
          (x) => x.parent === r.parent && x.level === r.level,
        ).length;
        const pos = visible.filter(
          (x, j) => j <= i && x.parent === r.parent && x.level === r.level,
        ).length;
        return (
          <li
            key={r.key}
            role="treeitem"
            aria-level={r.level}
            aria-setsize={setSize}
            aria-posinset={pos}
            aria-expanded={expandable ? isOpen : undefined}
            aria-selected={r.id !== null ? c.sel === r.id : undefined}
            data-row={r.key}
            data-head={r.id === null ? 'yes' : 'no'}
            data-sel={r.id !== null && c.sel === r.id ? 'yes' : 'no'}
            tabIndex={cur === r.key ? 0 : -1}
            style={{ '--lvl': r.level - 1 } as React.CSSProperties}
            onFocus={(e) => {
              if (e.target === e.currentTarget) setCur(r.key);
            }}
            onClick={() => {
              setCur(r.key);
              if (r.id) c.select(r.id);
              if (expandable) setOpenKey(r.key, !isOpen);
            }}
          >
            <span className="c13-tree__rail" aria-hidden="true">
              {r.level > 1 ? '├─ ' : ''}
              {expandable ? (isOpen ? '▾' : '▸') : '·'}
            </span>
            <span className="c13-tree__text">{r.text}</span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------------------------------------- table

function SelectCell({ id, children }: { id: string; children: ReactNode }) {
  const c = useC13();
  return (
    <button
      type="button"
      className="c13-linkbtn"
      aria-pressed={c.sel === id}
      onClick={() => c.select(id)}
    >
      {children}
    </button>
  );
}

export function TableView() {
  const c = useC13();
  const { ui } = c.p;
  const g = ui.graph;
  const v = c.view;
  const jobs = useMemo(() => {
    const all = v.big
      ? Object.entries(v.live.jobs)
          .filter(([, j]) => j.state === 'queued')
          .sort((a, b) => a[1].order - b[1].order)
          .map(([id]) => id)
      : M.boardJobs(v).map((j) => j.id);
    return all;
  }, [v]);
  const machines = useMemo(
    () =>
      [...M.nodesOf(v, 'machine')].sort(
        (a, b) =>
          (v.idx.byId.get(a.parent ?? '')?.order ?? 0) -
            (v.idx.byId.get(b.parent ?? '')?.order ?? 0) || a.order - b.order,
      ),
    [v],
  );
  const groups = useMemo(() => (v.big ? M.foldGroups(v, c.foldBy) : []), [v, c.foldBy]);
  const labels = M.nodesOf(v, 'label');
  return (
    <div className="c13-tables">
      <table className="c13-table">
        <caption>{g.nodeKind.job}</caption>
        <thead>
          <tr>
            <th scope="col">{ui.columns.job}</th>
            <th scope="col">{ui.columns.repository}</th>
            <th scope="col">{ui.columns.status}</th>
            <th scope="col">{ui.columns.why}</th>
            <th scope="col">{ui.columns.machine}</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((id) => {
            const live = v.live.jobs[id]!;
            const n = M.nodeOf(v, id)!;
            const repo = M.nodeOf(v, M.repoOfJob(v, id) ?? '');
            const machine = live.machine ? M.nodeOf(v, live.machine)?.name : null;
            return (
              <tr key={id}>
                <th scope="row">
                  <SelectCell id={id}>{n.name}</SelectCell>
                </th>
                <td>{repo?.name}</td>
                <td data-tone={M.jobTone(live)}>
                  <span aria-hidden="true">{M.jobGlyph(live)}</span> {M.jobWord(live, g)}
                </td>
                <td>
                  {live.reason
                    ? `${g.reasons[live.reason].short} · ${g.gateWord} ${live.gate}`
                    : '—'}
                </td>
                <td>
                  {machine ?? ui.noMachine}
                  {live.place ? ` · ${g.facts.place} ${live.place}` : ''}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {v.big ? (
        <table className="c13-table">
          <caption>{g.nodeKind.machine}</caption>
          <thead>
            <tr>
              <th scope="col">{g.fold.by}</th>
              <th scope="col">{g.fold.machines}</th>
              <th scope="col">{g.facts.slots}</th>
              <th scope="col">{g.facts.tickets}</th>
              <th scope="col">{g.fold.worst}</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((grp) => {
              const w = M.worstOf(v, grp.machines);
              const l = M.loadOf(v, grp.machines);
              return (
                <tr key={grp.id}>
                  <th scope="row">
                    {c.foldBy === 'size'
                      ? g.size[grp.id as keyof typeof g.size]
                      : grp.name}
                  </th>
                  <td>{grp.machines.length}</td>
                  <td>
                    {l.used}/{l.slots}
                  </td>
                  <td>{l.tickets}</td>
                  <td data-tone={w.tone}>
                    <span aria-hidden="true">{M.MACHINE_GLYPH[w.tone]}</span>{' '}
                    {[
                      w.down > 0 ? `${w.down} ${g.machineState.offline}` : null,
                      w.over > 0 ? `${w.over} ${ui.overBudget}` : null,
                      w.notTaking > 0 ? `${w.notTaking} ${g.machineState.drained}` : null,
                    ]
                      .filter(Boolean)
                      .join(', ') || g.machineState.online}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <table className="c13-table">
          <caption>{g.nodeKind.machine}</caption>
          <thead>
            <tr>
              <th scope="col">{ui.columns.machine}</th>
              <th scope="col">{ui.columns.system}</th>
              <th scope="col">{ui.columns.state}</th>
              <th scope="col">{ui.columns.load}</th>
              <th scope="col">{g.facts.slots}</th>
              <th scope="col">{g.facts.tickets}</th>
            </tr>
          </thead>
          <tbody>
            {machines.map((m) => {
              const s = stateWord(v, ui, m);
              const l = v.live.machines[m.id]!;
              return (
                <tr key={m.id}>
                  <th scope="row">
                    <SelectCell id={m.id}>{m.name}</SelectCell>
                  </th>
                  <td>
                    {ui.os[m.os]} {m.arch}
                  </td>
                  <td data-tone={s.tone}>
                    <span aria-hidden="true">{s.glyph}</span> {s.word}
                  </td>
                  <td>{loadText(v, ui, m)}</td>
                  <td>
                    {l.slotsUsed}/{m.slots}
                  </td>
                  <td>{l.tickets}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <table className="c13-table">
        <caption>{g.nodeKind.label}</caption>
        <thead>
          <tr>
            <th scope="col">{g.nodeKind.label}</th>
            <th scope="col">{g.carriedBy}</th>
            <th scope="col">{g.wantedBy}</th>
          </tr>
        </thead>
        <tbody>
          {labels.map((l) => (
            <tr key={l.id}>
              <th scope="row">
                <SelectCell id={l.id}>{l.name}</SelectCell>
              </th>
              <td data-tone={l.carriedBy === 0 ? 'problem' : undefined}>
                {l.carriedBy === 0 ? `⊘ ${g.looseLabel}` : l.carriedBy}
              </td>
              <td>{l.wantedBy}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pane

function Fact({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div>
      <dt>{k}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function Pane() {
  const c = useC13();
  const { ui, href } = c.p;
  const g = ui.graph;
  const v = c.view;
  const n = c.sel ? M.nodeOf(v, c.sel) : undefined;
  let title: ReactNode = g.pane.pick;
  let body: ReactNode = null;
  let open: { to: string } | null = null;
  if (n) {
    title = n.name;
    switch (n.kind) {
      case 'job': {
        const live = v.live.jobs[n.id]!;
        const repo = M.nodeOf(v, M.repoOfJob(v, n.id) ?? '');
        const run = M.runOfJob(v, n.id);
        const slot = live.slot ? M.nodeOf(v, live.slot) : null;
        body = (
          <dl className="c13-facts">
            <Fact k={ui.columns.status}>
              <span data-tone={M.jobTone(live)}>
                <span aria-hidden="true">{M.jobGlyph(live)}</span> {M.jobWord(live, g)}
              </span>
            </Fact>
            {wireText(v, ui, n.id) ? (
              <Fact k={ui.columns.why}>{wireText(v, ui, n.id)}</Fact>
            ) : null}
            <Fact k={ui.columns.repository}>
              {repo?.name} · {run.workflow} #
              {n.kind === 'job'
                ? (M.nodeOf(v, n.parent ?? '') as { runId?: number })?.runId
                : ''}
            </Fact>
            <Fact k={g.facts.labels}>
              {M.labelsOfJob(v, n.id).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className="c13-chip"
                  onClick={() => c.select(l.id)}
                >
                  {l.carriedBy === 0 ? '⊘ ' : ''}
                  {l.name}
                </button>
              ))}
            </Fact>
            {n.target ? <Fact k={g.facts.target}>{ui.os[n.target]}</Fact> : null}
            <Fact k={ui.columns.branch}>{n.branch}</Fact>
            {live.machine ? (
              <Fact k={g.nodeKind.machine}>
                <button
                  type="button"
                  className="c13-chip"
                  onClick={() => c.select(live.machine!)}
                >
                  {M.nodeOf(v, live.machine)?.name}
                </button>
                {live.place ? ` · ${g.facts.place} ${live.place}` : ''}
                {slot?.kind === 'slot' ? ` · ${g.nodeKind.slot} ${slot.n}` : ''}
              </Fact>
            ) : null}
          </dl>
        );
        open = { to: href('jobs') };
        break;
      }
      case 'machine': {
        const s = stateWord(v, ui, n);
        const l = v.live.machines[n.id]!;
        const tk = v.live.tickets
          .filter((t) => t.to === n.id)
          .sort((a, b) => a.place - b.place);
        body = (
          <dl className="c13-facts">
            <Fact k={ui.columns.state}>
              <span data-tone={s.tone}>
                <span aria-hidden="true">{s.glyph}</span> {s.word}
              </span>
            </Fact>
            <Fact k={g.facts.load}>
              <Needle v={v} m={n} wide /> {loadText(v, ui, n)}
            </Fact>
            <Fact k={g.facts.poolSize}>
              {n.poolSize
                ? `${n.poolSize.cpus} ${ui.facts.cpu} · ${n.poolSize.memoryGib} GiB`
                : '—'}
            </Fact>
            <Fact k={g.facts.slots}>
              {l.slotsUsed}/{n.slots}
            </Fact>
            <Fact k={g.facts.runners}>{M.runnersOf(v, n.id).length}</Fact>
            <Fact k={g.facts.tickets}>
              {tk.length === 0
                ? '—'
                : tk.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="c13-chip"
                      onClick={() => c.select(t.from)}
                    >
                      {t.place} {M.nodeOf(v, t.from)?.name}
                    </button>
                  ))}
            </Fact>
          </dl>
        );
        open = { to: href('machine') };
        break;
      }
      case 'repository': {
        const mine = Object.entries(v.live.jobs).filter(
          ([id, j]) =>
            M.repoOfJob(v, id) === n.id &&
            (j.state === 'queued' || j.state === 'running' || j.state === 'starting'),
        );
        body = (
          <dl className="c13-facts">
            <Fact k={ui.columns.pool}>
              {n.poolOn ? `✓ ${ui.poolOn}` : `○ ${ui.poolOff}`}
            </Fact>
            <Fact k={ui.columns.priority}>{ui.priority[n.priority]}</Fact>
            <Fact k={ui.columns.parallelLimit}>{n.parallelLimit ?? ui.noLimit}</Fact>
            <Fact k={g.nodeKind.job}>
              {mine.length === 0
                ? '—'
                : mine.map(([id, j]) => (
                    <button
                      key={id}
                      type="button"
                      className="c13-chip"
                      onClick={() => c.select(id)}
                    >
                      {M.jobGlyph(j)} {M.nodeOf(v, id)?.name}
                    </button>
                  ))}
            </Fact>
          </dl>
        );
        open = { to: href('repositories') };
        break;
      }
      case 'label': {
        const carriers = M.carriersOfLabel(v, n.id);
        body = (
          <dl className="c13-facts">
            <Fact k={g.carriedBy}>
              {n.carriedBy === 0 ? `⊘ ${g.looseLabel}` : n.carriedBy}
            </Fact>
            <Fact k={g.wantedBy}>{n.wantedBy}</Fact>
            <Fact k={g.nodeKind.machine}>
              {carriers.length === 0
                ? '—'
                : carriers.map((x) => (
                    <button
                      key={x.machine.id}
                      type="button"
                      className="c13-chip"
                      onClick={() => c.select(x.machine.id)}
                    >
                      {x.machine.name} · {x.runners}
                    </button>
                  ))}
            </Fact>
          </dl>
        );
        open = { to: href('pool') };
        break;
      }
      case 'slot': {
        const job = v.live.slots[n.id];
        title = `${g.nodeKind.slot} ${n.n}`;
        body = (
          <dl className="c13-facts">
            <Fact k={g.nodeKind.machine}>
              <button
                type="button"
                className="c13-chip"
                onClick={() => c.select(n.parent!)}
              >
                {M.nodeOf(v, n.parent ?? '')?.name}
              </button>
            </Fact>
            <Fact k={ui.columns.kind}>{g.slot.kind[n.slotKind]}</Fact>
            <Fact k={g.slot.heldBy}>
              {job ? (
                <button type="button" className="c13-chip" onClick={() => c.select(job)}>
                  {M.nodeOf(v, job)?.name}
                </button>
              ) : (
                g.slot.free
              )}
            </Fact>
          </dl>
        );
        break;
      }
      case 'runner': {
        const st = v.live.runners[n.id] ?? n.state;
        body = (
          <dl className="c13-facts">
            <Fact k={ui.columns.state}>{g.runnerState[st]}</Fact>
            <Fact k={ui.columns.kind}>{ui.persistence[n.persistence]}</Fact>
            <Fact k={ui.columns.backend}>{ui.backend[n.backend]}</Fact>
            {n.size ? <Fact k={ui.columns.size}>{g.size[n.size]}</Fact> : null}
            <Fact k={g.facts.labels}>{n.labels.join(' · ')}</Fact>
          </dl>
        );
        break;
      }
      default:
        body = null;
    }
  }
  return (
    <aside className="c13-pane" aria-labelledby="c13-pane-h" data-open={n ? 'yes' : 'no'}>
      <div className="c13-pane__bar">
        <span className="c13-pane__kind">{n ? g.nodeKind[n.kind] : g.pane.title}</span>
        {n ? (
          <button type="button" className="c13-btn" onClick={() => c.select(null)}>
            {g.pane.close}
          </button>
        ) : null}
      </div>
      <h3 id="c13-pane-h" className="c13-pane__title">
        {title}
      </h3>
      {body}
      {open ? (
        <p className="c13-pane__open">
          <Link className="c13-btn c13-btn--primary" to={open.to}>
            {g.pane.open} <span aria-hidden="true">↗</span>
          </Link>
        </p>
      ) : null}
    </aside>
  );
}
