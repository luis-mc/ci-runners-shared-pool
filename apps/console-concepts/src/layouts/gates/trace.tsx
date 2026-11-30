// Gate Board: select to trace. The selection (a job, a repository, a run, a label or a machine) lives here, with the
// route of the selected job as chips, the tags that appear at both ends (job card and machine block), the machine
// rack and the board host that lights the route on the shared Step board. No free line: at most one elbow (Elbow).
// Words come from data.ts through `ui`; this file writes none.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { Link } from 'react-router-dom';
import type { Meter } from '../../data.ts';
import { PartsLive, StepBoard, type PartEnv } from '../../parts/index.ts';
import { useLive } from '../../parts/live.tsx';
import type {
  GraphMachineState,
  JobNode,
  LayoutProps,
  MachineNode,
  RunnerNode,
} from '../../screens.ts';
import {
  defaultRun,
  jobViews,
  lanesFor,
  statusLine,
  stepModel,
  type BoardScope,
  type JobView,
} from '../../steps.ts';

export type P = LayoutProps;

export const envOf = (p: P): PartEnv => ({
  data: p.data,
  ui: p.ui,
  graph: p.graph,
  useGraphClock: p.useGraphClock,
  href: p.href,
});

export type SelKind = 'job' | 'repo' | 'run' | 'label' | 'machine';
export interface Sel {
  kind: SelKind;
  id: string;
}

/** One chip of the route strip. `sel` is what choosing it selects; `scroll` is the element it brings into view. */
export interface RouteChip {
  key: string;
  text: string;
  sub?: string;
  title: string;
  sel: Sel | null;
  scroll: string | null;
}

interface TraceValue {
  props: P;
  views: readonly JobView[];
  sel: Sel | null;
  setSel: (s: Sel | null) => void;
  /** Job ids on the route, or null while nothing is selected. */
  lit: ReadonlySet<string> | null;
  litMachines: ReadonlySet<string> | null;
  hot: string | null;
  setHot: (id: string | null) => void;
  chips: readonly RouteChip[];
  /** The text of the strip while nothing is selected; null: the layout draws no strip (the Pool tree has its own). */
  idle: string | null | undefined;
  setIdle: (s: string | null | undefined) => void;
}

const TraceContext = createContext<TraceValue | null>(null);

export function useTrace(): TraceValue {
  const v = useContext(TraceContext);
  if (!v) throw new Error('no trace');
  return v;
}

const labelOf = (props: P, jobId: string): string => {
  const n = props.graph.nodes.find((x) => x.id === jobId);
  const labels = n && n.kind === 'job' ? (n as JobNode).labels : [];
  return labels[labels.length - 1] ?? '';
};

export function tagText(v: JobView): string {
  const mark = v.slot ? ` ■${v.slot}` : v.place ? ` #${v.place}` : '';
  return `▣ ${v.machine ?? ''}${mark}`;
}

function routeOf(props: P, v: JobView): RouteChip[] {
  const { ui, graph } = props;
  const k = ui.graph.nodeKind;
  const out: RouteChip[] = [
    {
      key: 'repo',
      text: v.repo,
      title: k.repository,
      sel: { kind: 'repo', id: v.run.repoId },
      scroll: null,
    },
    {
      key: 'run',
      text: v.run.workflow,
      title: k.workflow,
      sel: { kind: 'run', id: v.run.key },
      scroll: null,
    },
    {
      key: 'job',
      text: v.name,
      title: k.job,
      sel: { kind: 'job', id: v.id },
      scroll: `[data-gb="${v.id}"]`,
    },
  ];
  const label = labelOf(props, v.id);
  if (label)
    out.push({
      key: 'label',
      text: label,
      title: k.label,
      sel: { kind: 'label', id: label },
      scroll: null,
    });
  const reason = v.reason ? graph.gates.reasons[v.reason].short : undefined;
  out.push({
    key: 'step',
    text: ui.steps.names[v.step],
    ...(reason && (v.step === 'finding' || v.step === 'room') ? { sub: reason } : {}),
    title: ui.graph.gateWord,
    sel: null,
    scroll: `.sb-heads [data-step="${v.step}"]`,
  });
  if (v.machine && v.machineId) {
    out.push({
      key: 'machine',
      text: v.machine,
      title: k.machine,
      sel: { kind: 'machine', id: v.machineId },
      scroll: `#gb-m-${v.machineId}`,
    });
    const place = v.slot ? `■${v.slot}` : v.place ? `#${v.place}` : '';
    if (place)
      out.push({
        key: 'slot',
        text: place,
        title: v.slot ? k.slot : ui.graph.facts.place,
        sel: { kind: 'job', id: v.id },
        scroll: `[data-cell="${v.id}"]`,
      });
  }
  return out;
}

