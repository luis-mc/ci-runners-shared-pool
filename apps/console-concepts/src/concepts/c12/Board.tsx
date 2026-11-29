// The Gate Board (map view): repositories, the seven gates as columns, machine cards with slot cells.
// Positions never change on an event; a wire is drawn only for the node in focus or picked.
import {
  Fragment,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import type {
  ConceptProps,
  GraphClock,
  GraphLive,
  JobNode,
  MachineNode,
  PoolGraph,
  RepositoryNode,
} from '../../screens.ts';
import {
  MACHINE_GLYPH,
  blocks,
  gateColumns,
  gateKey,
  pathOf,
  reasonGlyph,
  repoCounts,
  shapeOf,
  wiresOf,
  type Pick,
  type Shape,
} from './model.ts';

export interface MapContext {
  graph: PoolGraph;
  shape: Shape;
  live: GraphLive;
  clock: GraphClock;
  ui: ConceptProps['ui'];
  data: ConceptProps['data'];
  pick: Pick | null;
  setPick: (p: Pick | null) => void;
}

const same = (a: Pick | null, kind: string, id: string) =>
  a?.kind === kind && a.id === id;

// ---------------------------------------------------------------------------------------------- wires

type Pair = readonly [string, string];

function Wires({
  box,
  pairs,
  tick,
}: {
  box: RefObject<HTMLDivElement | null>;
  pairs: readonly Pair[];
  tick: string;
}) {
  const [paths, setPaths] = useState<
    readonly { d: string; end: [number, number] | null }[]
  >([]);
  const key = useRef('');
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const draw = () => {
      const base = root.getBoundingClientRect();
      const rect = (id: string) => {
        const el = root.querySelector<HTMLElement>(`[data-nid="${CSS.escape(id)}"]`);
        if (!el || el.offsetParent === null) return null;
        const r = el.getBoundingClientRect();
        return {
          l: r.left - base.left,
          r: r.right - base.left,
          t: r.top - base.top,
          b: r.bottom - base.top,
          cx: (r.left + r.right) / 2 - base.left,
          cy: (r.top + r.bottom) / 2 - base.top,
        };
      };
      const out: { d: string; end: [number, number] | null }[] = [];
      for (const [a, b] of pairs) {
        const s = rect(a);
        if (!s) continue;
        if (b.startsWith('air:')) {
          const x = s.r;
          out.push({ d: `M${x} ${s.cy} h22`, end: [x + 22, s.cy] });
          continue;
        }
        const t = rect(b);
        if (!t) continue;
        let d: string | null = null;
        if (t.l >= s.r - 6) {
          const xm = Math.round((s.r + t.l) / 2);
          d = `M${s.r} ${s.cy} H${xm} V${t.cy} H${t.l}`;
        } else if (t.t >= s.b - 6) {
          const ym = Math.round((s.b + t.t) / 2);
          d = `M${s.cx} ${s.b} V${ym} H${t.cx} V${t.t}`;
        } else if (t.b <= s.t + 6) {
          const ym = Math.round((s.t + t.b) / 2);
          d = `M${s.cx} ${s.t} V${ym} H${t.cx} V${t.b}`;
        } else if (t.r <= s.l + 6) {
          const xm = Math.round((s.l + t.r) / 2);
          d = `M${s.l} ${s.cy} H${xm} V${t.cy} H${t.r}`;
        }
        if (d) out.push({ d, end: null });
      }
      const k = JSON.stringify(out);
      if (k !== key.current) {
        key.current = k;
        setPaths(out);
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(root);
    return () => ro.disconnect();
  }, [box, pairs, tick]);
  if (paths.length === 0) return null;
  return (
    <svg className="c12-wires" aria-hidden="true" focusable="false">
      {paths.map((p, i) => (
        <Fragment key={i}>
          <path d={p.d} />
          {p.end ? (
            <rect x={p.end[0] - 1} y={p.end[1] - 5} width="3" height="10" />
          ) : null}
        </Fragment>
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------- nodes

function JobChip({
  c,
  id,
  fresh,
  setHot,
  nav,
}: {
  c: MapContext;
  id: string;
  fresh: boolean;
  setHot: (p: Pick | null) => void;
  nav: NavApi;
}) {
  const { shape, live, ui, pick, setPick } = c;
  const g = ui.graph;
  const node = shape.byId.get(id) as JobNode | undefined;
  const j = live.jobs[id];
  if (!node || !j) return null;
  const repo = shape.repoOf(id);
  const machine = j.machine ? (shape.byId.get(j.machine)?.name ?? '') : '';
  const reason = j.reason ?? (j.state === 'starting' ? 'starting' : null);
  const word = reason ? g.reasons[reason].short : g.jobState[j.state];
  const picked = same(pick, 'job', id);
  return (
    <button
      type="button"
      className="c12-job"
      data-nid={id}
      data-gate={j.gate ?? undefined}
      data-picked={picked ? 'true' : undefined}
      data-new={fresh ? 'true' : undefined}
      aria-pressed={picked}
      tabIndex={nav.tab(id)}
      aria-label={`${node.name}, ${repo?.name ?? ''}, ${g.jobState[j.state]}, ${word}${machine ? `, ${machine}` : ''}`}
      onClick={() => setPick(picked ? null : { kind: 'job', id })}
      onFocus={() => {
        nav.focus(id);
        setHot({ kind: 'job', id });
      }}
      onBlur={() => setHot(null)}
      onPointerEnter={() => setHot({ kind: 'job', id })}
      onPointerLeave={() => setHot(null)}
    >
      <span className="c12-job__line">
        <span aria-hidden="true">{reasonGlyph(reason)}</span>
        <span className="c12-job__name">{node.name}</span>
      </span>
      <span className="c12-job__meta">
        {repo?.name}
        {machine ? ` ▸ ${machine}` : ''}
        {j.place ? ` #${j.place}` : ''}
      </span>
    </button>
  );
}

function RepoNode({
  c,
  r,
  counts,
  flash,
  setHot,
  nav,
}: {
  c: MapContext;
  r: RepositoryNode;
  counts: { waiting: number; running: number; needsYou: number };
  flash: { result: keyof typeof RES; key: number } | null;
  setHot: (p: Pick | null) => void;
  nav: NavApi;
}) {
  const { ui, pick, setPick } = c;
  const g = ui.graph;
  const picked = same(pick, 'repository', r.id);
  const off = !r.poolOn;
  return (
    <button
      type="button"
      className="c12-repo"
      data-nid={r.id}
      data-off={off ? 'true' : undefined}
      data-picked={picked ? 'true' : undefined}
      aria-pressed={picked}
      tabIndex={nav.tab(r.id)}
      onClick={() => setPick(picked ? null : { kind: 'repository', id: r.id })}
      onFocus={() => {
        nav.focus(r.id);
        setHot({ kind: 'repository', id: r.id });
      }}
      onBlur={() => setHot(null)}
      onPointerEnter={() => setHot({ kind: 'repository', id: r.id })}
      onPointerLeave={() => setHot(null)}
    >
      <span className="c12-repo__name">{r.name}</span>
      <span
        className="c12-repo__state"
        data-tone={off ? (r.leftInstallation ? 'problem' : 'off') : 'ok'}
      >
        <span aria-hidden="true">{off ? (r.leftInstallation ? '✕' : '○') : '✓'}</span>{' '}
        {r.poolOn ? ui.poolOn : ui.poolOff} · {g.routing[r.routing]}
      </span>
      {counts.waiting + counts.running > 0 ? (
        <span className="c12-repo__counts">
          {counts.waiting > 0 ? (
            <span data-tone={counts.needsYou ? 'warn' : 'off'}>
              <span aria-hidden="true">◷</span> {counts.waiting} {g.jobState.queued}
            </span>
          ) : null}
          {counts.running > 0 ? (
            <span data-tone="info">
              <span aria-hidden="true">▶</span> {counts.running} {g.jobState.running}
            </span>
          ) : null}
        </span>
      ) : null}
      {flash ? (
        <span key={flash.key} className="c12-flash" data-result={flash.result}>
          <span aria-hidden="true">{RES[flash.result]}</span> {g.result[flash.result]}
        </span>
      ) : null}
    </button>
  );
}

const RES = {
  success: '✓',
  failure: '✕',
  cancelled: '○',
  timed_out: '◔',
  lost: '✕',
} as const;

function MachineCard({
  c,
  m,
  setHot,
  nav,
  budgetText,
}: {
  c: MapContext;
  m: MachineNode;
  setHot: (p: Pick | null) => void;
  nav: NavApi;
  budgetText: string | null;
}) {
  const { shape, live, ui, pick, setPick } = c;
  const g = ui.graph;
  const ml = live.machines[m.id]!;
  const slots = shape.slotsOf(m.id);
  const picked = same(pick, 'machine', m.id);
  const load = ml.load;
  const tickets = live.tickets.filter((t) => t.to === m.id);
  const stateWord = ml.overBudget ? g.fold.overBudget : g.machineState[ml.state];
  const tone =
    ml.state === 'offline' || ml.overBudget
      ? 'problem'
      : ml.state === 'drained' || ml.state === 'paused'
        ? 'warn'
        : 'ok';
  const glyph = ml.overBudget ? '✕' : MACHINE_GLYPH[ml.state];
  return (
    <article
      className="c12-machine"
      data-state={ml.state}
      data-tone={tone}
      data-picked={picked ? 'true' : undefined}
    >
      <button
        type="button"
        className="c12-machine__head"
        data-nid={m.id}
        aria-pressed={picked}
        tabIndex={nav.tab(m.id)}
        onClick={() => setPick(picked ? null : { kind: 'machine', id: m.id })}
        onFocus={() => {
          nav.focus(m.id);
          setHot({ kind: 'machine', id: m.id });
        }}
        onBlur={() => setHot(null)}
        onPointerEnter={() => setHot({ kind: 'machine', id: m.id })}
        onPointerLeave={() => setHot(null)}
      >
        <span className="c12-machine__name">{m.name}</span>
        <span className="c12-machine__state" data-tone={tone}>
          <span aria-hidden="true">{glyph}</span> {stateWord}
          {ml.battery ? ` · ${g.battery}` : ''}
        </span>
      </button>
      <div className="c12-machine__load" data-over={ml.overBudget ? 'true' : undefined}>
        <span className="c12-machine__lbl">{g.facts.load}</span>
        <span
          className="c12-meter"
          role="img"
          aria-label={`${g.facts.load} ${load ?? 0}%, ${g.facts.budget} ${m.loadBudget}%`}
          style={
            {
              '--load': `${load ?? 0}%`,
              '--budget': `${m.loadBudget}%`,
            } as React.CSSProperties
          }
        >
          <span className="c12-meter__bar" aria-hidden="true">
            {blocks(load ?? 0, 12)}
          </span>
          <span className="c12-meter__mark" aria-hidden="true" />
        </span>
        <span className="c12-machine__num">
          {load === null ? '—' : `${load}%`}
          <span className="c12-dim"> / {m.loadBudget}%</span>
        </span>
      </div>
      {budgetText ? (
        <p className="c12-machine__pool">
          {g.facts.poolSize} {budgetText}
        </p>
      ) : null}
      <ul className="c12-slots" aria-label={g.facts.slots}>
        {slots.map((s) => {
          const jobId = live.slots[s.id];
          const job = jobId ? (shape.byId.get(jobId) as JobNode | undefined) : undefined;
          const jl = jobId ? live.jobs[jobId] : undefined;
          const st = jl?.state === 'starting' ? 'starting' : job ? 'running' : 'free';
          const off = ml.state === 'offline';
          const sp = same(pick, 'slot', s.id);
          return (
            <li key={s.id}>
              <button
                type="button"
                className="c12-slot"
                data-nid={s.id}
                data-st={off ? 'off' : st}
                data-picked={sp ? 'true' : undefined}
                aria-pressed={sp}
                tabIndex={nav.tab(s.id)}
                aria-label={`${g.nodeKind.slot} ${s.n}, ${g.slot.kind[s.slotKind]}, ${off ? g.machineState.offline : job ? `${g.slot.heldBy} ${job.name}` : g.slot.free}`}
                onClick={() => setPick(sp ? null : { kind: 'slot', id: s.id })}
                onFocus={() => {
                  nav.focus(s.id);
                  setHot({ kind: 'slot', id: s.id });
                }}
                onBlur={() => setHot(null)}
                onPointerEnter={() => setHot({ kind: 'slot', id: s.id })}
                onPointerLeave={() => setHot(null)}
              >
                <span className="c12-slot__top">
                  <span aria-hidden="true">
                    {off ? '✕' : st === 'running' ? '▶' : st === 'starting' ? '◔' : '○'}
                  </span>{' '}
                  {s.n}
                  <span className="c12-dim"> {g.slot.kind[s.slotKind]}</span>
                </span>
                <span className="c12-slot__job">
                  {off ? g.runnerState.offline : job ? job.name : g.slot.free}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="c12-machine__tickets" data-n={tickets.length}>
        <span className="c12-machine__lbl">{g.facts.tickets}</span>{' '}
        <strong>{tickets.length}</strong>
        {tickets.slice(0, 3).map((t) => (
          <span key={t.id} className="c12-ticket">
            #{t.place} {shape.byId.get(t.from)?.name}
          </span>
        ))}
        {tickets.length > 3 ? (
          <span className="c12-dim">+{tickets.length - 3}</span>
        ) : null}
      </p>
    </article>
  );
}

// ---------------------------------------------------------------------------------------------- keyboard

export interface NavApi {
  tab: (id: string) => 0 | -1;
  focus: (id: string) => void;
}

function useBoardKeys(
  cols: readonly (readonly string[])[],
  boxRef: RefObject<HTMLElement | null>,
) {
  const [cur, setCur] = useState<string | null>(null);
  const all = cols.flat();
  const first = all[0] ?? null;
  const active = cur && all.includes(cur) ? cur : first;
  const focusId = useCallback(
    (id: string) => {
      setCur(id);
      boxRef.current
        ?.querySelector<HTMLElement>(`[data-nid="${CSS.escape(id)}"]`)
        ?.focus();
    },
    [boxRef],
  );
  const api: NavApi = {
    tab: (id) => (id === active ? 0 : -1),
    focus: (id) => setCur(id),
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-nid]');
    const id = target?.dataset.nid;
    if (!id) return;
    let ci = cols.findIndex((c) => c.includes(id));
    if (ci < 0) return;
    const ri = cols[ci]!.indexOf(id);
    const nonEmpty = (from: number, dir: 1 | -1) => {
      let k = from + dir;
      while (k >= 0 && k < cols.length && cols[k]!.length === 0) k += dir;
      return k >= 0 && k < cols.length ? k : -1;
    };
    let next: string | undefined;
    switch (e.key) {
      case 'ArrowDown':
        next = cols[ci]![ri + 1];
        break;
      case 'ArrowUp':
        next = cols[ci]![ri - 1];
        break;
      case 'ArrowRight': {
        ci = nonEmpty(ci, 1);
        if (ci >= 0) next = cols[ci]![Math.min(ri, cols[ci]!.length - 1)];
        break;
      }
      case 'ArrowLeft': {
        ci = nonEmpty(ci, -1);
        if (ci >= 0) next = cols[ci]![Math.min(ri, cols[ci]!.length - 1)];
        break;
      }
      case 'Home':
        next = cols[ci]![0];
        break;
      case 'End':
        next = cols[ci]![cols[ci]!.length - 1];
        break;
      default:
        return;
    }
    e.preventDefault();
    if (next) focusId(next);
  };
  return { api, onKeyDown };
}

// ---------------------------------------------------------------------------------------------- the board

/** One token travels the wire when a job starts: from where its chip stood to its slot, under 600 ms. */
function useTokens(
  box: RefObject<HTMLDivElement | null>,
  clock: GraphClock,
  tick: string,
) {
  const rects = useRef(new Map<string, { x: number; y: number }>());
  const [token, setToken] = useState<{ key: string; glyph: string } | null>(null);
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const started = clock.fresh.find((e) => e.kind === 'started');
    if (
      started &&
      started.kind === 'started' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const from = rects.current.get(started.job);
      const to = root
        .querySelector<HTMLElement>(`[data-nid="${CSS.escape(started.slot)}"]`)
        ?.getBoundingClientRect();
      const el = root.querySelector<HTMLElement>('.c12-token');
      if (from && to && el) {
        const dx = to.left - base.left + 8;
        const dy = to.top - base.top + 6;
        el.animate(
          [
            { transform: `translate(${from.x}px, ${from.y}px)`, opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px)`, opacity: 1 },
          ],
          { duration: 520, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'forwards' },
        ).finished.then(
          () => setToken(null),
          () => setToken(null),
        );
        setToken({ key: started.job, glyph: '▸' });
      }
    }
    const next = new Map<string, { x: number; y: number }>();
    root.querySelectorAll<HTMLElement>('.c12-job[data-nid]').forEach((el) => {
      const r = el.getBoundingClientRect();
      next.set(el.dataset.nid!, { x: r.left - base.left + 8, y: r.top - base.top + 6 });
    });
    rects.current = next;
  }, [box, clock.fresh, tick]);
  return token;
}

export function Board({
  c,
  poolCards,
}: {
  c: MapContext;
  poolCards: ReadonlyMap<string, string>;
}) {
  const { graph, shape, live, clock, ui, pick } = c;
  const g = ui.graph;
  const box = useRef<HTMLDivElement>(null);
  const [hot, setHot] = useState<Pick | null>(null);
  const cols = gateColumns(graph, shape, live);
  const counts = repoCounts(shape, live);

  const navCols: string[][] = [
    shape.repos.map((r) => r.id),
    ...cols.map((col) => [
      gateKey(col.gate.id),
      ...col.groups.flatMap((gr) => [...(gr.label ? [gr.label.id] : []), ...gr.jobs]),
    ]),
    shape.machines.flatMap((m) => [m.id, ...shape.slotsOf(m.id).map((s) => s.id)]),
  ];
  const { api, onKeyDown } = useBoardKeys(navCols, box);

  const lit = pathOf(hot ?? pick, shape, live);
  const pairs = wiresOf(hot ?? pick, shape, live);
  const tick = `${live.applied}|${pick?.id ?? ''}|${hot?.id ?? ''}`;
  const token = useTokens(box, clock, tick);

  const freshJobs = new Set(
    clock.fresh.flatMap((e) =>
      e.kind === 'queued' || e.kind === 'waiting' ? [e.job] : [],
    ),
  );
  const [flash, setFlash] = useState<{
    repo: string;
    result: keyof typeof RES;
    key: number;
  } | null>(null);
  const lastFinished = clock.fresh.filter((e) => e.kind === 'finished').at(-1);
  const flashKey = lastFinished
    ? `${lastFinished.t}-${lastFinished.kind === 'finished' ? lastFinished.job : ''}-${clock.loop}`
    : '';
  const seen = useRef('');
  useLayoutEffect(() => {
    if (!lastFinished || lastFinished.kind !== 'finished' || seen.current === flashKey)
      return;
    seen.current = flashKey;
    const repo = shape.repoOf(lastFinished.job);
    if (!repo) return;
    setFlash({ repo: repo.id, result: lastFinished.result, key: Date.now() });
    const t = window.setTimeout(() => setFlash(null), 1600);
    return () => window.clearTimeout(t);
  }, [lastFinished, flashKey, shape]);

  const systems = shape.systems;
  const has = (id: string) => (lit.size === 0 ? undefined : lit.has(id) ? 'on' : 'off');

  return (
    <div
      className="c12-board"
      ref={box}
      data-dim={lit.size > 0 ? 'true' : undefined}
      onKeyDown={onKeyDown}
    >
      <Wires box={box} pairs={pairs} tick={tick} />
      <span className="c12-token" aria-hidden="true" data-on={token ? 'true' : undefined}>
        {token?.glyph}
      </span>
      <section className="c12-zone c12-zone--repos" aria-label={g.nodeKind.repository}>
        <h3 className="c12-zone__title">
          <span aria-hidden="true">┌ </span>
          {g.nodeKind.repository}
        </h3>
        <ul className="c12-zone__list">
          {shape.repos.map((r) => (
            <li key={r.id} data-lit={has(r.id)}>
              <RepoNode
                c={c}
                r={r}
                counts={counts.get(r.id)!}
                flash={flash && flash.repo === r.id ? flash : null}
                setHot={setHot}
                nav={api}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="c12-zone c12-zone--gates" aria-label={g.gatesTitle}>
        <ol className="c12-gates">
          {cols.map((col) => {
            const gk = gateKey(col.gate.id);
            const gp = same(pick, 'gate', gk);
            return (
              <li
                key={col.gate.id}
                className="c12-gate"
                data-n={col.gate.id}
                data-lit={has(gk)}
              >
                <button
                  type="button"
                  className="c12-gate__head"
                  data-nid={gk}
                  aria-pressed={gp}
                  data-picked={gp ? 'true' : undefined}
                  tabIndex={api.tab(gk)}
                  title={col.gate.passes}
                  onClick={() => c.setPick(gp ? null : { kind: 'gate', id: gk })}
                  onFocus={() => api.focus(gk)}
                >
                  <span className="c12-gate__no" aria-hidden="true">
                    {col.gate.id}
                  </span>
                  <span className="c12-gate__name">
                    <span className="kit-sr">
                      {g.gateWord} {col.gate.id}:{' '}
                    </span>
                    {col.gate.name}
                  </span>
                  <span className="c12-gate__count" data-n={col.count}>
                    {col.count}
                  </span>
                </button>
                <div className="c12-gate__body">
                  {col.groups.length === 0 ? (
                    <p className="c12-gate__none">
                      <span aria-hidden="true">·</span> {g.noJobs}
                    </p>
                  ) : (
                    col.groups.map((gr) => (
                      <div
                        key={gr.key}
                        className="c12-group"
                        data-reason={gr.reason ?? undefined}
                      >
                        {gr.label ? (
                          <button
                            type="button"
                            className="c12-group__label"
                            data-nid={gr.label.id}
                            data-picked={
                              same(pick, 'label', gr.label.id) ? 'true' : undefined
                            }
                            aria-pressed={same(pick, 'label', gr.label.id)}
                            tabIndex={api.tab(gr.label.id)}
                            onClick={() =>
                              c.setPick(
                                same(pick, 'label', gr.label!.id)
                                  ? null
                                  : { kind: 'label', id: gr.label!.id },
                              )
                            }
                            onFocus={() => {
                              api.focus(gr.label!.id);
                              setHot({ kind: 'label', id: gr.label!.id });
                            }}
                            onBlur={() => setHot(null)}
                          >
                            <code>{gr.label.name}</code>
                            <span className="c12-group__why" data-tone="problem">
                              <span aria-hidden="true">⊘</span> {g.looseLabel}
                              <span className="c12-caret" aria-hidden="true">
                                ▌
                              </span>
                            </span>
                          </button>
                        ) : gr.reason ? (
                          <p className="c12-group__reason">
                            <span aria-hidden="true">{reasonGlyph(gr.reason)}</span>{' '}
                            {g.reasons[gr.reason].short}
                            <span className="c12-group__n"> ×{gr.jobs.length}</span>
                          </p>
                        ) : null}
                        <ul className="c12-group__jobs">
                          {gr.jobs.map((id) => (
                            <li key={id} data-lit={has(id)}>
                              <JobChip
                                c={c}
                                id={id}
                                fresh={freshJobs.has(id)}
                                setHot={setHot}
                                nav={api}
                              />
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="c12-zone c12-zone--machines" aria-label={g.nodeKind.machine}>
        <h3 className="c12-zone__title">
          <span aria-hidden="true">┌ </span>
          {g.nodeKind.machine}
        </h3>
        {systems.map((s) => {
          const ms = shape.machines.filter((m) => m.parent === s.id);
          return (
            <div key={s.id} className="c12-system">
              <h4 className="c12-system__name">
                <span aria-hidden="true">├─ </span>
                {s.name}
              </h4>
              <ul className="c12-system__list">
                {ms.map((m) => (
                  <li key={m.id} data-lit={has(m.id)}>
                    <MachineCard
                      c={c}
                      m={m}
                      setHot={setHot}
                      nav={api}
                      budgetText={poolCards.get(m.id) ?? null}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>
      <Legend ui={ui} />
    </div>
  );
}

function Legend({ ui }: { ui: ConceptProps['ui'] }): ReactNode {
  const g = ui.graph;
  return (
    <p className="c12-legend">
      <span>
        <span aria-hidden="true">◷</span> {g.jobState.queued}
      </span>
      <span>
        <span aria-hidden="true">⊘</span> {g.looseLabel}
      </span>
      <span>
        <span aria-hidden="true">◔</span> {g.jobState.starting}
      </span>
      <span>
        <span aria-hidden="true">▶</span> {g.jobState.running}
      </span>
      <span>
        <span aria-hidden="true">○</span> {g.slot.free}
      </span>
    </p>
  );
}
