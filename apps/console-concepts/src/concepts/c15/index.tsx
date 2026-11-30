// Concept 15: Rack (LOOK77). The pool is a data-centre floor: machines are racks side by side, each a grid of slot
// cells, the runners on the rack door, the load on its edge. Above the racks the queue stands in lanes per label
// set, under a strip of the seven gates. The map is the frame: choosing any node opens it in a pane beside the map.
// Map, tree and table are three views of the same data; the choice is remembered.
import { Link } from 'react-router-dom';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import './style.css';
import '../../baseline/baseline.css';
import { SCREEN_BODIES } from '../../baseline/Screens.tsx';
import type {
  ConceptProps,
  GateId,
  GraphBody,
  NavAreaItem,
  NavSubItem,
  ScreenId,
} from '../../screens.ts';
import { jobGlyph, shortId } from './glyphs.ts';
import { buildSnap } from './model.ts';
import type { Snap } from './model.ts';
import { FoldFloor, GateStrip, LaneView, Pane, Rack, RackFloor } from './parts.tsx';
import type { Ctx } from './parts.tsx';
import { TableView, TreeView, Wires } from './views.tsx';
import type { Wire } from './views.tsx';

type View = 'map' | 'tree' | 'table';
const VIEW_STORE = 'crsp.console-concepts.c15.view';

function readView(): View {
  try {
    const v = window.localStorage.getItem(VIEW_STORE);
    if (v === 'map' || v === 'tree' || v === 'table') return v;
  } catch {
    // Storage may be blocked: the default applies.
  }
  return window.innerWidth < 700 ? 'tree' : 'map';
}

const Rest = memo(function Rest(props: {
  screen: ScreenId;
  data: ConceptProps['data'];
  ui: ConceptProps['ui'];
  href: ConceptProps['href'];
  wizardHref: ConceptProps['wizardHref'];
  wizardState: ConceptProps['wizardState'];
}) {
  const Body = SCREEN_BODIES[props.screen];
  return (
    <div className="cn-bl c15-rest">
      <Body
        data={props.data}
        ui={props.ui}
        href={props.href}
        wizardHref={props.wizardHref}
        wizardState={props.wizardState}
      />
    </div>
  );
});

function NavEntry({ item }: { item: NavAreaItem | NavSubItem }) {
  if (item.href === null)
    return (
      <span className="c15-nav__item" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      className="c15-nav__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {item.label}
    </Link>
  );
}

/** The set of node ids that sit on the path of the chosen node. */
function litOf(snap: Snap, sel: string | null): Set<string> {
  const out = new Set<string>();
  if (!sel) return out;
  out.add(sel);
  const job = snap.jobs.get(sel);
  if (job) {
    if (job.machine) out.add(job.machine);
    if (job.slot) out.add(job.slot);
    out.add(`lane:${job.lane}`);
  }
  const m = snap.machines.get(sel);
  if (m) {
    m.tickets.forEach((t) => out.add(t));
    m.slots.forEach((s) => s.job && out.add(s.id));
    out.add(m.system);
  }
  for (const mm of snap.machines.values())
    if (mm.slots.some((s) => s.id === sel) || mm.runners.some((r) => r.id === sel))
      out.add(mm.id);
  return out;
}

interface DeckProps {
  p: ConceptProps;
  scope: 'full' | 'racks' | 'one' | 'lanes';
  /** Rack to show alone (scope `one`). */
  only?: string;
  /** Extra things drawn on the floor of a system. */
  extra?: Record<string, ReactNode>;
  /** Marks drawn on a repository or a rack, by node id. */
  marks?: Record<string, string>;
}

