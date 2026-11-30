// Concept 13 Switchboard: the patch bay. Repositories plug in from the top rail, labels are the sockets of the
// middle rail, the seven gates are a fixed row of columns, machines are panels with slot lamps and a load needle.
// Cords are drawn between rails: counted bundles at rest, the full path of a chosen node on demand.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type {
  GateInfo,
  GraphEvent,
  JobNode,
  LabelNode,
  MachineNode,
  RepositoryNode,
  RunnerNode,
} from '../../screens.ts';
import type { Ui } from '../../data.ts';
import { useC13 } from './ctx.ts';
import type { FoldBy } from './ctx.ts';
import * as M from './model.ts';
import type { View } from './model.ts';

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Seg {
  a: string;
  b: string;
  count?: number;
  /** An end in the air: the cord has no socket to go to. */
  loose?: boolean;
}
interface Token {
  id: number;
  d: string;
}

const RUNNER_GLYPH: Record<string, string> = {
  idle: '○',
  busy: '▶',
  starting: '◔',
  offline: '✕',
  failed: '✕',
};

const hash = (s: string): number => {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return h;
};

// ---------------------------------------------------------------------------------------------- paths

/** The cords of one job, from its repository lamp to where it stands or runs. */
function jobSegs(v: View, jobId: string): Seg[] {
  const j = v.live.jobs[jobId];
  if (!j) return [];
  const out: Seg[] = [];
  for (const l of M.labelsOfJob(v, jobId)) {
    out.push({ a: `job:${jobId}`, b: `label:${l.id}` });
    if (j.state === 'queued' && j.gate)
      out.push({ a: `label:${l.id}`, b: `gate:${jobId}` });
    else if ((j.state === 'running' || j.state === 'starting') && j.slot)
      out.push({ a: `label:${l.id}`, b: `slot:${j.slot}` });
  }
  if (j.state === 'queued' && j.gate && j.machine)
    out.push({ a: `gate:${jobId}`, b: `machine:${j.machine}` });
  return out;
}

/** The cords a chosen node lights: its whole path end to end. */
function litSegs(v: View, sel: string | null, jobs: readonly JobNode[]): Seg[] {
  if (!sel) return [];
  const n = M.nodeOf(v, sel);
  if (!n) return [];
  const jobIds = (pred: (j: JobNode) => boolean) => jobs.filter(pred).map((j) => j.id);
  switch (n.kind) {
    case 'job':
      return jobSegs(v, n.id);
    case 'repository':
      return jobIds((j) => M.repoOfJob(v, j.id) === n.id).flatMap((id) => jobSegs(v, id));
    case 'label': {
      const own = jobIds((j) => M.labelsOfJob(v, j.id).some((l) => l.id === n.id));
      const segs = own.flatMap((id) =>
        jobSegs(v, id).filter((s) => s.a === `job:${id}` && s.b === `label:${n.id}`),
      );
      const carried = M.carriersOfLabel(v, n.id).map<Seg>((c) => ({
        a: `label:${n.id}`,
        b: `machine:${c.machine.id}`,
      }));
      return [...segs, ...carried];
    }
    case 'machine': {
      const own = jobIds((j) => v.live.jobs[j.id]?.machine === n.id);
      const carried = M.labelsOfMachine(v, n.id).map<Seg>((l) => ({
        a: `label:${l.id}`,
        b: `machine:${n.id}`,
      }));
      return [...own.flatMap((id) => jobSegs(v, id)), ...carried];
    }
    case 'slot': {
      const id = v.live.slots[n.id];
      return id ? jobSegs(v, id) : [];
    }
    case 'runner':
      return M.labelsOfMachine(v, n.parent ?? '').map<Seg>((l) => ({
        a: `label:${l.id}`,
        b: `machine:${n.parent}`,
      }));
    default:
      return [];
  }
}