export function TraceProvider({ props, children }: { props: P; children: ReactNode }) {
  const { data, ui, graph } = props;
  const { live, t } = useLive();
  const sec = Math.floor(t);
  const views = useMemo(
    () => jobViews(graph, data, ui, live, sec),
    [graph, data, ui, live, sec],
  );
  const [sel, setSelState] = useState<Sel | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const [idle, setIdle] = useState<string | null | undefined>(undefined);
  const setSel = useCallback((s: Sel | null) => setSelState(s), []);

  const litSet = useMemo(() => {
    if (!sel) return null;
    const ids = new Set<string>();
    for (const v of views) {
      const on =
        sel.kind === 'job'
          ? v.id === sel.id
          : sel.kind === 'repo'
            ? v.run.repoId === sel.id
            : sel.kind === 'run'
              ? v.run.key === sel.id
              : sel.kind === 'machine'
                ? v.machineId === sel.id
                : labelOf(props, v.id) === sel.id;
      if (on) ids.add(v.id);
    }
    return ids;
  }, [sel, views, props]);

  const litMachines = useMemo(() => {
    if (!sel || !litSet) return null;
    const ms = new Set<string>();
    if (sel.kind === 'machine') ms.add(sel.id);
    for (const v of views) if (litSet.has(v.id) && v.machineId) ms.add(v.machineId);
    return ms;
  }, [sel, litSet, views]);

  const chips = useMemo(() => {
    if (!sel) return [];
    const k = ui.graph.nodeKind;
    if (sel.kind === 'job') {
      const v = views.find((x) => x.id === sel.id);
      return v ? routeOf(props, v) : [];
    }
    const first = views.find((v) => litSet?.has(v.id));
    if (sel.kind === 'machine') {
      const m = props.graph.nodes.find((n) => n.id === sel.id);
      return [
        {
          key: 'machine',
          text: m?.name ?? sel.id,
          title: k.machine,
          sel,
          scroll: `#gb-m-${sel.id}`,
        },
      ];
    }
    if (!first) return [];
    const all = routeOf(props, first);
    const upto = { repo: 'repo', run: 'run', label: 'label' }[sel.kind];
    const idx = all.findIndex((c) => c.key === upto);
    return idx < 0 ? [] : all.slice(0, idx + 1).map((c) => ({ ...c, sel }));
  }, [sel, views, litSet, props, ui]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const el = e.target as HTMLElement | null;
      if (el && el.closest('[role="dialog"]')) return;
      setSelState(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const value = useMemo<TraceValue>(
    () => ({
      props,
      views,
      sel,
      setSel,
      lit: litSet,
      litMachines,
      hot,
      setHot,
      chips,
      idle,
      setIdle,
    }),
    [props, views, sel, setSel, litSet, litMachines, hot, chips, idle],
  );
  return <TraceContext.Provider value={value}>{children}</TraceContext.Provider>;
}

/** The frame: one clock for every part and the rack, and the selection. */
export function WithTrace({ props, children }: { props: P; children: ReactNode }) {
  return (
    <PartsLive env={envOf(props)}>
      <TraceProvider props={props}>{children}</TraceProvider>
    </PartsLive>
  );
}

/** The status line of a board, for the strip while nothing is selected. */
export function useIdleLine(scope: BoardScope, subject: string | null | undefined) {
  const { props, views, setIdle } = useTrace();
  const { graph, data, ui } = props;
  const text = useMemo(() => {
    const model = stepModel(graph, data);
    const resolved =
      scope === 'run'
        ? (subject ?? defaultRun(model, views)?.key ?? null)
        : (subject ?? null);
    const lanes = lanesFor(scope, resolved, views, graph, ui);
    return statusLine(scope, resolved, lanes, model, graph, ui);
  }, [scope, subject, views, graph, data, ui]);
  useEffect(() => {
    setIdle(text);
    return () => setIdle(undefined);
  }, [text, setIdle]);
}

/** A screen that draws no strip of its own (the Pool tree has route chips of its own). */
export function useNoStrip(off: boolean) {
  const { setIdle } = useTrace();
  useEffect(() => {
    if (!off) return;
    setIdle(null);
    return () => setIdle(undefined);
  }, [off, setIdle]);
}

export function focusSel(selector: string | null): void {
  if (!selector) return;
  window.requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>(selector);
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
}

// ---------------------------------------------------------------------------------------------- route strip

export function Strip() {
  const { props, sel, setSel, chips, idle } = useTrace();
  const { ui } = props;
  if (idle === null) return null;
  const last = chips.length - 1;
  return (
    <nav
      className="gb-strip"
      aria-label={ui.shell.youAreHere}
      data-on={sel ? 'true' : 'false'}
    >
      {sel && chips.length > 0 ? (
        <>
          <ol className="gb-strip__chips">
            {chips.map((c, i) => (
              <li key={c.key}>
                {i > 0 ? <span aria-hidden="true">›</span> : null}
                <button
                  type="button"
                  className="gb-chip"
                  title={c.title}
                  aria-current={i === last ? 'true' : undefined}
                  onClick={() => {
                    if (c.sel) setSel(c.sel);
                    focusSel(c.scroll);
                  }}
                >
                  {c.text}
                  {c.sub ? <span className="gb-chip__sub">: {c.sub}</span> : null}
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="gb-strip__clear"
            title={ui.actions.clear}
            aria-label={ui.actions.clear}
            onClick={() => setSel(null)}
          >
            <span aria-hidden="true">✕</span> {ui.actions.clear}
          </button>
        </>
      ) : (
        <p className="gb-strip__idle" role="status">
          {idle}
        </p>
      )}
    </nav>
  );
}

// ---------------------------------------------------------------------------------------------- tags

export function Tag({ v }: { v: JobView }) {
  const { setSel, hot, setHot, lit } = useTrace();
  const text = tagText(v);
  return (
    <button
      type="button"
      className="gb-tag"
      data-tag={v.id}
      data-hot={hot === v.id ? 'true' : undefined}
      data-route={lit ? (lit.has(v.id) ? 'on' : 'dim') : undefined}
      title={text}
      aria-label={text}
      onMouseEnter={() => setHot(v.id)}
      onMouseLeave={() => setHot(null)}
      onFocus={() => setHot(v.id)}
      onBlur={() => setHot(null)}
      onClick={() => setSel({ kind: 'job', id: v.id })}
    >
      {text}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- machine rack

const MACHINE_GLYPH: Record<GraphMachineState, string> = {
  online: '✓',
  busy: '▶',
  drained: '◷',
  offline: '○',
  paused: '‖',
};

/** A value that follows another after a delay, so a slot cell fills after the card has landed. */
function useDelayed<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setV(value);
      return;
    }
    const id = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return v;
}

export function Bar({ m }: { m: Meter }) {
  return (
    <span
      className="gb-bar"
      data-unknown={m.percent === null ? 'true' : undefined}
      style={{ '--pct': `${m.percent ?? 0}%` } as React.CSSProperties}
    >
      <span className="gb-bar__label">
        {m.percent === null ? <span aria-hidden="true">◷ </span> : null}
        {m.label} {m.text}
      </span>
      <span className="gb-bar__track" aria-hidden="true" />
    </span>
  );
}

export function Rack({
  scope,
  runKey,
  meters,
  title,
}: {
  scope: 'live' | 'run';
  runKey?: string | undefined;
  meters?: boolean | undefined;
  title: ReactNode;
}) {
  const { props, views, lit, litMachines, setSel } = useTrace();
  const { graph, ui, data, href } = props;
  const g = ui.graph;
  const heldNow = useMemo(() => {
    const m = new Map<string, JobView>();
    for (const v of views)
      if (v.machineId && v.slot && (v.step === 'starting' || v.step === 'running'))
        m.set(`${v.machineId}:${v.slot}`, v);
    return m;
  }, [views]);
  const held = useDelayed(heldNow, 650);

  const machines = graph.nodes
    .filter((n): n is MachineNode => n.kind === 'machine')
    .sort((a, b) => a.order - b.order);
  const touched = new Set(
    views
      .filter((v) => scope === 'run' && v.run.key === runKey && v.machineId)
      .map((v) => v.machineId as string),
  );
  const shown = scope === 'run' ? machines.filter((m) => touched.has(m.id)) : machines;
  const rest = machines.length - shown.length;
  const { live } = useLive();
  const cards = new Map(data.overview.machines.cards.map((c) => [c.machineId, c]));
  const runnerOf = (id: string) =>
    graph.nodes.find((n): n is RunnerNode => n.kind === 'runner' && n.parent === id);

  return (
    <section className="gb-rack" aria-labelledby="gb-rack-h">
      <h2 id="gb-rack-h" className="gb-panel__t">
        {title}
      </h2>
      <ul className="gb-rack__list">
        {shown.map((m) => {
          const st = live.machines[m.id]?.state ?? m.state;
          const tickets = views
            .filter(
              (v) =>
                v.machineId === m.id &&
                v.place &&
                v.step !== 'running' &&
                v.step !== 'finished' &&
                v.step !== 'starting',
            )
            .sort((a, b) => (a.place ?? 0) - (b.place ?? 0));
          const card = cards.get(m.id);
          const runner = runnerOf(m.id);
          const route = litMachines ? (litMachines.has(m.id) ? 'on' : 'dim') : undefined;
          return (
            <li
              key={m.id}
              id={`gb-m-${m.id}`}
              className="gb-m"
              data-state={st}
              data-route={route}
            >
              <h3 className="gb-m__h">
                <Link
                  to={
                    runner
                      ? `${href('runner')}?runner=${encodeURIComponent(runner.id)}`
                      : href('runner')
                  }
                >
                  {m.name}
                </Link>
                <span className="gb-m__state" data-state={st}>
                  <span aria-hidden="true">{MACHINE_GLYPH[st]}</span> {g.machineState[st]}
                </span>
              </h3>
              <ul className="gb-cells">
                {Array.from({ length: m.slots }, (_, i) => i + 1).map((n) => {
                  const v = held.get(`${m.id}:${n}`);
                  const text = v ? tagText(v) : `▣ ${m.name} □${n}`;
                  return (
                    <li key={n}>
                      {v ? (
                        <button
                          type="button"
                          className="gb-cell"
                          data-held="true"
                          data-cell={v.id}
                          data-route={lit ? (lit.has(v.id) ? 'on' : 'dim') : undefined}
                          title={text}
                          aria-label={text}
                          onClick={() => setSel({ kind: 'job', id: v.id })}
                        >
                          <span aria-hidden="true">■</span>
                        </button>
                      ) : (
                        <span
                          className="gb-cell"
                          title={text}
                          role="img"
                          aria-label={text}
                        >
                          <span aria-hidden="true">□</span>
                        </span>
                      )}
                      <span className="gb-cell__n" aria-hidden="true">
                        {n}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {tickets.length > 0 ? (
                <ul className="gb-tickets">
                  {tickets.map((v) => (
                    <li key={v.id}>
                      <Tag v={v} />
                    </li>
                  ))}
                </ul>
              ) : null}
              {meters && card ? (
                <div className="gb-m__meters">
                  <Bar m={card.cpu} />
                  <Bar m={card.memory} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {rest > 0 ? (
        <p className="gb-rack__rest">
          {rest} {ui.sections.machines}
        </p>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------- the board

/** The shared Step board, with the selection mirrored onto its cards and chips (the part has no selection hook). */
export function BoardHost({
  scope,
  subject,
  id,
  heading = 2,
  current,
}: {
  scope: BoardScope;
  subject?: string | undefined;
  id: string;
  heading?: 2 | 3;
  /** The runner whose lane is lit (the machine board of the runner screen). */
  current?: string | undefined;
}) {
  const { props, views, lit, sel, setSel } = useTrace();
  const ref = useRef<HTMLDivElement>(null);
  const guard = useRef(false);

  const sync = useCallback(() => {
    const root = ref.current;
    if (!root) return;
    const byKey = new Map<string, JobView[]>();
    for (const v of views) {
      const key = `${v.run.number}|${v.name}`;
      byKey.set(key, [...(byKey.get(key) ?? []), v]);
    }
    const byRunKey = new Map<string, JobView>();
    for (const v of views) byRunKey.set(`${v.run.key}|${v.name}`, v);
    const taken = new Set<string>();
    const mark = (el: HTMLElement, v: JobView | undefined) => {
      if (!v) return;
      if (el.getAttribute('data-gb') !== v.id) el.setAttribute('data-gb', v.id);
      const route = lit ? (lit.has(v.id) ? 'on' : 'dim') : '';
      if ((el.getAttribute('data-route') ?? '') !== route) {
        if (route) el.setAttribute('data-route', route);
        else el.removeAttribute('data-route');
      }
    };
    root.querySelectorAll<HTMLElement>('.sb-card').forEach((el) => {
      const name = el.querySelector('.sb-card__name')?.textContent ?? '';
      const tag = el.querySelector('.sb-tag')?.textContent ?? '';
      let v: JobView | undefined;
      if (tag) {
        v = (byKey.get(`${Number(tag.replace('#', ''))}|${name}`) ?? []).find(
          (x) => !taken.has(x.id),
        );
      } else {
        v = views.find(
          (x) =>
            x.name === name && !taken.has(x.id) && (!subject || x.run.key === subject),
        );
      }
      if (v) taken.add(v.id);
      mark(el, v);
    });
    root.querySelectorAll<HTMLElement>('.sb-lane').forEach((lane) => {
      const href = lane.querySelector('a[href*="runner="]')?.getAttribute('href') ?? '';
      const id = decodeURIComponent(/runner=([^&]+)/.exec(href)?.[1] ?? '');
      const on = current !== undefined && id === current;
      if (on) lane.setAttribute('aria-current', 'true');
      else lane.removeAttribute('aria-current');
    });
    root.querySelectorAll<HTMLElement>('.sb-chip:not(.sb-chip--more)').forEach((el) => {
      const title = el.getAttribute('title') ?? '';
      const name = title.split(': ')[0] ?? '';
      const run = /run=([^&]+)/.exec(el.getAttribute('href') ?? '')?.[1];
      mark(el, run ? byRunKey.get(`${decodeURIComponent(run)}|${name}`) : undefined);
    });
  }, [views, lit, subject, current]);

  useEffect(() => {
    sync();
    const root = ref.current;
    if (!root) return;
    let raf = 0;
    const obs = new MutationObserver(() => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(sync);
    });
    obs.observe(root, { childList: true, subtree: true });
    return () => {
      obs.disconnect();
      window.cancelAnimationFrame(raf);
    };
  }, [sync]);

  // A card pressed in the board selects its job; a selection made elsewhere presses the card too.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const press = (el: HTMLElement | null) => {
      if (!el) return;
      guard.current = true;
      el.click();
      guard.current = false;
    };
    const pressed = root.querySelector<HTMLElement>('.sb-card[aria-pressed="true"]');
    if (!sel || sel.kind !== 'job') {
      if (pressed && !sel) press(pressed);
      return;
    }
    const card = root.querySelector<HTMLElement>(`.sb-card[data-gb="${sel.id}"]`);
    if (card && card.getAttribute('aria-pressed') !== 'true') press(card);
  }, [sel]);

  const onClick = (e: React.MouseEvent) => {
    if (guard.current) return;
    const card = (e.target as HTMLElement).closest<HTMLElement>('.sb-card');
    if (!card) return;
    window.setTimeout(() => {
      const id = card.getAttribute('data-gb');
      if (!id) return;
      setSel(card.getAttribute('aria-pressed') === 'true' ? { kind: 'job', id } : null);
    }, 0);
  };

  return (
    // The wrapper only listens for presses that bubble up from the part's own buttons.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
    <div
      className="gb-board"
      ref={ref}
      onClick={onClick}
      data-lit={lit ? 'true' : undefined}
    >
      <StepBoard
        env={envOf(props)}
        scope={scope}
        subject={subject}
        id={id}
        headingLevel={heading}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- the one elbow

/** One line for the selected job: out of its card, along the gutter, into its machine block. Wide windows only. */
export function Elbow({ wrap }: { wrap: RefObject<HTMLElement | null> }) {
  const { sel, views } = useTrace();
  const [shape, setShape] = useState<{ d: string; w: number; h: number } | null>(null);
  useEffect(() => {
    const host = wrap.current;
    if (!host) return;
    let raf = 0;
    const calc = () => {
      const none = () => setShape((s) => (s ? null : s));
      if (!sel || sel.kind !== 'job' || window.innerWidth < 1300) return none();
      const v = views.find((x) => x.id === sel.id);
      if (!v?.machineId) return none();
      const card = host.querySelector<HTMLElement>(`.gb-board [data-gb="${sel.id}"]`);
      const block = host.querySelector<HTMLElement>(`#gb-m-${v.machineId}`);
      const panel = host.querySelector<HTMLElement>('.sb-main');
      if (!card || !block || !panel) return none();
      const box = host.getBoundingClientRect();
      const c = card.getBoundingClientRect();
      const pr = panel.getBoundingClientRect();
      const b = block.getBoundingClientRect();
      if (c.top < pr.top || c.bottom > pr.bottom) return none();
      const others = Array.from(
        host.querySelectorAll<HTMLElement>('.gb-board .sb-card, .gb-board .sb-chip'),
      )
        .filter((el) => el !== card)
        .map((el) => el.getBoundingClientRect());
      const hits = (y: number, x0: number, x1: number) =>
        others.some((r) => y > r.top && y < r.bottom && x0 < r.right && x1 > r.left);
      const gx = (pr.right + b.left) / 2;
      const y0 = c.top + c.height / 2;
      const tries = [y0, c.bottom + 4, c.top - 4];
      const y = tries.find((t) => t > pr.top && t < pr.bottom && !hits(t, c.right, gx));
      if (y === undefined) return none();
      const by = Math.min(Math.max(b.top + 14, box.top + 4), box.bottom - 4);
      const X = (n: number) => Math.round(n - box.left);
      const Y = (n: number) => Math.round(n - box.top);
      // From the card's edge, a short step down or up into a free gap if needed, along the row, then the gutter.
      const start = y === y0 ? '' : `V${Y(y)}`;
      const d = `M${X(c.right)},${Y(y0)}${start}H${X(gx)}V${Y(by)}H${X(b.left)}`;
      setShape({ d, w: Math.round(box.width), h: Math.round(box.height) });
    };
    const run = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(calc);
    };
    run();
    window.addEventListener('resize', run);
    host.addEventListener('scroll', run, true);
    const obs = new MutationObserver(run);
    obs.observe(host, { childList: true, subtree: true });
    return () => {
      window.removeEventListener('resize', run);
      host.removeEventListener('scroll', run, true);
      obs.disconnect();
      window.cancelAnimationFrame(raf);
    };
  }, [sel, views, wrap]);
  if (!shape) return null;
  return (
    <svg
      className="gb-elbow"
      aria-hidden="true"
      width={shape.w}
      height={shape.h}
      viewBox={`0 0 ${shape.w} ${shape.h}`}
    >
      <path d={shape.d} />
    </svg>
  );
}
