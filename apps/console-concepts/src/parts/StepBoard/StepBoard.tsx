// StepBoard: what is in each step. Six steps in plain words as fixed columns; one card per job, two lines (the state
// glyph and the job name, then the single latest update); a status line for the subject; four scopes (run, machine,
// runner, overview); board, tree and table views of the same data; a side pane for the chosen job; a pause with a
// lasting mark. Coloured only by the --t-* theme variables. Words come from `ui.steps` and `ui.graph` (data.ts).
import './StepBoard.css';
import { useEffect, useMemo, useRef, useState, type ElementType } from 'react';
import { Link } from 'react-router-dom';
import {
  STEP_IDS,
  TONE_GLYPH,
  defaultRun,
  defaultRunner,
  jobViews,
  lanesFor,
  statusLine,
  stepModel,
  type BoardScope,
  type JobView,
  type Lane,
  type StepId,
} from '../../steps.ts';
import { keep, remember, useLive, withLive, type PartEnv } from '../live.tsx';

type View = 'board' | 'tree' | 'table';
const VIEWS: readonly View[] = ['board', 'tree', 'table'];
const STORE = 'parts.stepboard.view';

/** Column widths: a step with nothing in it narrows, so the cards of the others keep their words. */
const WEIGHT = [0.9, 1.1, 1.6, 1.2, 1.6, 1.3];
const colsOf = (totals: readonly number[]): string =>
  totals.map((n, i) => `minmax(0, ${n > 0 ? WEIGHT[i]! : 0.55}fr)`).join(' ');

/** Chips drawn in one overview cell before the rest becomes a count. */
const CHIPS = 4;

export interface StepBoardProps {
  /** The layout's own props. */
  env: PartEnv;
  scope: BoardScope;
  /** A run key (`r-4118`), a machine id or a runner id; absent for the overview, and for a run or runner board it
   *  picks the busiest one. */
  subject?: string | undefined;
  /** Prefix of the element ids; give each board on a page its own. */
  id?: string;
  /** The heading level of the board title; the layout's page has an h1, so the default is 2. */
  headingLevel?: 2 | 3;
  /** Hide the heading and the view switch (a layout that draws its own frame). */
  bare?: boolean;
}

/** The address of a board: a run or a runner, opened from a chip, a lane heading or a pane. */
function openHref(env: PartEnv, open: { screen: 'run' | 'runner'; id: string }): string {
  return `${env.href(open.screen)}?${open.screen}=${encodeURIComponent(open.id)}`;
}

function Card({
  v,
  scope,
  selected,
  moved,
  onPick,
  runTag,
}: {
  v: JobView;
  scope: BoardScope;
  selected: boolean;
  moved: boolean;
  onPick: (id: string) => void;
  runTag: string;
}) {
  return (
    <button
      type="button"
      className="sb-card"
      data-tone={v.tone}
      data-moved={moved ? 'true' : undefined}
      aria-pressed={selected}
      title={v.update}
      onClick={() => onPick(v.id)}
    >
      <span className="sb-card__l1">
        <span className="sb-glyph" aria-hidden="true">
          {v.glyph}
        </span>
        <span className="sb-card__name">{v.name}</span>
        {scope !== 'run' ? <span className="sb-tag">{runTag}</span> : null}
      </span>
      <span className="sb-card__l2">{v.update}</span>
    </button>
  );
}

function Pane({ env, v, onClose }: { env: PartEnv; v: JobView; onClose: () => void }) {
  const { ui } = env;
  const s = ui.steps;
  const g = ui.graph;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, [v.id]);
  const facts: [string, string][] = [
    [ui.columns.repository, v.repo],
    [s.pane.run, `${s.runTag(v.run.number)} ${v.run.workflow} ${v.run.branch}`],
    [s.pane.step, ui.steps.names[v.step]],
  ];
  if (v.gate) facts.push([g.gateWord, `${v.gate} ${v.gateName ?? ''}`.trim()]);
  if (v.reasonLong) facts.push([s.pane.reason, v.reasonLong]);
  if (v.machine)
    facts.push([
      ui.columns.machine,
      `${v.machine}${v.slot ? ` ${g.nodeKind.slot} ${v.slot}` : ''}${v.place ? ` #${v.place}` : ''}`,
    ]);
  if (v.runner) facts.push([g.nodeKind.runner, v.runner]);
  return (
    <aside className="sb-pane" aria-label={g.pane.title} ref={ref}>
      <div className="sb-pane__head">
        <h3 className="sb-pane__title" data-tone={v.tone}>
          <span aria-hidden="true">{v.glyph}</span> {v.name}
        </h3>
        <button type="button" className="sb-btn" onClick={onClose}>
          {g.pane.close}
        </button>
      </div>
      <p className="sb-pane__line">{v.update}</p>
      <dl className="sb-facts">
        {facts.map(([k, val]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{val}</dd>
          </div>
        ))}
      </dl>
      <p>
        <Link
          className="sb-btn sb-btn--primary"
          to={openHref(env, { screen: 'run', id: v.run.key })}
        >
          {s.openRun} <span aria-hidden="true">→</span>
        </Link>
      </p>
    </aside>
  );
}

