// Gate Board: the Pool screens (Overview, Pool, Jobs, Run, Runner), which watch the pool and show no setting, and the
// map from a screen id to its body. Setup screens are in setup.tsx, the wizard in wizard.tsx, Settings > UX in ux.tsx.
// Words come from data.ts and pages.ts. Nothing is shown twice: the rack is the one place machines are shown live.
import { useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { ComponentType } from 'react';
import { PoolTree } from '../../parts/index.ts';
import { keep, remember } from '../../parts/live.tsx';
import type { AppScreenId } from '../../screens.ts';
import { defaultRunner, stepModel } from '../../steps.ts';
import { Machine, Machines, Repositories, Suggestions } from './setup.tsx';
import { Ux } from './ux.tsx';
import { AddMachine } from './wizard.tsx';
import {
  BoardHost,
  Elbow,
  Rack,
  Tag,
  envOf,
  useIdleLine,
  useNoStrip,
  useTrace,
  type P,
} from './trace.tsx';
import {
  Counters,
  Folded,
  JOB_GLYPH,
  PageLinkItem,
  Panel,
  Primary,
  Segmented,
  State,
  Table,
  machineMark,
} from './ui.tsx';

// ---------------------------------------------------------------------------------------------- board and rack

/** The board with the machine rack at its right and the one elbow line over both. */
function BoardAndRack({
  scope,
  subject,
  id,
  runKey,
  meters,
}: {
  scope: 'overview' | 'run';
  subject?: string | undefined;
  id: string;
  runKey?: string | undefined;
  meters?: boolean;
}) {
  const { props } = useTrace();
  const wrap = useRef<HTMLDivElement>(null);
  const { ui } = props;
  return (
    <div className="gb-live" ref={wrap} data-scope={scope}>
      <div className="gb-panel gb-panel--board" data-flush="true">
        <BoardHost scope={scope} subject={subject} id={id} />
      </div>
      <Rack
        scope={scope === 'run' ? 'run' : 'live'}
        runKey={runKey}
        meters={meters}
        title={
          <>
            {ui.sections.machines}{' '}
            <span className="gb-panel__n">{machineCount(props)}</span>
          </>
        }
      />
      <Elbow wrap={wrap} />
    </div>
  );
}

const machineCount = (p: P): number =>
  p.graph.nodes.filter((n) => n.kind === 'machine').length;

// ---------------------------------------------------------------------------------------------- overview

function Overview(p: P) {
  const { data, ui } = p;
  const o = data.overview;
  useIdleLine('overview', null);
  return (
    <div className="gb-stack">
      <section className="gb-panel gb-panel--counters" aria-label={ui.sections.pool}>
        <Counters tiles={[...o.countTiles, ...o.savingsTiles]} p={p} />
      </section>
      {data.needsYou.length > 0 ? (
        <Panel
          id="gb-needs"
          title={ui.sections.needsYou}
          count={data.needsYou.length}
          alert="waiting"
        >
          <ul className="gb-needs">
            {data.needsYou.map((n) => (
              <li key={n.id}>
                <span className="gb-state" data-tone="waiting">
                  <span aria-hidden="true">◷</span>
                </span>
                <span className="gb-needs__t">{n.text}</span>
                <Link className="gb-btn" to={p.href(n.screen)}>
                  {n.action}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
      <BoardAndRack scope="overview" id="gb-board-overview" meters />
      <div className="gb-three">
        <Panel id="gb-best" title={o.bestNext.title} count={o.bestNext.count}>
          <p className="gb-strong">{o.bestNext.line}</p>
          <p className="gb-ok">{o.bestNext.saves}</p>
          <p>
            <PageLinkItem item={o.bestNext.link} p={p} />
          </p>
        </Panel>
        <Panel
          id="gb-next"
          title={o.nextToStart.title}
          count={o.nextToStart.count}
          hint={o.nextToStart.hint}
        >
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="gb-rows">
              {o.nextToStart.rows.slice(0, 3).map((r) => (
                <li key={r.id}>
                  <span className="gb-data">{r.job}</span>
                  <State tone={r.tone}>{r.status}</State>
                  <span className="gb-data gb-dim">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <p>
            <PageLinkItem item={o.nextToStart.link} p={p} />
          </p>
        </Panel>
        <Panel id="gb-labels" title={o.routing.title} count={o.routing.count}>
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="gb-chips">
              {o.routing.labels.map((l) => (
                <li key={l} className="gb-data">
                  {l}
                </li>
              ))}
            </ul>
          )}
          <p>
            <PageLinkItem item={o.routing.link} p={p} />
          </p>
        </Panel>
      </div>
      <Folded
        id="gb-timeline"
        title={o.timeline.section.title}
        count={o.timeline.rows.length}
        summary={`${o.timeline.label} · ${o.timeline.nowLabel}`}
      >
        <div className="gb-scroll">
          <Table
            caption={o.timeline.label}
            columns={o.timeline.columns}
            rows={o.timeline.rows.map((r) => ({
              id: r.id,
              cells: [
                <span key="s" className="gb-data">
                  {r.slot}
                </span>,
                <span key="j" className="gb-data">
                  {r.job}
                </span>,
                r.state,
                <span key="a" className="gb-data">
                  {r.start}
                </span>,
                <span key="b" className="gb-data">
                  {r.end}
                </span>,
              ],
            }))}
          />
        </div>
      </Folded>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool

type PoolView = 'board' | 'tree';
const POOL_STORE = 'gates.pool.view';

function PoolScreen(p: P) {
  const { data, ui } = p;
  const o = data.pool;
  const g = ui.graph;
  const [view, setViewState] = useState<PoolView>(() =>
    remember(POOL_STORE) === 'tree' ? 'tree' : 'board',
  );
  const setView = (v: string) => {
    const next: PoolView = v === 'tree' ? 'tree' : 'board';
    setViewState(next);
    keep(POOL_STORE, next);
  };
  useIdleLine('overview', null);
  useNoStrip(view === 'tree');
  const { views, setSel, sel } = useTrace();
  const needs = o.queuePlan.rows.some((r) => r.needsYou);
  const carried = new Set(
    p.graph.nodes.filter((n) => n.kind === 'label' && n.carriedBy > 0).map((n) => n.name),
  );
  const viewOf = (id: string) => views.find((v) => v.id === id);
  return (
    <div className="gb-stack">
      <section className="gb-panel gb-panel--counters" aria-label={ui.sections.pool}>
        <Counters tiles={o.tiles} p={p} />
      </section>
      <div className="gb-switchrow">
        <Segmented
          label={ui.steps.view.label}
          value={view}
          onChange={setView}
          options={[
            { id: 'board', label: ui.steps.title },
            { id: 'tree', label: g.title },
          ]}
        />
      </div>
      {view === 'board' ? (
        <BoardAndRack scope="overview" id="gb-board-pool" />
      ) : (
        <div className="gb-panel gb-panel--board" data-flush="true">
          <PoolTree env={envOf(p)} id="gb-tree" />
        </div>
      )}
      <Panel
        id="gb-queue"
        title={o.queuePlan.title}
        count={o.queuePlan.count}
        hint={o.queuePlan.hint}
        cli={o.queuePlan.cli}
        alert={needs ? 'waiting' : false}
        flush
      >
        {o.queuePlan.rows.length === 0 ? (
          <p className="gb-pad">{o.queuePlan.empty}</p>
        ) : (
          <Table
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rows={o.queuePlan.rows.map((r) => {
              const v = viewOf(r.id);
              return {
                id: r.id,
                tone: r.needsYou ? 'waiting' : undefined,
                cells: [
                  <span key="n" className="gb-data">
                    {r.position}
                  </span>,
                  <span key="j">
                    <button
                      type="button"
                      className="gb-linkbtn gb-data gb-strong"
                      aria-pressed={sel?.kind === 'job' && sel.id === r.id}
                      onClick={() => setSel({ kind: 'job', id: r.id })}
                    >
                      {r.job}
                    </button>
                    {r.needsYou ? (
                      <>
                        {' '}
                        <State tone="warn">{r.needsYou}</State>
                      </>
                    ) : null}
                    <span className="gb-sub gb-data">
                      {r.repository} {r.runId}
                    </span>
                  </span>,
                  r.why,
                  r.start,
                  v && v.machine ? <Tag key="t" v={v} /> : <span key="p">{r.place}</span>,
                ],
              };
            })}
          />
        )}
      </Panel>
      <Folded
        id="gb-machines-now"
        title={o.machines.title}
        count={o.machines.count}
        summary={o.machines.rows.map((r) => `${r.name} ${r.state}`).join(' · ')}
      >
        <Table
          caption={o.machines.caption}
          columns={o.machines.columns}
          rows={o.machines.rows.map((r) => {
            const mk = machineMark(p, r.state);
            return {
              id: r.id,
              cells: [
                <Link key="l" className="gb-data gb-strong" to={p.href('runner')}>
                  {r.name}
                </Link>,
                <State key="s" tone={mk.tone} glyph={mk.glyph}>
                  {r.state}
                </State>,
                <span key="n" className="gb-data">
                  {r.slots}
                </span>,
                <span key="w">
                  {r.now} {r.why}
                </span>,
              ],
            };
          })}
        />
      </Folded>
      <Folded
        id="gb-running"
        title={o.running.title}
        count={o.running.count}
        summary={String(o.running.rows.length)}
      >
        <Table
          caption={o.running.caption}
          columns={o.running.columns}
          rows={o.running.rows.map((r) => ({
            id: r.id,
            cells: [
              <Link key="j" className="gb-data gb-strong" to={p.href('jobs')}>
                {r.job}
              </Link>,
              <span key="p" className="gb-data">
                {r.place}
              </span>,
              <State key="s" tone={r.tone}>
                {r.state}
              </State>,
              <span key="t" className="gb-data">
                {r.timer}
              </span>,
            ],
          }))}
        />
      </Folded>
      <Panel
        id="gb-routing"
        title={o.routing.title}
        count={o.routing.count}
        cli={o.routing.cli}
        flush
      >
        {o.routing.rows.length === 0 ? (
          <p className="gb-pad">{o.routing.empty}</p>
        ) : (
          <Table
            caption={o.routing.caption}
            columns={o.routing.columns}
            rows={o.routing.rows.map((r) => ({
              id: r.label,
              cells: [
                <span key="l" className="gb-data gb-strong">
                  {r.label}
                </span>,
                <span key="j" className="gb-data">
                  {r.jobs}
                </span>,
                carried.has(r.label) ? (
                  <span key="r" className="gb-data">
                    {r.runners}
                  </span>
                ) : (
                  <State key="r" tone="warn">
                    {r.runners}
                  </State>
                ),
              ],
            }))}
          />
        )}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

const STATE_GROUP: Record<string, string> = {
  queued: 'queued',
  reserved: 'queued',
  starting: 'running',
  running: 'running',
};

function Jobs(p: P) {
  const { data, ui } = p;
  const j = data.jobsList;
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<ReadonlySet<string>>(new Set());
  const [chip, setChip] = useState(
    j.stateChips.chips.find((c) => c.current)?.id ?? 'all',
  );
  const [q, setQ] = useState('');
  const [mode, setMode] = useState(j.view.options.find((o) => o.current)?.id ?? 'jobs');
  const { views } = useTrace();
  const rows = j.rows.filter((r) => {
    const group = STATE_GROUP[r.state] ?? 'done';
    if (chip !== 'all' && group !== chip) return false;
    return (
      q === '' ||
      `${r.name} ${r.repository} ${r.runId}`.toLowerCase().includes(q.toLowerCase())
    );
  });
  const toggle = (id: string) =>
    setWhy((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <div className="gb-stack">
      <div className="gb-tool">
        <div role="group" aria-label={j.stateChips.label} className="gb-toggles">
          {j.stateChips.chips.map((c) => (
            <button
              key={c.id}
              type="button"
              className="gb-toggle"
              aria-pressed={chip === c.id}
              onClick={() => setChip(c.id)}
            >
              {c.label}
              {c.count !== null ? <span className="gb-toggle__n"> {c.count}</span> : null}
            </button>
          ))}
        </div>
        <Segmented
          label={j.view.label}
          value={mode}
          onChange={setMode}
          options={j.view.options}
        />
        <input
          className="gb-input gb-tool__search"
          type="search"
          aria-label={j.search.label}
          placeholder={j.search.placeholder}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="gb-filters">
        <button
          type="button"
          className="gb-textbtn"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span aria-hidden="true">{open ? '▾' : '▸'}</span> {j.filters.toggle}
        </button>
        <span className="gb-dim">{j.filters.summary.join(' · ')}</span>
        {open ? (
          <div className="gb-filters__fields">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="gb-field">
                <span>{f.label}</span>
                <select className="gb-input" defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ) : null}
      </div>
      <Panel
        id="gb-jobs"
        title={j.section.title}
        count={j.section.count}
        hint={j.section.hint}
        cli={j.section.cli}
        tools={<span className="gb-dim">{j.countText}</span>}
        flush
      >
        {rows.length === 0 ? (
          <p className="gb-pad">{ui.empty.jobs}</p>
        ) : (
          <table className="gb-table gb-table--jobs">
            <caption className="gb-sr">{j.caption}</caption>
            <thead>
              <tr>
                {j.columns.map((c) => (
                  <th key={c.id} scope="col">
                    {c.label}
                  </th>
                ))}
                <th scope="col">
                  <span className="gb-sr">{j.why}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.flatMap((r) => {
                const v = views.find((x) => x.id === r.id);
                const edge =
                  r.tone === 'warn'
                    ? 'waiting'
                    : r.tone === 'problem'
                      ? 'problem'
                      : undefined;
                const shown = why.has(r.id);
                const main = (
                  <tr key={r.id} data-edge={edge} data-why={shown ? 'open' : undefined}>
                    <td data-label={j.columns[0]?.label}>
                      <Link
                        className="gb-data gb-strong"
                        to={`${p.href('run')}${v ? `?run=${encodeURIComponent(v.run.key)}` : ''}`}
                      >
                        {r.name}
                      </Link>
                      <span className="gb-sub gb-data">
                        {r.repository} {r.runId}
                      </span>
                    </td>
                    <td data-label={j.columns[1]?.label}>
                      <State tone={r.tone} glyph={JOB_GLYPH[r.state]}>
                        {r.status}
                      </State>
                    </td>
                    <td data-label={j.columns[2]?.label}>
                      {v && v.machine && (v.slot || v.place) ? (
                        <Tag v={v} />
                      ) : (
                        <span className="gb-data">{r.machine}</span>
                      )}
                    </td>
                    <td data-label={j.columns[3]?.label} className="gb-data">
                      {r.start}
                    </td>
                    <td className="gb-table__why">
                      {r.why ? (
                        <button
                          type="button"
                          className="gb-textbtn"
                          aria-expanded={shown}
                          onClick={() => toggle(r.id)}
                        >
                          {j.why}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
                return shown && r.why
                  ? [
                      main,
                      <tr
                        key={`${r.id}-why`}
                        className="gb-table__whyrow"
                        data-edge={edge}
                      >
                        <td colSpan={j.columns.length + 1}>{r.why}</td>
                      </tr>,
                    ]
                  : [main];
              })}
            </tbody>
          </table>
        )}
      </Panel>
      <p className="gb-foot-note">
        <span className="gb-dim">{j.footer}</span>{' '}
        <button type="button" className="gb-textbtn">
          {j.export}
        </button>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- run and runner

function Run(p: P) {
  const [q] = useSearchParams();
  const { views } = useTrace();
  const asked = q.get('run') ?? undefined;
  const model = useMemo(() => stepModel(p.graph, p.data), [p.graph, p.data]);
  const key =
    asked ??
    busiestRun(
      model.runs.map((r) => r.key),
      views,
    );
  useIdleLine('run', asked);
  return (
    <div className="gb-stack">
      <BoardAndRack scope="run" subject={asked} id="gb-board-run" runKey={key} />
    </div>
  );
}

/** The run with the most steps in play, as the part's own default picks it. */
function busiestRun(
  keys: readonly string[],
  views: readonly { run: { key: string }; step: string }[],
): string | undefined {
  let best: { key: string; score: number } | undefined;
  for (const key of keys) {
    const mine = views.filter((v) => v.run.key === key);
    const score = new Set(mine.map((v) => v.step)).size * 100 + mine.length;
    if (!best || score > best.score) best = { key, score };
  }
  return best?.key;
}

function Runner(p: P) {
  const [q] = useSearchParams();
  const model = useMemo(() => stepModel(p.graph, p.data), [p.graph, p.data]);
  const runner = q.get('runner') ?? defaultRunner(model, p.graph)?.id;
  const machine = p.graph.nodes.find((n) => n.id === runner)?.parent ?? 'm-linux-1';
  useIdleLine('runner', runner ?? null);
  return (
    <div className="gb-stack">
      <div className="gb-panel gb-panel--board" data-flush="true" data-runner={runner}>
        <BoardHost
          scope="machine"
          subject={machine}
          id="gates-machine"
          current={runner}
        />
      </div>
      <div className="gb-panel gb-panel--board" data-flush="true">
        <BoardHost scope="runner" subject={runner} id="gates-runner" />
      </div>
    </div>
  );
}

export const SCREEN_BODIES: Record<AppScreenId, ComponentType<P>> = {
  overview: Overview,
  machines: Machines,
  machine: Machine,
  pool: PoolScreen,
  jobs: Jobs,
  repositories: Repositories,
  suggestions: Suggestions,
  'add-machine': AddMachine,
  ux: Ux,
  run: Run,
  runner: Runner,
};