function Deck({ p, scope, only, extra }: DeckProps) {
  const { ui, graph, useGraphClock } = p;
  const g = ui.graph;
  const clock = useGraphClock(graph);
  const [big, setBig] = useState(false);
  const [view, setViewState] = useState<View>(readView);
  const [sel, setSel] = useState<string | null>(null);
  const [gate, setGate] = useState<GateId | null>(null);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [found, setFound] = useState<string | null>(null);
  const [, setSize] = useState(0);
  const bigBody = useMemo(() => graph.big, [graph]);
  const body: GraphBody = big ? bigBody : graph;
  const live = big ? null : clock.live;
  const snap = useMemo(() => buildSnap(body, live), [body, live]);
  const box = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const setView = (v: View) => {
    setViewState(v);
    try {
      window.localStorage.setItem(VIEW_STORE, v);
    } catch {
      // The choice still applies for this visit.
    }
  };

  // What just changed in a slot: a job came in or went out. Only while time runs.
  const prev = useRef<Record<string, string | null>>({});
  const changes = useMemo(() => {
    const out = new Map<string, 'in' | 'out'>();
    if (big || clock.fresh.length === 0) return out;
    for (const [id, job] of Object.entries(live?.slots ?? {}))
      if (id in prev.current && prev.current[id] !== job) out.set(id, job ? 'in' : 'out');
    return out;
  }, [live, clock.fresh, big]);
  useEffect(() => {
    if (live) prev.current = live.slots;
  }, [live]);
  const tick = clock.live.applied;

  useEffect(() => {
    const f = () => setSize((n) => n + 1);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')
      )
        return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape') setSel(null);
      else if ((e.key === 'j' || e.key === 'k') && !t?.closest('[role="tree"]')) {
        const order = [...[...snap.machines.keys()], ...snap.queue.map((q) => q.id)];
        const i = sel ? order.indexOf(sel) : -1;
        const n = e.key === 'j' ? Math.min(order.length - 1, i + 1) : Math.max(0, i - 1);
        setSel(order[n] ?? null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap, sel]);

  const lit = useMemo(() => litOf(snap, sel), [snap, sel]);
  const merged = useMemo(
    () => ({ ...graph, nodes: body.nodes, edges: body.edges, stops: body.stops }),
    [graph, body],
  );
  const c: Ctx = {
    ui,
    graph: merged,
    snap,
    sel,
    select: setSel,
    fresh: changes,
    tick,
    gate,
    setGate,
    lit,
    focus: sel !== null,
    href: p.href,
  };

  const wires: Wire[] = [];
  if (sel) {
    const j = snap.jobs.get(sel);
    if (j && j.state === 'queued' && j.machine)
      wires.push({ from: j.id, to: j.machine, tag: `${g.gateWord} ${j.gate}` });
    const m = snap.machines.get(sel);
    if (m)
      for (const t of m.tickets) {
        const tj = snap.jobs.get(t);
        wires.push({ from: t, to: m.id, tag: `${g.gateWord} ${tj?.gate}` });
      }
  }

  const find = (e: FormEvent) => {
    e.preventDefault();
    const q = String(new FormData(e.currentTarget as HTMLFormElement).get('q') ?? '')
      .trim()
      .toLowerCase();
    const kinds = g.nodeKind;
    const hit = body.nodes.find((n) => {
      const kind = kinds[n.kind].toLowerCase();
      const name = n.name.toLowerCase();
      return q === `${kind} ${name}` || q === name || q === `${kind} ${shortId(n.id)}`;
    });
    if (hit) {
      setFound(null);
      setSel(hit.id);
      setView(view === 'table' ? 'map' : view);
    } else setFound(g.search.none);
  };

  const names = useMemo(
    () =>
      body.nodes
        .filter((n) =>
          ['machine', 'repository', 'label', 'job', 'runner'].includes(n.kind),
        )
        .slice(0, 80)
        .map((n) => `${g.nodeKind[n.kind].toLowerCase()} ${n.name}`),
    [body, g],
  );

  const tickets = snap.queue.length;
  const showViews = scope === 'full';
  const mapView = !showViews || view === 'map';
  const bigCount = bigBody.nodes.filter((n) => n.kind === 'machine').length;
  const smallCount = graph.nodes.filter((n) => n.kind === 'machine').length;

  const toolbar = (
    <div className="c15-bar" role="group" aria-label={g.title}>
      {showViews ? (
        <div className="c15-seg" role="group" aria-label={g.view.label}>
          <span className="c15-bar__k">{g.view.label}</span>
          {(['map', 'tree', 'table'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {g.view[v]}
            </button>
          ))}
        </div>
      ) : null}
      {showViews ? (
        <div className="c15-seg" role="group" aria-label={g.nodeKind.pool}>
          <span className="c15-bar__k">{g.nodeKind.pool}</span>
          <button type="button" aria-pressed={!big} onClick={() => setBig(false)}>
            {smallCount} {g.fold.machines}
          </button>
          <button type="button" aria-pressed={big} onClick={() => setBig(true)}>
            {bigCount} {g.fold.machines}
          </button>
        </div>
      ) : null}
      <div className="c15-seg">
        <button
          type="button"
          className="c15-pause"
          aria-pressed={clock.paused}
          disabled={big}
          onClick={clock.toggle}
        >
          <span aria-hidden="true">{clock.paused ? '▶' : '‖'}</span>{' '}
          {clock.paused ? g.live.resume : g.live.pause}
        </button>
        {clock.paused ? (
          <span className="c15-paused" role="status">
            {g.live.paused}
            {clock.held > 0 ? ` · ${clock.held} ${g.live.held}` : ''}
          </span>
        ) : (
          <span className="c15-live" aria-hidden="true">
            ● {g.live.saved} {clock.live.savedMinutes}
          </span>
        )}
      </div>
      <form className="c15-find" role="search" onSubmit={find}>
        <label htmlFor="c15-q">
          <span className="c15-prompt" aria-hidden="true">
            ❯
          </span>
          <span className="kit-sr">{g.search.label}</span>
        </label>
        <input
          id="c15-q"
          name="q"
          ref={searchRef}
          list="c15-names"
          autoComplete="off"
          spellCheck={false}
          placeholder={g.search.placeholder}
          onChange={() => setFound(null)}
        />
        <datalist id="c15-names">
          {names.map((n, i) => (
            <option key={`${i}:${n}`} value={n} />
          ))}
        </datalist>
        {found ? (
          <span className="c15-find__none" role="status">
            ✕ {found}
          </span>
        ) : null}
      </form>
    </div>
  );

  const racksOnly = (
    <div className="c15-floor">
      {snap.systems.map((sys) =>
        only && !sys.machines.some((m) => m.id === only) ? null : (
          <section key={sys.id} className="c15-sys" aria-label={sys.name}>
            <div className="c15-racks" data-one={only ? 'true' : undefined}>
              {sys.machines
                .filter((m) => !only || m.id === only)
                .map((m) => (
                  <Rack key={m.id} c={c} m={m} detail={Boolean(only)} />
                ))}
              {extra?.[sys.id]}
            </div>
          </section>
        ),
      )}
    </div>
  );

  const lanes = (
    <div className="c15-lanes">
      {snap.lanes.map((lane) => (
        <LaneView key={lane.key} c={c} lane={lane} cap={big ? 4 : undefined} />
      ))}
    </div>
  );

  let main: ReactNode;
  if (scope === 'one') main = racksOnly;
  else if (scope === 'lanes')
    main = (
      <>
        <GateStrip c={c} />
        {lanes}
      </>
    );
  else if (scope === 'racks')
    main = (
      <>
        <RackFloor c={c} />
        {extra ? <div className="c15-extra">{Object.values(extra)}</div> : null}
      </>
    );
  else if (view === 'tree') main = <TreeView c={c} label={g.view.tree} big={big} />;
  else if (view === 'table') main = <TableView c={c} />;
  else
    main = (
      <>
        <GateStrip c={c} />
        {lanes}
        {big ? (
          <FoldFloor
            c={c}
            open={open}
            toggle={(id) =>
              setOpen((o) => {
                const n = new Set(o);
                if (n.has(id)) n.delete(id);
                else n.add(id);
                return n;
              })
            }
          />
        ) : (
          <RackFloor c={c} />
        )}
      </>
    );

  return (
    <section className="c15-deck" aria-label={g.title} data-scope={scope}>
      {toolbar}
      <p className="c15-count" aria-live="off">
        <span data-tone={tickets > 0 ? 'warn' : 'off'}>
          ◷ {g.jobState.queued} {tickets}
        </span>
        <span>
          ▶ {g.jobState.running}{' '}
          {[...snap.jobs.values()].filter((j) => j.state === 'running').length}
        </span>
        <span>
          {jobGlyph('done', 'success')} {g.nodeKind.machine} {snap.machines.size}
        </span>
      </p>
      <div className="c15-stage" data-sel={sel ? 'true' : 'false'}>
        <div className="c15-main" ref={box} data-focus={sel ? 'true' : undefined}>
          {main}
          {mapView ? (
            <Wires box={box} wires={wires} w={0} h={0} on={`${sel}${lit.size}`} />
          ) : null}
        </div>
        <Pane c={c} idLabel="c15-pane-h" onClose={() => setSel(null)} />
      </div>
    </section>
  );
}

/** Repositories to labels to runners: the local piece of the repository page. */
function RepoPiece({ p }: { p: ConceptProps }) {
  const g = p.ui.graph;
  const snap = useMemo(() => buildSnap(p.graph, null), [p.graph]);
  const [sel, setSel] = useState<string | null>(null);
  const repos = p.graph.nodes.filter((n) => n.kind === 'repository');
  const runnersFor = (labels: readonly string[]) =>
    [...snap.machines.values()]
      .flatMap((m) => m.runners)
      .filter((r) => labels.every((l) => r.labels.includes(l))).length;
  return (
    <section className="c15-deck" aria-label={g.title} data-scope="repos">
      <ul className="c15-repos">
        {repos.map((r) => {
          if (r.kind !== 'repository') return null;
          const sets = [
            ...new Set(
              [...snap.jobs.values()].filter((j) => j.repoId === r.id).map((j) => j.lane),
            ),
          ].sort();
          return (
            <li key={r.id} data-off={r.poolOn ? undefined : 'true'}>
              <button
                type="button"
                className="c15-repo"
                aria-pressed={sel === r.id}
                onClick={() => setSel(sel === r.id ? null : r.id)}
              >
                <span aria-hidden="true">{r.poolOn ? '●' : '○'}</span> {r.name}{' '}
                <small>{r.poolOn ? p.ui.poolOn : p.ui.poolOff}</small>
              </button>
              <ul className="c15-repo__wires">
                {sets.length === 0 ? (
                  <li className="c15-lane__none">· {g.noJobs}</li>
                ) : null}
                {sets.map((s) => {
                  const labels = s.split(' ');
                  const n = runnersFor(labels);
                  return (
                    <li key={s} data-tone={n === 0 ? 'problem' : 'off'}>
                      <span aria-hidden="true">──</span>
                      <code>{s}</code>
                      <span aria-hidden="true">──▸</span>{' '}
                      {n === 0 ? (
                        <b>✕ {g.looseLabel}</b>
                      ) : (
                        <span>
                          {n} {g.facts.runners}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Suggestions: where each change would act, marked on the repositories and the racks. */
function SuggestPiece({ p }: { p: ConceptProps }) {
  const g = p.ui.graph;
  const rows = p.data.suggestions.rows;
  const byRepo = new Map<string, typeof rows>();
  for (const r of rows)
    byRepo.set(r.repository, [...(byRepo.get(r.repository) ?? []), r]);
  return (
    <div className="c15-suggest">
      <ul className="c15-marks" aria-label={g.nodeKind.repository}>
        {[...byRepo.entries()].map(([repo, list]) => (
          <li key={repo}>
            <b>{repo}</b>
            {list.map((r) => (
              <span key={r.id} className="c15-mark" title={r.title}>
                ◆ {r.rank} {r.title}
              </span>
            ))}
          </li>
        ))}
      </ul>
      <Deck p={p} scope="racks" />
    </div>
  );
}

/** Add a machine: the new machine joins the tree, as an empty rack at the end of its system. */
function JoinPiece({ p }: { p: ConceptProps }) {
  const g = p.ui.graph;
  const st = p.data.wizard.states[p.wizardState];
  const tone =
    p.wizardState === 'failed'
      ? 'problem'
      : p.wizardState === 'done'
        ? 'ok'
        : p.wizardState === 'running'
          ? 'note'
          : 'off';
  const ghost = (
    <article key="ghost" className="c15-rack c15-ghost" data-tone={tone}>
      <header className="c15-rack__head">
        <h3 className="c15-rack__name">
          <span aria-hidden="true">+</span> {g.nodeKind.machine}
        </h3>
        <span className="c15-state" data-tone={tone}>
          <span aria-hidden="true">
            {p.wizardState === 'done' ? '✓' : p.wizardState === 'failed' ? '✕' : '◔'}
          </span>{' '}
          {st.label}
        </span>
      </header>
      <ul className="c15-cells" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <li key={n}>
            <span className="c15-cell" data-held="false" data-ghost="true">
              <span className="c15-cell__top">□ {n}</span>
              <span className="c15-cell__job">{g.slot.free}</span>
            </span>
          </li>
        ))}
      </ul>
      <ol className="c15-join">
        {st.progress.map((q) => (
          <li key={q.name}>
            <span>{q.name}</span> <span>{q.status}</span>
          </li>
        ))}
      </ol>
    </article>
  );
  return <Deck p={p} scope="racks" extra={{ 'sys-linux-amd64': ghost }} />;
}

export default function Concept(p: ConceptProps) {
  const { data, ui, nav, screen, href, wizardHref, wizardState } = p;
  const sh = ui.shell;
  const head = data.pages[screen];
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
      } else if (e.key === 'Escape') setPalette(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const lead: ReactNode =
    screen === 'overview' || screen === 'pool' ? (
      <Deck p={p} scope="full" />
    ) : screen === 'machines' ? (
      <Deck p={p} scope="racks" />
    ) : screen === 'machine' ? (
      <Deck p={p} scope="one" only={data.machinePage.machineId} />
    ) : screen === 'jobs' ? (
      <Deck p={p} scope="lanes" />
    ) : screen === 'repositories' ? (
      <RepoPiece p={p} />
    ) : screen === 'suggestions' ? (
      <SuggestPiece p={p} />
    ) : (
      <JoinPiece p={p} />
    );

  return (
    <div className="c15-frame">
      <header className="c15-top">
        <span className="c15-top__product">
          <span aria-hidden="true">▚</span> {nav.header.product}
        </span>
        <span className="c15-top__state">
          <span>{nav.header.status}</span>
          <span>{nav.header.live}</span>
        </span>
        <span className="c15-top__user">
          <button
            type="button"
            aria-expanded={palette}
            aria-controls="c15-palette"
            onClick={() => setPalette((o) => !o)}
          >
            {sh.commands} <kbd>{sh.paletteHint}</kbd>
          </button>
          <button type="button">{nav.header.login}</button>
        </span>
      </header>
      {palette ? (
        <nav id="c15-palette" className="c15-palette" aria-label={sh.commandsTitle}>
          <p>
            <span aria-hidden="true">❯</span> {sh.commandsSearch}
          </p>
          <ul>
            {nav.commands.map((cm) => (
              <li key={cm.id}>
                {cm.href ? (
                  <Link to={cm.href} onClick={() => setPalette(false)}>
                    {cm.label}
                  </Link>
                ) : (
                  <span aria-disabled="true">{cm.label}</span>
                )}{' '}
                <small>{cm.hint}</small> <code>{cm.realPath}</code>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      <div className="c15-menu">
        <button
          type="button"
          className="c15-menu__toggle"
          aria-expanded={menu}
          aria-controls="c15-areas"
          onClick={() => setMenu((o) => !o)}
        >
          {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <nav id="c15-areas" className="c15-nav" aria-label={sh.areas} data-open={menu}>
          <ul>
            {nav.areas.map((a) => (
              <li key={a.id}>
                <NavEntry item={a} />
              </li>
            ))}
          </ul>
        </nav>
        {nav.sub.length > 0 ? (
          <nav
            className="c15-nav c15-nav--sub"
            aria-label={nav.subLabel}
            data-open={menu}
          >
            <ul>
              {nav.sub.map((x) => (
                <li key={x.id}>
                  <NavEntry item={x} />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
      <main id="screen" tabIndex={-1} className="c15-page">
        <div className="c15-title">
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere}>
              <ol className="c15-trail">
                {nav.trail.map((t, i) => (
                  <li key={`${t.label}-${i}`}>
                    {t.href ? (
                      <Link to={t.href}>{t.label}</Link>
                    ) : (
                      <span
                        aria-current={i === nav.trail.length - 1 ? 'page' : undefined}
                      >
                        {t.label}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}
          <h1>
            <span aria-hidden="true">❯</span> {head.title}
          </h1>
          {head.lead ? <p className="c15-lead">{head.lead}</p> : null}
          {head.cli ? (
            <p className="c15-cli">
              <span>{sh.cli}</span> <code>{head.cli}</code>
            </p>
          ) : null}
        </div>
        {lead}
        <Rest
          screen={screen}
          data={data}
          ui={ui}
          href={href}
          wizardHref={wizardHref}
          wizardState={wizardState}
        />
      </main>
      <footer className="c15-keys">
        <ul aria-label={sh.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
        </ul>
        <p>
          {ui.asOfLabel} {data.asOf}
        </p>
      </footer>
    </div>
  );
}