export const StepBoard = withLive(function StepBoard({
  env,
  scope,
  subject,
  id = 'step-board',
  headingLevel = 2,
  bare,
}: StepBoardProps) {
  const { data, ui, graph } = env;
  const s = ui.steps;
  const g = ui.graph;
  const { live, t, paused, held, toggle } = useLive();
  const sec = Math.floor(t);
  const model = useMemo(() => stepModel(graph, data), [graph, data]);
  const views = useMemo(
    () => jobViews(graph, data, ui, live, sec),
    // `sec`: the update lines count seconds, so the board re-reads once a second and on every event.
    [graph, data, ui, live, sec],
  );

  const resolved = useMemo(() => {
    if (scope === 'overview') return null;
    if (subject) return subject;
    if (scope === 'run') return defaultRun(model, views)?.key ?? null;
    if (scope === 'runner') return defaultRunner(model, graph)?.id ?? null;
    return graph.nodes.find((n) => n.kind === 'machine')?.id ?? null;
  }, [scope, subject, model, views, graph]);

  const lanes = useMemo(
    () => lanesFor(scope, resolved, views, graph, ui),
    [scope, resolved, views, graph, ui],
  );
  const status = statusLine(scope, resolved, lanes, model, graph, ui);

  const [view, setView] = useState<View>(
    () => VIEWS.find((x) => x === remember(STORE)) ?? 'board',
  );
  const changeView = (v: View) => {
    setView(v);
    keep(STORE, v);
  };
  const [sel, setSel] = useState<string | null>(null);
  const chosen = sel ? views.find((v) => v.id === sel) : undefined;

  // A card that changed step plays one short move into its new column.
  const seen = useRef(new Map<string, StepId>());
  const movedTo = useRef(new Map<string, StepId>());
  for (const v of views) {
    const before = seen.current.get(v.id);
    if (before !== undefined && before !== v.step) movedTo.current.set(v.id, v.step);
  }
  useEffect(() => {
    for (const v of views) seen.current.set(v.id, v.step);
  });
  const isMoved = (v: JobView) => movedTo.current.get(v.id) === v.step;

  const total = (step: StepId) =>
    lanes.reduce(
      (n, l) =>
        n +
        l.jobs.filter((j) => j.step === step).length +
        (step === 'finished' ? l.finished : 0),
      0,
    );

  const Heading = `h${headingLevel}` as ElementType;
  const Lh = `h${Math.min(6, headingLevel + 1)}` as ElementType;

  const laneJobs = (lane: Lane, step: StepId) => lane.jobs.filter((j) => j.step === step);

  const cell = (lane: Lane, step: StepId) => {
    const jobs = laneJobs(lane, step);
    if (scope === 'overview') {
      if (step === 'finished')
        return lane.finished > 0 ? (
          <span className="sb-count">
            <span aria-hidden="true">{TONE_GLYPH.ok}</span> {lane.finished}
          </span>
        ) : null;
      const shown = jobs.length > CHIPS + 1 ? jobs.slice(0, CHIPS) : jobs;
      const rest = jobs.length - shown.length;
      return (
        <>
          {shown.map((v) => (
            <Link
              key={v.id}
              className="sb-chip"
              data-tone={v.tone}
              data-moved={isMoved(v) ? 'true' : undefined}
              to={openHref(env, { screen: 'run', id: v.run.key })}
              title={`${v.name}: ${v.update}`}
            >
              <span aria-hidden="true">{v.glyph}</span> {v.name}
            </Link>
          ))}
          {rest > 0 ? (
            <span className="sb-chip sb-chip--more" title={s.jobs(jobs.length)}>
              {s.more(rest)}
            </span>
          ) : null}
        </>
      );
    }
    return jobs.map((v) => (
      <Card
        key={v.id}
        v={v}
        scope={scope}
        selected={sel === v.id}
        moved={isMoved(v)}
        runTag={s.runTag(v.run.number)}
        onPick={(x) => setSel((c) => (c === x ? null : x))}
      />
    ));
  };

  const board = (
    <div
      className="sb-board"
      data-scope={scope}
      style={{ '--sb-cols': colsOf(STEP_IDS.map(total)) } as React.CSSProperties}
    >
      <ol className="sb-heads">
        {STEP_IDS.map((step) => (
          <li key={step} data-step={step} title={s.hints[step]}>
            <span>{s.names[step]}</span> <strong>{total(step)}</strong>
          </li>
        ))}
      </ol>
      {lanes.map((lane) => {
        const empty = lane.jobs.length === 0 && lane.finished === 0;
        const head =
          lane.title !== null ? (
            <Lh className="sb-lane__t">
              {lane.open ? (
                <Link to={openHref(env, lane.open)}>{lane.title}</Link>
              ) : (
                lane.title
              )}{' '}
              {empty ? null : (
                <span className="sb-dim">{s.jobs(lane.jobs.length + lane.finished)}</span>
              )}
            </Lh>
          ) : null;
        return (
          <div key={lane.id} className="sb-lane" data-empty={empty ? 'true' : undefined}>
            {head}
            {empty ? null : (
              <ul className="sb-cells">
                {STEP_IDS.map((step) => {
                  const body = cell(lane, step);
                  const n =
                    laneJobs(lane, step).length +
                    (step === 'finished' ? lane.finished : 0);
                  return (
                    <li
                      key={step}
                      className="sb-cell"
                      data-step={step}
                      data-n={n > 0 ? 'some' : 'none'}
                    >
                      <p className="sb-cell__h">
                        {s.names[step]} <strong>{n}</strong>
                      </p>
                      {n > 0 ? <div className="sb-cell__body">{body}</div> : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );

  const allRows = lanes.flatMap((l) => l.jobs.map((j) => ({ lane: l, v: j })));

  const tree = (
    <ul className="sb-tree">
      {STEP_IDS.map((step) => {
        const rows = allRows.filter((r) => r.v.step === step);
        const fin = step === 'finished' ? lanes.reduce((n, l) => n + l.finished, 0) : 0;
        return (
          <li key={step} data-step={step}>
            <p className="sb-tree__h">
              <span aria-hidden="true">▾</span> {s.names[step]}{' '}
              <strong>{rows.length + fin}</strong>
            </p>
            {rows.length > 0 ? (
              <ul>
                {rows.map(({ lane, v }) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      className="sb-row"
                      data-tone={v.tone}
                      aria-pressed={sel === v.id}
                      onClick={() => setSel((c) => (c === v.id ? null : v.id))}
                    >
                      <span aria-hidden="true">{v.glyph}</span> {v.name}{' '}
                      <span className="sb-dim">
                        {lane.title ? `${lane.title} · ` : ''}
                        {v.update}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );

  const table = (
    <table className="sb-table">
      <thead>
        <tr>
          <th scope="col">{s.columns.job}</th>
          <th scope="col">{s.columns.run}</th>
          <th scope="col">{s.columns.step}</th>
          <th scope="col">{s.columns.update}</th>
          <th scope="col">{ui.columns.machine}</th>
        </tr>
      </thead>
      <tbody>
        {allRows.map(({ v }) => (
          <tr key={v.id} data-tone={v.tone}>
            <th scope="row">
              <button
                type="button"
                className="sb-link"
                aria-pressed={sel === v.id}
                onClick={() => setSel((c) => (c === v.id ? null : v.id))}
              >
                <span aria-hidden="true">{v.glyph}</span> {v.name}
              </button>
            </th>
            <td data-label={s.columns.run}>{s.runTag(v.run.number)}</td>
            <td data-label={s.columns.step}>{s.names[v.step]}</td>
            <td data-label={s.columns.update}>{v.update}</td>
            <td data-label={ui.columns.machine}>{v.machine ?? ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <section className="sb" data-scope={scope} aria-labelledby={`${id}-h`}>
      <header className="sb-bar">
        <Heading id={`${id}-h`} className={bare ? 'sb-sr' : 'sb-title'}>
          {s.title}
        </Heading>
        <div className="sb-ctl">
          {bare ? null : (
            <div role="group" aria-label={s.view.label} className="sb-seg">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  type="button"
                  className="sb-seg__b"
                  aria-pressed={view === v}
                  onClick={() => changeView(v)}
                >
                  {s.view[v]}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="sb-btn" aria-pressed={paused} onClick={toggle}>
            <span aria-hidden="true">{paused ? '▶' : '❚❚'}</span>{' '}
            {paused ? g.live.resume : g.live.pause}
          </button>
          {paused ? (
            <span className="sb-paused" role="status">
              {g.live.paused}
              {held > 0 ? ` · ${held} ${g.live.held}` : ''}
            </span>
          ) : (
            <span className="sb-dim">
              <span className="sb-pulse" aria-hidden="true">
                ●
              </span>{' '}
              {ui.shell.live}
            </span>
          )}
        </div>
      </header>
      <p className="sb-status" role="status">
        {status}
      </p>
      <div className="sb-stage" data-pane={chosen ? 'open' : 'closed'}>
        <div className="sb-main">
          {view === 'board' ? board : view === 'tree' ? tree : table}
        </div>
        {chosen ? <Pane env={env} v={chosen} onClose={() => setSel(null)} /> : null}
      </div>
    </section>
  );
});