/** The counted bundles at rest: repository to label, with the number of jobs on it. */
function restSegs(v: View, jobs: readonly JobNode[]): Seg[] {
  const counts = new Map<string, number>();
  for (const j of jobs) {
    const live = v.live.jobs[j.id];
    if (!live || live.state === 'done' || live.state === 'absent') continue;
    const repo = M.repoOfJob(v, j.id);
    if (!repo) continue;
    for (const l of M.labelsOfJob(v, j.id)) {
      const k = `${repo}|${l.id}`;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  return [...counts.entries()].map(([k, count]) => {
    const [repo, label] = k.split('|');
    return { a: `repo:${repo}`, b: `label:${label}`, count };
  });
}

function route(a: Rect, b: Rect, lane: string): string {
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h;
  const bx = b.x + b.w / 2;
  const by = b.y;
  const my = ay + (by - ay) * (0.28 + (hash(lane) % 5) * 0.11);
  return `M${ax} ${ay}V${my}H${bx}V${by}`;
}

// ---------------------------------------------------------------------------------------------- small parts

export function jobTitle(v: View, ui: Ui, id: string): string {
  const live = v.live.jobs[id];
  const n = M.nodeOf(v, id);
  if (!live || !n) return id;
  return `${n.name}: ${M.jobWord(live, ui.graph)}`;
}

function Lamp({ tone, glyph, small }: { tone: string; glyph: string; small?: boolean }) {
  return (
    <span
      className={small ? 'c13-lamp c13-lamp--s' : 'c13-lamp'}
      data-tone={tone}
      aria-hidden="true"
    >
      {glyph}
    </span>
  );
}
export { Lamp };

// ---------------------------------------------------------------------------------------------- board

export function Board() {
  const c = useC13();
  const { ui } = c.p;
  const g = ui.graph;
  const v = c.view;
  const folded = v.big;
  const root = useRef<HTMLDivElement>(null);
  const [rects, setRects] = useState<Record<string, Rect>>({});
  const last = useRef('');
  const [rove, setRove] = useState<string | null>(null);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [flash, setFlash] = useState<Record<string, { glyph: string; word: string }>>({});
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const tokenId = useRef(0);

  const jobs = useMemo(() => M.boardJobs(v), [v]);
  const repos = useMemo(
    () => [...M.repoNodes(v)].sort((a, b) => a.name.localeCompare(b.name)),
    [v],
  );
  const labels = useMemo(() => M.nodesOf(v, 'label'), [v]);
  const gates = c.p.graph.gates.order;
  const machines = useMemo(() => {
    const sysOrder = (m: MachineNode) => v.idx.byId.get(m.parent ?? '')?.order ?? 0;
    return [...M.nodesOf(v, 'machine')].sort(
      (a, b) => sysOrder(a) - sysOrder(b) || a.order - b.order,
    );
  }, [v]);
  const groups = useMemo(
    () => (folded ? M.foldGroups(v, c.foldBy) : []),
    [v, folded, c.foldBy],
  );

  const measure = () => {
    const el = root.current;
    if (!el) return;
    const base = el.getBoundingClientRect();
    const next: Record<string, Rect> = {};
    el.querySelectorAll<HTMLElement>('[data-anchor]').forEach((a) => {
      const r = a.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      next[a.dataset.anchor!] = {
        x: Math.round(r.left - base.left),
        y: Math.round(r.top - base.top),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
    const s = JSON.stringify(next);
    if (s !== last.current) {
      last.current = s;
      setRects(next);
    }
  };
  useLayoutEffect(measure);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Live events: one token travels one cord, and a finished job flashes its result at its repository.
  useEffect(() => {
    if (c.clock.fresh.length === 0 || folded) return;
    const born: Token[] = [];
    const flashes: Record<string, { glyph: string; word: string }> = {};
    for (const e of c.clock.fresh.slice(-3) as GraphEvent[]) {
      const label = M.labelsOfJob(v, 'job' in e ? e.job : '')[0];
      if (e.kind === 'queued' && label) {
        const a = rects[`job:${e.job}`];
        const b = rects[`label:${label.id}`];
        if (a && b)
          born.push({
            id: (tokenId.current += 1),
            d: route(a, b, `${e.job}${label.id}`),
          });
      } else if (e.kind === 'started' && label) {
        const a = rects[`label:${label.id}`];
        const b = rects[`slot:${e.slot}`];
        if (a && b)
          born.push({ id: (tokenId.current += 1), d: route(a, b, `${e.job}${e.slot}`) });
      } else if (e.kind === 'finished') {
        const repo = M.repoOfJob(v, e.job);
        if (repo)
          flashes[repo] = { glyph: M.RESULT_GLYPH[e.result], word: g.result[e.result] };
      }
    }
    if (born.length > 0) {
      setTokens((old) => [...old, ...born]);
      const ids = born.map((t) => t.id);
      const id = window.setTimeout(
        () => setTokens((old) => old.filter((t) => !ids.includes(t.id))),
        700,
      );
      return () => window.clearTimeout(id);
    }
    if (Object.keys(flashes).length > 0) {
      setFlash((old) => ({ ...old, ...flashes }));
      const id = window.setTimeout(
        () =>
          setFlash((old) => {
            const n = { ...old };
            for (const k of Object.keys(flashes)) delete n[k];
            return n;
          }),
        1600,
      );
      return () => window.clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.clock.fresh]);

  const lit = useMemo(() => litSegs(v, c.sel, jobs), [v, c.sel, jobs]);
  const rest = useMemo(() => (folded ? [] : restSegs(v, jobs)), [v, jobs, folded]);
  const firstKey = repos[0] ? `0:${repos[0].id}` : null;
  const key = (layer: number, id: string) => `${layer}:${id}`;
  const node = (layer: number, id: string) => ({
    'data-node': id,
    'data-layer': layer,
    'data-key': key(layer, id),
    tabIndex: (rove ?? firstKey) === key(layer, id) ? 0 : -1,
    onFocus: () => setRove(key(layer, id)),
  });

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-node]');
    if (!el || !root.current) return;
    const k = e.key;
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(k))
      return;
    const all = [...root.current.querySelectorAll<HTMLElement>('[data-node]')];
    const layer = Number(el.dataset.layer);
    const row = all.filter((x) => Number(x.dataset.layer) === layer);
    const at = row.indexOf(el);
    let to: HTMLElement | undefined;
    if (k === 'ArrowRight') to = row[at + 1];
    else if (k === 'ArrowLeft') to = row[at - 1];
    else if (k === 'Home') to = row[0];
    else if (k === 'End') to = row[row.length - 1];
    else {
      const step = k === 'ArrowDown' ? 1 : -1;
      const cx = el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
      for (let l = layer + step; l >= 0 && l <= 3 && !to; l += step) {
        const cand = all.filter((x) => Number(x.dataset.layer) === l);
        to = cand.sort(
          (a, b) =>
            Math.abs(
              a.getBoundingClientRect().left + a.getBoundingClientRect().width / 2 - cx,
            ) -
            Math.abs(
              b.getBoundingClientRect().left + b.getBoundingClientRect().width / 2 - cx,
            ),
        )[0];
      }
    }
    if (to) {
      e.preventDefault();
      to.focus();
    }
  };

  const paths = (segs: Seg[], cls: string) =>
    segs.map((s, i) => {
      const a = rects[s.a];
      const b = rects[s.b];
      if (!a || !b || b.y <= a.y + a.h) return null;
      const d = route(a, b, s.a + s.b);
      const mx = (a.x + a.w / 2 + b.x + b.w / 2) / 2;
      const my = a.y + a.h + (b.y - a.y - a.h) * (0.28 + (hash(s.a + s.b) % 5) * 0.11);
      return (
        <g key={`${cls}-${s.a}-${s.b}-${i}`} className={cls}>
          <path d={d} />
          {s.count ? (
            <g transform={`translate(${mx} ${my})`}>
              <rect x="-11" y="-9" width="22" height="18" />
              <text textAnchor="middle" dominantBaseline="central">
                {s.count}
              </text>
            </g>
          ) : null}
        </g>
      );
    });

  const shown = c.sel !== null && lit.length > 0;
  const repoJobs = (r: RepositoryNode) =>
    jobs.filter((j) => M.repoOfJob(v, j.id) === r.id);

  return (
    <div
      ref={root}
      className="c13-board"
      data-lit={shown ? 'on' : 'off'}
      data-folded={folded ? 'on' : 'off'}
      onKeyDown={onKey}
    >
      <svg className="c13-wires" aria-hidden="true" width="100%" height="100%">
        {paths(rest, 'c13-wire')}
        {paths(lit, 'c13-wire is-lit')}
        {tokens.map((t) => (
          <rect key={t.id} className="c13-token" width="9" height="9" x="-4" y="-4">
            <animateMotion
              dur="0.6s"
              path={t.d}
              fill="freeze"
              calcMode="spline"
              keySplines="0.3 0 0.2 1"
              keyTimes="0;1"
            />
          </rect>
        ))}
      </svg>

      <section className="c13-rail c13-rail--repo" aria-labelledby="c13-rail-repo">
        <h3 id="c13-rail-repo" className="c13-rail__title">
          <span aria-hidden="true">▾</span> {g.nodeKind.repository}
          <span className="c13-rail__n">{repos.length}</span>
        </h3>
        <ul className="c13-strips">
          {repos.map((r) => {
            const list = repoJobs(r);
            const fl = flash[r.id];
            const counts = {
              run: list.filter((j) =>
                ['running', 'starting'].includes(v.live.jobs[j.id]?.state ?? ''),
              ).length,
              wait: list.filter((j) => v.live.jobs[j.id]?.state === 'queued').length,
              stuck: list.filter((j) => {
                const l = v.live.jobs[j.id];
                return l?.state === 'queued' && l.gate !== null && l.gate <= 2;
              }).length,
            };
            return (
              <li
                key={r.id}
                className="c13-strip"
                data-off={r.poolOn ? 'no' : 'yes'}
                data-sel={c.sel === r.id ? 'yes' : 'no'}
              >
                <div data-anchor={`repo:${r.id}`} className="c13-strip__body">
                  <button
                    type="button"
                    className="c13-nodebtn"
                    aria-pressed={c.sel === r.id}
                    onClick={() => c.select(r.id)}
                    title={`${r.name}: ${r.poolOn ? ui.poolOn : ui.poolOff}`}
                    {...node(0, r.id)}
                  >
                    <span className="c13-strip__name">{r.name}</span>
                  </button>
                  <span className="c13-strip__meta">
                    <span data-tone={r.poolOn ? 'ok' : 'off'}>
                      <span aria-hidden="true">{r.poolOn ? '✓' : '○'}</span>{' '}
                      {r.poolOn ? ui.poolOn : ui.poolOff}
                    </span>
                    <span>{ui.priority[r.priority]}</span>
                    <span>
                      {ui.columns.parallelLimit} {r.parallelLimit ?? ui.noLimit}
                    </span>
                  </span>
                  {fl ? (
                    <span className="c13-flash" role="status">
                      <span aria-hidden="true">{fl.glyph}</span> {fl.word}
                    </span>
                  ) : null}
                </div>
                {folded ? (
                  <p className="c13-counts">
                    <span data-tone="info">▶ {counts.run}</span>
                    <span data-tone="warn">◷ {counts.wait}</span>
                    <span data-tone="problem">⊘ {counts.stuck}</span>
                  </p>
                ) : (
                  <ul className="c13-lamps">
                    {list.map((j) => {
                      const live = v.live.jobs[j.id]!;
                      return (
                        <li key={j.id} data-state={live.state}>
                          <button
                            type="button"
                            className="c13-lampbtn"
                            data-tone={M.jobTone(live)}
                            data-anchor={`job:${j.id}`}
                            aria-pressed={c.sel === j.id}
                            aria-label={jobTitle(v, ui, j.id)}
                            title={jobTitle(v, ui, j.id)}
                            onClick={() => c.select(j.id)}
                            {...node(0, j.id)}
                          >
                            <span aria-hidden="true">{M.jobGlyph(live)}</span>
                            <span className="c13-lampbtn__n" aria-hidden="true">
                              {M.jobNo(j.id)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="c13-rail c13-rail--label" aria-labelledby="c13-rail-label">
        <h3 id="c13-rail-label" className="c13-rail__title">
          <span aria-hidden="true">▾</span> {g.nodeKind.label}
          <span className="c13-rail__n">{labels.length}</span>
        </h3>
        <ul className="c13-sockets">
          {labels.map((l) => (
            <Socket key={l.id} l={l} v={v} node={node(1, l.id)} />
          ))}
        </ul>
      </section>

      <section className="c13-rail c13-rail--gate" aria-labelledby="c13-rail-gate">
        <h3 id="c13-rail-gate" className="c13-rail__title">
          <span aria-hidden="true">▾</span> {g.gatesTitle}
        </h3>
        <ol className="c13-gates">
          {gates.map((gate) => (
            <Gate
              key={gate.id}
              gate={gate}
              v={v}
              folded={folded}
              node={(id: string) => node(2, id)}
            />
          ))}
        </ol>
      </section>

      <section className="c13-rail c13-rail--machine" aria-labelledby="c13-rail-machine">
        <h3 id="c13-rail-machine" className="c13-rail__title">
          <span aria-hidden="true">▾</span> {g.nodeKind.machine}
          <span className="c13-rail__n">{machines.length}</span>
        </h3>
        {folded ? (
          <FoldRail
            v={v}
            groups={groups}
            by={c.foldBy}
            open={open}
            toggle={(id) =>
              setOpen((o) => {
                const n = new Set(o);
                if (n.has(id)) n.delete(id);
                else n.add(id);
                return n;
              })
            }
            node={(id: string) => node(3, id)}
          />
        ) : (
          <ul className="c13-panels">
            {machines.map((m) => (
              <Panel key={m.id} m={m} v={v} node={(id: string) => node(3, id)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- label socket

export interface NodeAttrs {
  'data-node'?: string;
  'data-layer'?: number;
  'data-key'?: string;
  tabIndex?: number;
  onFocus?: () => void;
}
export type NodeFn = (id: string) => NodeAttrs;

function Socket({ l, v, node }: { l: LabelNode; v: View; node: NodeAttrs }) {
  const c = useC13();
  const g = c.p.ui.graph;
  const carriers = M.carriersOfLabel(v, l.id);
  const loose = l.carriedBy === 0;
  const wanted = Object.entries(v.live.jobs).filter(([id, j]) => {
    if (j.state === 'done' || j.state === 'absent') return false;
    return M.labelsOfJob(v, id).some((x) => x.id === l.id);
  }).length;
  return (
    <li
      className="c13-socket"
      data-loose={loose ? 'yes' : 'no'}
      data-sel={c.sel === l.id ? 'yes' : 'no'}
    >
      <div data-anchor={`label:${l.id}`} className="c13-socket__body">
        <button
          type="button"
          className="c13-nodebtn"
          aria-pressed={c.sel === l.id}
          onClick={() => c.select(l.id)}
          {...node}
        >
          <span className="c13-socket__hole" aria-hidden="true" />
          <code>{l.name}</code>
        </button>
        <span className="c13-socket__meta">
          {g.carriedBy} {l.carriedBy}
          <br />
          {g.wantedBy} {v.big ? l.wantedBy : wanted}
        </span>
        <span className="c13-pips" aria-hidden="true">
          {v.big
            ? null
            : carriers.map((x) => (
                <span
                  key={x.machine.id}
                  data-tone={M.machineTone(
                    v.live.machines[x.machine.id] ?? {
                      state: 'online',
                      overBudget: false,
                    },
                  )}
                />
              ))}
        </span>
      </div>
      {loose ? (
        <p className="c13-hang">
          <span aria-hidden="true">⊘</span>{' '}
          <span className="c13-hang__word">{g.looseLabel}</span>
        </p>
      ) : null}
    </li>
  );
}

// ---------------------------------------------------------------------------------------------- gates

function Gate({
  gate,
  v,
  folded,
  node,
}: {
  gate: GateInfo;
  v: View;
  folded: boolean;
  node: NodeFn;
}) {
  const c = useC13();
  const { ui } = c.p;
  const ids = M.stoppedAt(v.live, gate.id);
  const shown = folded ? ids.slice(0, 2) : ids;
  return (
    <li className="c13-gate" data-n={ids.length}>
      <h4 className="c13-gate__head" title={ui.graph.gates[gate.key].passes}>
        <span className="c13-gate__no" aria-hidden="true">
          {gate.id}
        </span>{' '}
        {gate.name}
        <span className="c13-rail__n">{ids.length}</span>
      </h4>
      <ul className="c13-gate__list">
        {shown.map((id) => {
          const live = v.live.jobs[id]!;
          const n = M.nodeOf(v, id);
          return (
            <li key={id}>
              <button
                type="button"
                className="c13-entry"
                data-tone={M.jobTone(live)}
                data-anchor={`gate:${id}`}
                aria-pressed={c.sel === id}
                onClick={() => c.select(id)}
                {...node(id)}
              >
                <span className="c13-entry__glyph" aria-hidden="true">
                  {M.jobGlyph(live)}
                </span>
                <span className="c13-entry__text">
                  <span className="c13-entry__name">{n?.name}</span>
                  <span className="c13-entry__why">
                    {live.reason ? ui.graph.reasons[live.reason].short : ''}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {folded && ids.length > shown.length ? (
          <li className="c13-entry__more">+{ids.length - shown.length}</li>
        ) : null}
      </ul>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------- machine panel

export function loadText(v: View, ui: Ui, m: MachineNode): string {
  const l = v.live.machines[m.id];
  const load = l?.load ?? null;
  return load === null
    ? ui.graph.reasons.load_not_measured.short
    : `${ui.graph.facts.load} ${load}% · ${ui.graph.facts.budget} ${m.loadBudget}%`;
}

export function Needle({ v, m, wide }: { v: View; m: MachineNode; wide?: boolean }) {
  const l = v.live.machines[m.id];
  const load = l?.load ?? null;
  return (
    <span
      className={wide ? 'c13-needle c13-needle--wide' : 'c13-needle'}
      data-over={l?.overBudget ? 'yes' : 'no'}
      style={
        {
          '--load': `${M.clampPct(load)}%`,
          '--budget': `${M.clampPct(m.loadBudget)}%`,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      <span className="c13-needle__fill" />
      <span className="c13-needle__mark" />
      <span className="c13-needle__hand" />
    </span>
  );
}

export function stateWord(
  v: View,
  ui: Ui,
  m: MachineNode,
): { tone: M.MachineTone; glyph: string; word: string } {
  const l = v.live.machines[m.id] ?? {
    state: m.state,
    overBudget: false,
    battery: false,
  };
  const tone = M.machineTone(l);
  const word =
    l.state === 'offline'
      ? ui.graph.machineState.offline
      : l.overBudget
        ? ui.overBudget
        : ui.graph.machineState[l.state as keyof typeof ui.graph.machineState];
  return { tone, glyph: M.MACHINE_GLYPH[tone], word };
}

function Panel({ m, v, node }: { m: MachineNode; v: View; node: NodeFn }) {
  const c = useC13();
  const { ui } = c.p;
  const g = ui.graph;
  const live = v.live.machines[m.id]!;
  const st = stateWord(v, ui, m);
  const runners = M.runnersOf(v, m.id);
  const slots = M.slotsOf(v, m.id);
  const tickets = v.live.tickets
    .filter((t) => t.to === m.id)
    .sort((a, b) => a.place - b.place);
  return (
    <li
      className="c13-panel"
      data-tone={st.tone}
      data-state={live.state}
      data-sel={c.sel === m.id ? 'yes' : 'no'}
    >
      <div data-anchor={`machine:${m.id}`} className="c13-panel__top">
        <button
          type="button"
          className="c13-nodebtn"
          aria-pressed={c.sel === m.id}
          onClick={() => c.select(m.id)}
          {...node(m.id)}
        >
          <span className="c13-panel__name">{m.name}</span>
        </button>
        <span className="c13-panel__state" data-tone={st.tone}>
          <span aria-hidden="true">{st.glyph}</span> {st.word}
          {live.battery ? ` · ${g.battery}` : ''}
        </span>
        <span className="c13-panel__sys">
          {ui.os[m.os]} {m.arch}
        </span>
      </div>
      <div className="c13-panel__gauge">
        <Needle v={v} m={m} />
        <span className="c13-panel__load">{loadText(v, ui, m)}</span>
      </div>
      <p className="c13-panel__size">
        {g.facts.poolSize}:{' '}
        {m.poolSize
          ? `${m.poolSize.cpus} ${ui.facts.cpu} · ${m.poolSize.memoryGib} GiB`
          : '—'}
      </p>
      <ul className="c13-jacks" aria-label={g.facts.runners}>
        {runners.map((r) => (
          <RunnerJack key={r.id} r={r} v={v} node={node} />
        ))}
      </ul>
      <ul className="c13-slotlamps" aria-label={g.facts.slots}>
        {slots.map((s) => {
          const job = v.live.slots[s.id];
          const jl = job ? v.live.jobs[job] : null;
          const word = job ? jobTitle(v, ui, job) : g.slot.free;
          return (
            <li key={s.id}>
              <button
                type="button"
                className="c13-slotbtn"
                data-tone={jl ? M.jobTone(jl) : 'off'}
                data-free={job ? 'no' : 'yes'}
                data-anchor={`slot:${s.id}`}
                aria-pressed={c.sel === s.id}
                aria-label={`${g.nodeKind.slot} ${s.n}: ${word}`}
                title={`${g.nodeKind.slot} ${s.n}: ${word}`}
                onClick={() => c.select(s.id)}
                {...node(s.id)}
              >
                <span aria-hidden="true">{jl ? M.jobGlyph(jl) : '·'}</span>
                <span className="c13-slotbtn__n" aria-hidden="true">
                  {s.n}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {tickets.length > 0 ? (
        <ol className="c13-line" aria-label={g.facts.tickets}>
          {tickets.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className="c13-ticket"
                aria-pressed={c.sel === t.from}
                onClick={() => c.select(t.from)}
                {...node(`${t.from}@${m.id}`)}
              >
                <span className="c13-ticket__no">{t.place}</span>
                <span aria-hidden="true">{M.jobGlyph(v.live.jobs[t.from]!)}</span>
                <span className="c13-ticket__name">{M.nodeOf(v, t.from)?.name}</span>
                <span className="c13-ticket__why">{g.reasons[t.reason].short}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}
export { Panel };

function RunnerJack({ r, v, node }: { r: RunnerNode; v: View; node: NodeFn }) {
  const c = useC13();
  const g = c.p.ui.graph;
  const st = v.live.runners[r.id] ?? r.state;
  const tone =
    st === 'offline' || st === 'failed'
      ? 'problem'
      : st === 'busy'
        ? 'info'
        : st === 'starting'
          ? 'warn'
          : 'off';
  return (
    <li>
      <button
        type="button"
        className="c13-jack"
        data-tone={tone}
        aria-pressed={c.sel === r.id}
        aria-label={`${r.name}: ${g.runnerState[st]}`}
        title={`${r.name}: ${g.runnerState[st]}`}
        onClick={() => c.select(r.id)}
        {...node(r.id)}
      >
        <span aria-hidden="true">{RUNNER_GLYPH[st]}</span>
      </button>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------- the folded form

function FoldRail({
  v,
  groups,
  by,
  open,
  toggle,
  node,
}: {
  v: View;
  groups: M.FoldGroup[];
  by: FoldBy;
  open: ReadonlySet<string>;
  toggle: (id: string) => void;
  node: NodeFn;
}) {
  const c = useC13();
  const { ui } = c.p;
  const f = ui.graph.fold;
  return (
    <ul className="c13-folds">
      {groups.map((grp) => {
        const w = M.worstOf(v, grp.machines);
        const load = M.loadOf(v, grp.machines);
        const isOpen = open.has(grp.id);
        const name =
          by === 'size' ? ui.graph.size[grp.id as keyof typeof ui.graph.size] : grp.name;
        const worst = [
          w.down > 0 ? `${w.down} ${ui.graph.machineState.offline}` : null,
          w.over > 0 ? `${w.over} ${ui.overBudget}` : null,
          w.notTaking > 0 ? `${w.notTaking} ${ui.graph.machineState.drained}` : null,
        ].filter((x): x is string => x !== null);
        return (
          <li
            key={grp.id}
            className="c13-fold"
            data-tone={w.tone}
            data-open={isOpen ? 'yes' : 'no'}
          >
            <button
              type="button"
              className="c13-fold__head"
              aria-expanded={isOpen}
              onClick={() => toggle(grp.id)}
              {...node(`fold:${grp.id}`)}
            >
              <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span>
              <strong>{name}</strong>
              <span>
                {grp.machines.length} {f.machines}
              </span>
              <span>
                {load.used}/{load.slots} {ui.graph.facts.slots}
              </span>
              <span>
                {load.tickets} {ui.graph.facts.tickets}
              </span>
              <span className="c13-fold__worst" data-tone={w.tone}>
                <span aria-hidden="true">{M.MACHINE_GLYPH[w.tone]}</span> {f.worst}:{' '}
                {worst.length > 0 ? worst.join(', ') : ui.graph.machineState.online}
              </span>
            </button>
            {isOpen ? (
              <ul className="c13-cells">
                {grp.machines.map((m) => {
                  const s = stateWord(v, ui, m);
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        className="c13-cell"
                        data-tone={s.tone}
                        aria-pressed={c.sel === m.id}
                        aria-label={`${m.name}: ${s.word}`}
                        title={`${m.name}: ${s.word}`}
                        onClick={() => c.select(m.id)}
                        {...node(m.id)}
                      >
                        <span aria-hidden="true">{s.glyph}</span>
                        <span className="c13-cell__n" aria-hidden="true">
                          {m.name.replace(/^\D+/, '').replace(/^0+/, '')}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** The machine panels outside the board (the machines screen and the machine page): no roving, plain focus. */
export function PanelList({ ids, v }: { ids: readonly string[]; v: View }) {
  const list = ids
    .map((id) => M.nodeOf(v, id))
    .filter((n): n is MachineNode => n?.kind === 'machine');
  return (
    <ul className="c13-panels c13-panels--solo">
      {list.map((m) => (
        <Panel key={m.id} m={m} v={v} node={() => ({})} />
      ))}
    </ul>
  );
}
