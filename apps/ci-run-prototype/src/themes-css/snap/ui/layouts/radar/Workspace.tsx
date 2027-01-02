// The workspace of the Radar Overview (CRSP508): the map, the tree and the table of one pool behind one switch (the
// choice is remembered), the seven gates unrolled under the picture and the detail pane of the chosen node. The same
// nodes and the same words in every view; none of them is a fallback, each is an equal view.
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Button, LinkButton } from '../../components/Button';
import { Segmented } from '../../components/Controls';
import { DetailPane } from '../../components/DetailPane';
import { OrbitMap } from './OrbitMap';
import { readTimes, type MotionFlags } from './motionFacts';
import {
  GATES,
  GATE_GLYPH,
  describeNode,
  factsOf,
  indexOrbit,
  needsOwner,
  layoutOrbit,
  openTarget,
  reasonShort,
  type GateId,
  type NodeLine,
  type OrbitModel,
} from './orbitData';
import { GATE_NAMES, GATE_PASSES, WORDS } from './overviewWords';

export type View = 'map' | 'tree' | 'table';
export const VIEW_STORE = 'crsp.radar.overview.view';
const VIEWS: readonly View[] = ['map', 'tree', 'table'];

const isPhone = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(max-width: 699px)').matches;

/** The view of the workspace: the remembered one, else Map, and Tree on a phone (the map needs room). */
export function initialView(): View {
  try {
    const v = window.localStorage.getItem(VIEW_STORE);
    const hit = VIEWS.find((x) => x === v);
    if (hit) return hit;
  } catch {
    // Storage may be blocked; the default applies.
  }
  return isPhone() ? 'tree' : 'map';
}

function keepView(v: View): void {
  try {
    window.localStorage.setItem(VIEW_STORE, v);
  } catch {
    // The choice still applies for this visit.
  }
}

// ------------------------------------------------------------------------------------------------ tree

const GROUP = { supply: 'group:supply', demand: 'group:demand' } as const;

interface Row {
  id: string;
  line: NodeLine | undefined;
  group: string | null;
  level: number;
  parent: string | null;
  kids: number;
  pos: number;
  size: number;
  prefix: string;
}

function treeRows(model: OrbitModel, open: ReadonlySet<string>): Row[] {
  const idx = indexOrbit(model);
  const childrenOf = (id: string): string[] => {
    if (id === GROUP.supply) return model.systems.map((s) => s.id);
    if (id === GROUP.demand) return model.repos.map((r) => r.id);
    const sys = idx.system.get(id);
    if (sys) return [...sys.machines];
    const m = idx.machine.get(id);
    if (m) return m.slots.map((s) => s.id);
    const r = idx.repo.get(id);
    if (r) return model.jobs.filter((j) => j.repoId === r.id).map((j) => j.id);
    return [];
  };
  const rows: Row[] = [];
  const visit = (
    id: string,
    group: string | null,
    level: number,
    parent: string | null,
    pos: number,
    size: number,
    trail: boolean[],
  ) => {
    const kids = childrenOf(id);
    const last = pos === size;
    const prefix =
      level === 0
        ? ''
        : `${trail.map((t) => (t ? '   ' : '│  ')).join('')}${last ? '└─ ' : '├─ '}`;
    rows.push({
      id,
      line: group ? undefined : describeNode(model, id),
      group,
      level,
      parent,
      kids: kids.length,
      pos,
      size,
      prefix,
    });
    if (!open.has(id)) return;
    kids.forEach((k, i) =>
      visit(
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
  [GROUP.supply, GROUP.demand].forEach((g, i) => visit(g, g, 0, null, i + 1, 2, []));
  return rows;
}

function ancestorsOf(model: OrbitModel, id: string): string[] {
  const idx = indexOrbit(model);
  const j = idx.job.get(id);
  if (j) return [j.repoId, GROUP.demand];
  if (idx.repo.has(id)) return [GROUP.demand];
  const s = idx.slot.get(id);
  if (s) {
    const m = idx.machine.get(s.machineId);
    return [s.machineId, ...(m ? [m.systemId] : []), GROUP.supply];
  }
  const m = idx.machine.get(id);
  if (m) return [m.systemId, GROUP.supply];
  if (idx.system.has(id)) return [GROUP.supply];
  return [];
}

export function Tree({
  model,
  sel,
  onSelect,
}: {
  model: OrbitModel;
  sel: string | null;
  onSelect: (id: string | null) => void;
}) {
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () =>
      new Set<string>([
        GROUP.supply,
        GROUP.demand,
        ...model.systems.map((s) => s.id),
        ...model.repos.map((r) => r.id),
      ]),
  );
  const [focus, setFocus] = useState<string>(GROUP.supply);
  const box = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => treeRows(model, open), [model, open]);

  // A node chosen on another view opens its way here.
  useEffect(() => {
    if (!sel) return;
    setOpen((o) => {
      const need = ancestorsOf(model, sel).filter((a) => !o.has(a));
      return need.length === 0 ? o : new Set([...o, ...need]);
    });
    setFocus(sel);
  }, [sel, model]);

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
        if (row.line) onSelect(row.id);
        else toggle(row.id, !open.has(row.id));
        break;
      default:
    }
  };

  return (
    <div
      ref={box}
      className="rdr-tree"
      role="tree"
      aria-label={WORDS.title}
      onKeyDown={onKey}
    >
      {rows.map((r) => {
        const d = r.line;
        const title = r.group === GROUP.supply ? WORDS.supply : WORDS.demand;
        return (
          <div
            key={r.id}
            className="rdr-row"
            role="treeitem"
            data-rid={r.id}
            data-tone={d?.tone}
            data-sel={sel === r.id ? 'true' : undefined}
            aria-level={r.level + 1}
            aria-posinset={r.pos}
            aria-setsize={r.size}
            aria-expanded={r.kids > 0 ? open.has(r.id) : undefined}
            aria-selected={sel === r.id}
            tabIndex={focus === r.id ? 0 : -1}
            onFocus={() => setFocus(r.id)}
            onClick={() => {
              setFocus(r.id);
              if (d) onSelect(sel === r.id ? null : r.id);
              else toggle(r.id, !open.has(r.id));
            }}
          >
            <span className="rdr-row__tree" aria-hidden="true">
              {r.prefix}
              {r.kids > 0 ? (open.has(r.id) ? '▾ ' : '▸ ') : '  '}
            </span>
            {d ? (
              <>
                <span className="rdr-row__glyph" aria-hidden="true">
                  {d.glyph}
                </span>
                <span className="rdr-row__kind">{d.kindWord}</span>
                <span className="rdr-row__name">{d.name}</span>
                <span className="rdr-row__state">{d.state}</span>
                {d.why ? <span className="rdr-row__why">{d.why}</span> : null}
              </>
            ) : (
              <span className="rdr-row__group">{title}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ table

export function NodeTable({
  model,
  sel,
  onSelect,
}: {
  model: OrbitModel;
  sel: string | null;
  onSelect: (id: string | null) => void;
}) {
  const lines = useMemo(() => {
    const ids = [
      ...model.systems.map((s) => s.id),
      ...model.machines.map((m) => m.id),
      ...model.repos.map((r) => r.id),
      ...model.jobs.map((j) => j.id),
    ];
    return ids.flatMap((id) => describeNode(model, id) ?? []);
  }, [model]);
  return (
    <div className="rdr-tablewrap">
      <table className="rdr-table">
        <caption>{WORDS.title}</caption>
        <thead>
          <tr>
            <th scope="col">{WORDS.columns.kind}</th>
            <th scope="col">{WORDS.columns.state}</th>
            <th scope="col">{WORDS.columns.why}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((d) => (
            <tr
              key={d.id}
              data-tone={d.tone}
              data-sel={sel === d.id ? 'true' : undefined}
            >
              <th scope="row">
                <button
                  type="button"
                  aria-pressed={sel === d.id}
                  onClick={() => onSelect(sel === d.id ? null : d.id)}
                >
                  <span aria-hidden="true">{d.glyph}</span>{' '}
                  <span className="rdr-dim">{d.kindWord}</span> {d.name}
                </button>
              </th>
              <td>{d.state}</td>
              <td>{d.why ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ gates

/** The seven gates unrolled: the rings of the map, in order, with the jobs stopped at each. */
export function GateStrip({
  model,
  gate,
  onGate,
  hot,
  onHot,
}: {
  model: OrbitModel;
  gate: GateId | null;
  onGate: (g: GateId | null) => void;
  /** LOOK320: the step lit by the pointer or the focus, here or on its ring of the map (the box and the ring are one). */
  hot?: GateId | null | undefined;
  onHot?: ((g: GateId | null) => void) | undefined;
}) {
  const idx = useMemo(() => indexOrbit(model), [model]);
  return (
    <ol className="rdr-gates" aria-label={WORDS.gatesTitle}>
      {GATES.map((id) => {
        const stopped = model.stops[id];
        const n = stopped.length;
        const reasons = [
          ...new Set(
            stopped.map((j) => reasonShort(idx.job.get(j)?.reason ?? 'unknown')),
          ),
        ];
        return (
          <li key={id}>
            <button
              type="button"
              aria-pressed={gate === id}
              data-n={n > 0 ? 'true' : undefined}
              data-bad={needsOwner(id) && n > 0 ? 'true' : undefined}
              data-gate={id}
              data-hot={hot === id ? 'true' : undefined}
              onClick={() => onGate(gate === id ? null : id)}
              onPointerEnter={() => onHot?.(id)}
              onPointerLeave={() => onHot?.(null)}
              onFocus={() => onHot?.(id)}
              onBlur={() => onHot?.(null)}
              title={GATE_PASSES[id]}
            >
              <span className="rdr-gates__n">{id}</span>
              <span className="rdr-gates__name">{GATE_NAMES[id]}</span>
              <span className="rdr-gates__count">
                {GATE_GLYPH[id]} {n}
              </span>
              <span className="rdr-gates__why">
                {reasons.length === 0 ? WORDS.noJobs : reasons.join(', ')}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

// ------------------------------------------------------------------------------------------------ the workspace

/**
 * The live model, or the one that was on screen when Pause was pressed, and how many updates arrived since (the
 * prototype's "PAUSED · n events waiting"). Resume shows the latest model again.
 */
export function usePausable(model: OrbitModel): {
  shown: OrbitModel;
  paused: boolean;
  held: number;
  toggle: () => void;
} {
  const [frozen, setFrozen] = useState<OrbitModel | null>(null);
  const [held, setHeld] = useState(0);
  const last = useRef(model);
  useEffect(() => {
    if (last.current === model) return;
    last.current = model;
    if (frozen) setHeld((n) => n + 1);
  }, [model, frozen]);
  return {
    shown: frozen ?? model,
    paused: frozen !== null,
    held,
    toggle: () => {
      setHeld(0);
      setFrozen((f) => (f ? null : last.current));
    },
  };
}

/** Pause and Resume of the map, with the held-updates line while paused. */
function PauseButton({ pause }: { pause: ReturnType<typeof usePausable> }) {
  return (
    <span className="rdr-pausectl">
      <Button pressed={pause.paused} onPress={pause.toggle}>
        <span aria-hidden="true">{pause.paused ? '▶' : '‖'}</span>{' '}
        {pause.paused ? WORDS.live.resume : WORDS.live.pause}{' '}
        <kbd className="ds-kbd">p</kbd>
      </Button>
      {pause.paused ? (
        <span className="rdr-paused" role="status">
          {WORDS.live.paused} · {pause.held} {WORDS.live.held}
        </span>
      ) : null}
    </span>
  );
}

export function Workspace({
  model: live,
  product,
  centre,
  savedMinutes,
  view: fixedView,
  motion,
}: {
  model: OrbitModel;
  product: string;
  centre: string;
  /** LOOK227 (D374): the page picks Map, Tree or Table in its own view switch; the workspace then draws no switch.
   * CRSP770 (owner 08 Dec): Pause stays inside the Map view. */
  view?: View | undefined;
  /** The minutes saved today, drawn at the end of the control row; left out while not loaded. */
  savedMinutes?: number | undefined;
  /** LOOK315: the kinds of motion the page switched on; left out, the map keeps still. */
  motion?: MotionFlags | undefined;
}) {
  // The drawing fits the visible height: its top is told to the CSS, which sizes the stage from what is left.
  const stageRef = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const tell = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.setProperty('--rdr-top', `${Math.round(top)}px`);
    };
    tell();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(tell);
    watch.observe(document.documentElement);
    return () => watch.disconnect();
  }, []);
  const pause = usePausable(live);
  // LOOK320: how long the DONE ring keeps a finished job, from the tokens, for its legend line
  const [doneMin, setDoneMin] = useState({ ok: 3, failed: 10 });
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const t = readTimes(el);
    setDoneMin({
      ok: Math.round(t.done / 60000),
      failed: Math.round(t.doneFailed / 60000),
    });
  }, []);
  // A page-picked Tree or Table is always live; the Map (own switch or page-picked) can be paused.
  const pausable = !fixedView || fixedView === 'map';
  const model = pausable ? pause.shown : live;
  const [ownView, setView] = useState<View>(initialView);
  const view = fixedView ?? ownView;
  const [gate, setGate] = useState<GateId | null>(null);
  const [hotGate, setHotGate] = useState<GateId | null>(null);
  // LOOK320 (owner 11 Dec): the map opens with nothing picked (no detail pane, no lit route); a node is picked only by a
  // press or Enter.
  const [sel, setSel] = useState<string | null>(null);
  const layout = useMemo(() => layoutOrbit(model), [model]);

  // Escape lets go of the node; p pauses and resumes the picture.
  const toggleRef = useRef(pause.toggle);
  toggleRef.current = pause.toggle;
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')
      )
        return;
      if (e.key === 'Escape') setSel(null);
      if (fixedView && fixedView !== 'map') return;
      if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey)
        toggleRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fixedView]);

  const chosen = sel ? describeNode(model, sel) : undefined;
  // The prototype's order: the state and the reason first, then the facts.
  const facts = sel ? factsOf(model, sel) : [];
  const target = sel ? openTarget(model, sel) : null;

  let main: ReactNode;
  if (view === 'map')
    main = (
      <OrbitMap
        model={model}
        layout={layout}
        sel={sel}
        onSelect={setSel}
        gate={gate}
        centre={centre}
        product={product}
        motion={motion}
        frozenAt={pause.paused ? pause.shown.asOf : undefined}
        hotGate={hotGate}
        onHotGate={setHotGate}
        onGate={setGate}
      />
    );
  else if (view === 'tree') main = <Tree model={model} sel={sel} onSelect={setSel} />;
  else main = <NodeTable model={model} sel={sel} onSelect={setSel} />;

  return (
    <section className="rdr-ws" aria-label={WORDS.title} data-view={view}>
      <div className="rdr-ws__main">
        {fixedView === 'map' ? null : fixedView ? null : (
          <div className="rdr-controls">
            <Segmented<View>
              label={WORDS.view.label}
              options={[
                {
                  value: 'map',
                  label: (
                    <>
                      <span aria-hidden="true">◎</span> {WORDS.view.map}
                    </>
                  ),
                },
                {
                  value: 'tree',
                  label: (
                    <>
                      <span aria-hidden="true">├</span> {WORDS.view.tree}
                    </>
                  ),
                },
                {
                  value: 'table',
                  label: (
                    <>
                      <span aria-hidden="true">▦</span> {WORDS.view.table}
                    </>
                  ),
                },
              ]}
              value={view}
              allLabel={null}
              onChange={(v) => {
                if (v === '') return;
                keepView(v);
                setView(v);
              }}
            />
            <PauseButton pause={pause} />
            {savedMinutes !== undefined ? (
              <span className="rdr-saved">
                <span aria-hidden="true">▲</span> {WORDS.live.saved} <b>{savedMinutes}</b>
              </span>
            ) : null}
          </div>
        )}
        <div className="rdr-stage" ref={stageRef} data-full={full || undefined}>
          {fixedView === 'map' ? (
            <div className="rdr-stage__pause">
              <PauseButton pause={pause} />
            </div>
          ) : null}
          {fixedView === 'map' ? (
            <div className="rdr-stage__full">
              <Button onPress={() => setFull((v) => !v)} pressed={full}>
                {full ? 'Fit to width' : 'Open full size'}
              </Button>
            </div>
          ) : null}
          {main}
          {chosen ? (
            <div className="rdr-ws__card" data-tone={chosen.tone}>
              <DetailPane
                title={chosen ? `${chosen.kindWord} ${chosen.name}` : WORDS.pane.title}
                tone={chosen?.tone}
                action={
                  target ? (
                    <LinkButton to={target} kind="primary">
                      {WORDS.pane.open} ›
                    </LinkButton>
                  ) : undefined
                }
                onClose={() => setSel(null)}
                words={{ close: WORDS.pane.close }}
                always
              >
                {chosen ? (
                  <>
                    <p className="rdr-pane__state">
                      <span aria-hidden="true">{chosen.glyph}</span> {chosen.state}
                    </p>
                    {chosen.why ? <p className="rdr-why">{chosen.why}</p> : null}
                    {facts.length > 0 ? (
                      <dl className="ds-detail__facts">
                        {facts.map(([k, v]) => (
                          <div key={k}>
                            <dt>{k}</dt>
                            <dd>{v}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                  </>
                ) : null}
              </DetailPane>
            </div>
          ) : null}
        </div>
        {view === 'map' ? (
          <p className="rdr-legend">
            {WORDS.done.legend(doneMin.ok, doneMin.failed)}
            <span className="rdr-legend__item" data-tone="ok">
              <span aria-hidden="true">■</span> {WORDS.done.result['success']}
            </span>
            <span className="rdr-legend__item" data-tone="problem">
              <span aria-hidden="true">✕</span> {WORDS.done.result['failure']}
            </span>
            <span className="rdr-legend__item" data-tone="off">
              <span aria-hidden="true">□</span> {WORDS.done.offLegend}
            </span>
          </p>
        ) : null}
        <GateStrip
          model={model}
          gate={gate}
          onGate={setGate}
          hot={view === 'map' ? hotGate : null}
          onHot={setHotGate}
        />
      </div>
    </section>
  );
}
