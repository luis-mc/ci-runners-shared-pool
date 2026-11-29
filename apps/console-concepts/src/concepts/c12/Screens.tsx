// The eight screens of the Gate Board. Overview and Pool lead with the map; every other screen shows the local piece
// of the map for its subject. Words come from the page data and `ui` only.
import { Link } from 'react-router-dom';
import type { CSSProperties, ReactNode } from 'react';
import type { Timeline, TimelineSpan, WizardState } from '../../data.ts';
import type { ConceptProps, ScreenId } from '../../screens.ts';
import { Controls, Stage, type ViewId } from './Stage.tsx';
import type { MapContext } from './Board.tsx';
import { MACHINE_GLYPH, blocks, gateColumns, reasonGlyph, type Pick } from './model.ts';
import {
  Bar,
  BlockView,
  Chips,
  DataTable,
  PageLinkItem,
  Panel,
  Status,
  Tiles,
} from './parts.tsx';

export interface ScreenCtx {
  p: ConceptProps;
  c: MapContext;
  view: ViewId;
  setView: (v: ViewId) => void;
  folded: boolean;
  setFolded: (f: boolean) => void;
  poolCards: ReadonlyMap<string, string>;
  /** Pick a node and show it on the map (goes to Pool when the screen has no map). */
  show: (pick: Pick) => void;
  open: (s: ScreenId) => void;
}

// ---------------------------------------------------------------------------------------------- pieces

/** The map as the lead of a screen: switch, pause, folded form, the three views and the pane. */
function MapLead({ x }: { x: ScreenCtx }) {
  const g = x.p.ui.graph;
  const { live, graph } = x.c;
  const cols = gateColumns(graph, x.c.shape, live);
  const needs = (cols[0]?.count ?? 0) + (cols[1]?.count ?? 0);
  return (
    <section className="c12-map" aria-label={g.title}>
      <div className="c12-map__bar">
        <h2 className="c12-map__title">
          <span aria-hidden="true">▌</span> {g.title}
        </h2>
        {needs > 0 ? (
          <button
            type="button"
            className="c12-needs"
            onClick={() =>
              x.c.setPick({ kind: 'gate', id: cols[0]!.count > 0 ? 'gate-1' : 'gate-2' })
            }
          >
            <span aria-hidden="true">◷</span> {x.p.ui.shell.needsYou}{' '}
            <strong>{needs}</strong>
          </button>
        ) : null}
        <Controls
          c={x.c}
          view={x.view}
          setView={x.setView}
          folded={x.folded}
          setFolded={x.setFolded}
        />
      </div>
      <Stage
        c={x.c}
        view={x.view}
        folded={x.folded}
        poolCards={x.poolCards}
        open={x.open}
      />
    </section>
  );
}

/** A mini strip of the seven gates with the number stopped at each: "you are here" on the other screens. */
function GateStrip({ x, label }: { x: ScreenCtx; label: string }) {
  const cols = gateColumns(x.c.graph, x.c.shape, x.c.live);
  return (
    <nav className="c12-strip" aria-label={label}>
      <ol>
        {cols.map((col) => (
          <li key={col.gate.id} data-n={col.count} data-gate={col.gate.id}>
            <Link
              to={x.p.href('pool')}
              onClick={() => x.c.setPick({ kind: 'gate', id: `gate-${col.gate.id}` })}
            >
              <span className="c12-strip__no" aria-hidden="true">
                {col.gate.id}
              </span>
              <span className="c12-strip__name">{col.gate.name}</span>
              <strong>{col.count}</strong>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** One machine's branch: state, slots and who holds them, its line of tickets. */
function Branch({ x, id }: { x: ScreenCtx; id: string }) {
  const { shape, live, ui } = x.c;
  const g = ui.graph;
  const m = shape.byId.get(id);
  const ml = live.machines[id];
  if (!m || m.kind !== 'machine' || !ml) return null;
  const tone =
    ml.state === 'offline' || ml.overBudget
      ? 'problem'
      : ml.state === 'drained'
        ? 'warn'
        : 'ok';
  const tickets = live.tickets.filter((t) => t.to === id);
  return (
    <div className="c12-branch" data-tone={tone}>
      <p className="c12-branch__head">
        <strong>{m.name}</strong>{' '}
        <span data-tone={tone}>
          <span aria-hidden="true">{ml.overBudget ? '✕' : MACHINE_GLYPH[ml.state]}</span>{' '}
          {ml.overBudget ? g.fold.overBudget : g.machineState[ml.state]}
        </span>{' '}
        <span className="c12-dim">
          {g.facts.load} {ml.load ?? '—'}% / {m.loadBudget}%
        </span>
      </p>
      <ul className="c12-branch__slots" aria-label={g.facts.slots}>
        {shape.slotsOf(id).map((s) => {
          const jid = live.slots[s.id];
          const job = jid ? shape.byId.get(jid) : null;
          return (
            <li
              key={s.id}
              data-st={ml.state === 'offline' ? 'off' : job ? 'run' : 'free'}
            >
              <span aria-hidden="true">
                {ml.state === 'offline' ? '✕' : job ? '▶' : '○'}
              </span>{' '}
              {s.n} <span className="c12-dim">{g.slot.kind[s.slotKind]}</span>{' '}
              <span>
                {ml.state === 'offline'
                  ? g.machineState.offline
                  : job
                    ? job.name
                    : g.slot.free}
              </span>
            </li>
          );
        })}
      </ul>
      {tickets.length > 0 ? (
        <ul className="c12-branch__tickets" aria-label={g.facts.tickets}>
          {tickets.map((t) => (
            <li key={t.id}>
              <span aria-hidden="true">◷</span> {g.edgeKind.ticket} #{t.place}{' '}
              {shape.byId.get(t.from)?.name}{' '}
              <span className="c12-dim">{g.reasons[t.reason].short}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- timeline

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="c12-span"
      data-kind={s.kind}
      data-state={s.state}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pct(s.start, t),
          '--len': pct(Math.max(end - s.start, 2), t),
        } as CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span> {s.label}
    </span>
  );
}

function TimelineView({ t, cli }: { t: Timeline; cli: string }) {
  return (
    <Panel head={t.section} id="c12-timeline" cliLabel={cli}>
      <div className="c12-chart" role="img" aria-label={t.label}>
        <div className="c12-chart__axis">
          {t.ticks.map((tick) => (
            <span
              key={tick.minute}
              style={{ '--at': pct(tick.minute, t) } as CSSProperties}
            >
              {tick.label}
            </span>
          ))}
          <span
            className="c12-chart__now"
            style={{ '--at': pct(t.nowMinute, t) } as CSSProperties}
          >
            {t.nowLabel}
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="c12-chart__machine">
            <h3>{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="c12-chart__row">
                <span className="c12-chart__label">{slot.label}</span>
                <span className="c12-chart__track">
                  {slot.spans.map((s) => (
                    <Span key={s.id} s={s} t={t} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="c12-legend">
        <span className="c12-dim">{t.legendTitle}</span>
        {t.legend.map((l) => (
          <span key={l.state}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
      <p className="c12-dim">{t.hint}</p>
      <details className="c12-details">
        <summary>{t.showAsTable}</summary>
        <DataTable
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Panel>
  );
}

// ---------------------------------------------------------------------------------------------- overview

export function Overview({ x }: { x: ScreenCtx }) {
  const { p } = x;
  const o = p.data.overview;
  const cli = p.ui.shell.cli;
  return (
    <>
      <Tiles tiles={o.countTiles} href={p.href} />
      <MapLead x={x} />
      <div className="c12-grid c12-grid--2">
        <Panel head={o.bestNext} id="c12-best" n={1} cliLabel={cli} tone="info">
          <p className="c12-big">{o.bestNext.line}</p>
          <p className="c12-dim">{o.bestNext.saves}</p>
          <p>
            <PageLinkItem item={o.bestNext.link} href={p.href} />
          </p>
        </Panel>
        <Tiles tiles={o.savingsTiles} href={p.href} />
      </div>
      <Panel head={o.machines} id="c12-machines" n={2} cliLabel={cli}>
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <PageLinkItem item={o.machines.addLink} href={p.href} />
          </p>
        ) : (
          <ul className="c12-cards">
            {o.machines.cards.map((card) => (
              <li key={card.machineId} className="c12-card">
                <h3>{card.title}</h3>
                {card.status ? <p className="c12-dim">{card.status}</p> : null}
                <Bar meter={card.cpu} />
                <Bar meter={card.memory} />
                <p>{card.running}</p>
                <Branch x={x} id={card.machineId} />
                <p>
                  <PageLinkItem item={card.link} href={p.href} />
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <div className="c12-grid c12-grid--2">
        <Panel head={o.nextToStart} id="c12-next" n={3} cliLabel={cli}>
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="c12-rows">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <code>{r.job}</code> <Status tone={r.tone}>{r.status}</Status>{' '}
                  <span className="c12-dim">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <p>
            <PageLinkItem item={o.nextToStart.link} href={p.href} />
          </p>
        </Panel>
        <Panel head={o.routing} id="c12-routing" n={4} cliLabel={cli}>
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="c12-chips">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <p>
            <PageLinkItem item={o.routing.link} href={p.href} />
          </p>
        </Panel>
      </div>
      <TimelineView t={o.timeline} cli={cli} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------- machines

export function Machines({ x }: { x: ScreenCtx }) {
  const { p } = x;
  const m = p.data.machinesList;
  const cli = p.ui.shell.cli;
  return (
    <>
      <Panel head={m.section} id="c12-list" n={1} cliLabel={cli}>
        <div className="c12-filterbar">
          <label className="c12-find">
            <span className="kit-sr">{m.search}</span>
            <span aria-hidden="true">❯</span>
            <input type="search" placeholder={m.search} />
          </label>
          <Chips label={m.chips.label} chips={m.chips.chips} />
        </div>
        <p className="c12-dim">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <DataTable
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rows={m.rows.map((r) => [
              <Link key="l" className="c12-link" to={p.href('machine')}>
                {r.name}
              </Link>,
              r.system,
              r.pool,
              r.budget,
              r.state,
            ])}
          />
        )}
      </Panel>
      <ul className="c12-cards c12-cards--branch">
        {m.poolCards.map((card) => (
          <li key={card.machineId} className="c12-card">
            <h3>{card.title}</h3>
            <Bar meter={card.cpu} />
            <Bar meter={card.memory} />
            <Branch x={x} id={card.machineId} />
            <p>
              <PageLinkItem item={card.link} href={p.href} />
            </p>
          </li>
        ))}
      </ul>
      <p className="c12-actions">
        <Link className="c12-btn c12-btn--primary" to={p.href('add-machine')}>
          {m.primary.label}
        </Link>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

export function MachineScreen({ x }: { x: ScreenCtx }) {
  const { p } = x;
  const m = p.data.machinePage;
  return (
    <div className="c12-machinepage">
      <aside className="c12-index" aria-label={p.ui.graph.pane.youAreHere}>
        <ol>
          {m.sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#c12-${s.id}`}>
                <span className="c12-index__n" aria-hidden="true">
                  {i + 1}
                </span>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </aside>
      <div className="c12-machinepage__body">
        <section
          className="c12-panel c12-panel--branch"
          aria-label={p.ui.graph.pane.youAreHere}
        >
          <h2 className="c12-panel__title">
            <span className="c12-panel__n" aria-hidden="true">
              ▸
            </span>
            {p.ui.graph.pane.youAreHere}
          </h2>
          <Branch x={x} id={m.machineId} />
        </section>
        <p className="c12-actions">
          <button type="button" className="c12-btn">
            {m.stop}
          </button>{' '}
          <span className="c12-dim">{m.hint}</span>
        </p>
        {m.sections.map((s, i) => (
          <section
            key={s.id}
            id={`c12-${s.id}`}
            className="c12-panel"
            aria-labelledby={`c12-h-${s.id}`}
          >
            <header className="c12-panel__head">
              <h2 id={`c12-h-${s.id}`} className="c12-panel__title">
                <span className="c12-panel__n" aria-hidden="true">
                  {i + 1}
                </span>
                {s.title}
              </h2>
            </header>
            <div className="c12-stack">
              {s.blocks.map((b, j) => (
                <BlockView key={`${s.id}-${j}`} b={b} />
              ))}
            </div>
          </section>
        ))}
        <div className="c12-savebar">
          <span className="c12-dim">{m.saveBar.unsaved}</span>
          <button type="button" className="c12-btn" disabled>
            {m.saveBar.cancel}
          </button>
          <button type="button" className="c12-btn c12-btn--primary" disabled>
            {m.saveBar.save}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool

export function PoolScreen({ x }: { x: ScreenCtx }) {
  const { p } = x;
  const o = p.data.pool;
  const cli = p.ui.shell.cli;
  return (
    <>
      <Tiles tiles={o.tiles} href={p.href} />
      <MapLead x={x} />
      <Panel
        head={o.queuePlan}
        id="c12-queue"
        n={1}
        cliLabel={cli}
        aside={<PageLinkItem item={o.queuePlan.link} href={p.href} />}
      >
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <DataTable
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <code>{r.job}</code>{' '}
                <span className="c12-dim">
                  {r.repository} {r.runId}
                </span>
              </>,
              <>
                {r.why} {r.needsYou ? <Status tone="warn">{r.needsYou}</Status> : null}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Panel>
      <div className="c12-grid c12-grid--2">
        <Panel head={o.running} id="c12-running" n={2} cliLabel={cli}>
          {o.running.rows.length === 0 ? (
            <p>{o.running.empty}</p>
          ) : (
            <DataTable
              caption={o.running.caption}
              columns={o.running.columns}
              rowKey={(i) => o.running.rows[i]!.id}
              rows={o.running.rows.map((r) => [
                <Link key="l" className="c12-link" to={p.href('jobs')}>
                  {r.job}
                </Link>,
                r.place,
                <Status key="s" tone={r.tone}>
                  {r.state}
                </Status>,
                r.timer,
              ])}
            />
          )}
        </Panel>
        <Panel head={o.routing} id="c12-labels" n={3} cliLabel={cli}>
          {o.routing.rows.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <DataTable
              caption={o.routing.caption}
              columns={o.routing.columns}
              rowKey={(i) => o.routing.rows[i]!.label}
              rows={o.routing.rows.map((r) => [
                <code key="c">{r.label}</code>,
                r.jobs,
                r.runners,
              ])}
            />
          )}
        </Panel>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

export function JobsScreen({ x }: { x: ScreenCtx }) {
  const { p } = x;
  const j = p.data.jobsList;
  const cli = p.ui.shell.cli;
  return (
    <>
      <GateStrip x={x} label={p.ui.graph.pane.youAreHere} />
      <Panel head={j.section} id="c12-jobs" n={1} cliLabel={cli}>
        <div className="c12-filterbar">
          <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
          <div role="group" aria-label={j.view.label} className="c12-seg">
            {j.view.options.map((o) => (
              <button key={o.id} type="button" aria-pressed={o.current}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <label className="c12-find c12-find--wide">
          <span className="kit-sr">{j.search.label}</span>
          <span aria-hidden="true">❯</span>
          <input type="search" placeholder={j.search.placeholder} />
        </label>
        <details className="c12-details" open>
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="c12-filterbar">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c12-select">
                <span className="c12-dim">{f.label}</span>
                <select defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </details>
        <p className="c12-dim">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{p.ui.empty.jobs}</p>
        ) : (
          <DataTable
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rows={j.rows.map((r) => [
              <>
                <code>{r.name}</code>
                <br />
                <small className="c12-dim">
                  {r.repository} {r.runId}
                </small>
              </>,
              <Status key="s" tone={r.tone}>
                {r.status}
              </Status>,
              r.machine,
              r.start,
              r.why ?? '—',
            ])}
          />
        )}
        <p className="c12-dim">{j.footer}</p>
      </Panel>
      <p className="c12-actions">
        <button type="button" className="c12-btn">
          {j.export}
        </button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- repositories

/** Repositories to labels to runners: the local piece of the map for the repository page. */
function RepoMap({ x }: { x: ScreenCtx }) {
  const { shape, live, ui } = x.c;
  const g = ui.graph;
  return (
    <section className="c12-repomap" aria-label={g.pane.youAreHere}>
      <div>
        <h3>{g.nodeKind.repository}</h3>
        <ul>
          {shape.repos.map((r) => {
            const wants = new Set<string>();
            for (const j of shape.jobs)
              if (shape.repoOf(j.id)?.id === r.id && live.jobs[j.id]?.state !== 'done')
                j.labels.forEach((l) => wants.add(l));
            return (
              <li key={r.id} data-off={r.poolOn ? undefined : 'true'}>
                <button
                  type="button"
                  className="c12-node"
                  onClick={() => x.show({ kind: 'repository', id: r.id })}
                >
                  <span className="c12-node__name">{r.name}</span>
                  <span
                    data-tone={r.poolOn ? 'ok' : r.leftInstallation ? 'problem' : 'off'}
                  >
                    <span aria-hidden="true">
                      {r.poolOn ? '✓' : r.leftInstallation ? '✕' : '○'}
                    </span>{' '}
                    {r.poolOn ? ui.poolOn : ui.poolOff} · {g.routing[r.routing]}
                  </span>
                  <span className="c12-dim">{[...wants].join(' · ')}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <h3>{g.nodeKind.label}</h3>
        <ul>
          {shape.labels.map((l) => (
            <li key={l.id} data-loose={l.carriedBy === 0 ? 'true' : undefined}>
              <button
                type="button"
                className="c12-node"
                onClick={() => x.show({ kind: 'label', id: l.id })}
              >
                <span className="c12-node__name">
                  <code>{l.name}</code>
                </span>
                <span data-tone={l.carriedBy === 0 ? 'problem' : 'ok'}>
                  <span aria-hidden="true">{l.carriedBy === 0 ? '⊘' : '✓'}</span>{' '}
                  {l.carriedBy === 0 ? g.looseLabel : `${g.carriedBy} ${l.carriedBy}`}
                </span>
                <span className="c12-dim">
                  {g.wantedBy} {l.wantedBy}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3>{g.nodeKind.machine}</h3>
        <ul>
          {shape.machines.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="c12-node"
                onClick={() => x.show({ kind: 'machine', id: m.id })}
              >
                <span className="c12-node__name">{m.name}</span>
                <span className="c12-dim">
                  {g.nodeKind.runner} {shape.runnersOf(m.id).length} · {g.facts.slots}{' '}
                  {m.slots}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function RepositoriesScreen({ x }: { x: ScreenCtx }) {
  const { p } = x;
  const r = p.data.repoSetup;
  const cli = p.ui.shell.cli;
  return (
    <>
      <Tiles tiles={r.tiles} href={p.href} />
      <RepoMap x={x} />
      <p className="c12-note">
        {r.note.text}{' '}
        <button type="button" className="c12-btn">
          {r.note.action}
        </button>
      </p>
      <div className="c12-grid c12-grid--2">
        {r.groups.map((gr, i) =>
          gr.rows.length === 0 && gr.id === 'needs-you' ? null : (
            <Panel
              key={gr.id}
              head={gr.section}
              id={`c12-${gr.id}`}
              n={i + 1}
              cliLabel={cli}
              tone={gr.id === 'needs-you' ? 'warn' : undefined}
              aside={
                gr.action ? (
                  <button
                    type="button"
                    className="c12-btn"
                    disabled
                    title={gr.action.locked ?? undefined}
                  >
                    {gr.action.label}
                  </button>
                ) : undefined
              }
            >
              {gr.rows.length === 0 ? (
                <p>{gr.empty}</p>
              ) : (
                <ul className="c12-ticks">
                  {gr.rows.map((row) => (
                    <li key={row.id}>
                      <label className="c12-choice">
                        <input type="checkbox" disabled={row.locked !== null} />
                        <span>
                          {row.name}{' '}
                          {row.aside ? (
                            <small className="c12-dim">{row.aside}</small>
                          ) : null}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ),
        )}
      </div>
      <div className="c12-savebar">
        <span className="c12-dim">{r.actionBar.selected}</span>
        <button type="button" className="c12-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c12-btn c12-btn--primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </div>
      <div className="c12-grid c12-grid--2">
        <Panel head={r.githubApp} id="c12-app" cliLabel={cli}>
          <dl className="c12-facts c12-facts--wide">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel head={r.switchPane} id="c12-switch" cliLabel={cli}>
          <p>{r.switchPane.text}</p>
          <p>
            <button type="button" className="c12-btn">
              {r.switchPane.button}
            </button>
          </p>
        </Panel>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- suggestions

/** The nodes of the map a suggestion acts on, read from its words: its repository, a machine or a label it names. */
function actsOn(
  x: ScreenCtx,
  row: { repository: string; title: string; fix: string },
): Pick[] {
  const { shape } = x.c;
  const text = `${row.title} ${row.fix}`;
  const out: Pick[] = [];
  const repo = shape.repos.find((r) => r.name === row.repository);
  if (repo) out.push({ kind: 'repository', id: repo.id });
  for (const m of shape.machines)
    if (text.includes(m.name)) out.push({ kind: 'machine', id: m.id });
  for (const l of shape.labels)
    if (new RegExp(`\\b${l.name}\\b`).test(text) && l.carriedBy < 3)
      out.push({ kind: 'label', id: l.id });
  return out;
}

export function SuggestionsScreen({ x }: { x: ScreenCtx }) {
  const { p } = x;
  const s = p.data.suggestions;
  const cli = p.ui.shell.cli;
  const g = p.ui.graph;
  const nameOf = (pk: Pick) => x.c.shape.byId.get(pk.id)?.name ?? '';
  return (
    <>
      <div className="c12-filterbar">
        <div role="group" aria-label={s.views.label} className="c12-seg">
          {s.views.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <Chips label={s.projects.label} chips={s.projects.chips} />
      </div>
      <Panel head={s.section} id="c12-suggestions" n={1} cliLabel={cli}>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <DataTable
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              r.rank,
              <>
                <strong>{r.title}</strong>
                <br />
                <small className="c12-dim">
                  {r.fixLabel} {r.fix}
                </small>
                <span className="c12-acts">
                  {actsOn(x, r).map((pk) => (
                    <button
                      key={`${pk.kind}-${pk.id}`}
                      type="button"
                      className="c12-mark"
                      onClick={() => x.show(pk)}
                    >
                      <span aria-hidden="true">⌖</span> {g.nodeKind[pk.kind as 'machine']}{' '}
                      {nameOf(pk)}
                    </button>
                  ))}
                </span>
              </>,
              r.sure,
              r.saves,
              r.who,
            ])}
          />
        )}
      </Panel>
      <p className="c12-actions">
        <button type="button" className="c12-btn c12-btn--primary">
          {s.primary}
        </button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

const STEP_GLYPH = { done: '✓', active: '◔', later: '○', failed: '✕' } as const;
/** Where the word of a progress state lives in `ui.graph`: finished, running, waiting, failure. */
const PROGRESS_WORD = {
  done: ['jobState', 'done'],
  active: ['jobState', 'running'],
  later: ['jobState', 'queued'],
  failed: ['result', 'failure'],
} as const;

/** The supply tree with the new machine joining it, in the state of the wizard. */
function JoinTree({ x, st }: { x: ScreenCtx; st: WizardState }) {
  const { shape, live, ui } = x.c;
  const g = ui.graph;
  const sys = shape.systems[0]!;
  const ms = shape.machines.filter((m) => m.parent === sys.id);
  const last =
    st.progress.find((q) => q.status === 'failed') ??
    st.progress.find((q) => q.status === 'active');
  const tone = st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : 'warn';
  const glyph =
    st.id === 'failed' ? '✕' : st.id === 'done' ? '✓' : st.id === 'running' ? '◔' : '○';
  return (
    <section className="c12-jointree" aria-label={g.supply}>
      <h3>{g.supply}</h3>
      <ul role="list">
        <li>
          <span aria-hidden="true">▾ </span>
          <strong>{sys.name}</strong>
        </li>
        {ms.map((m, i) => (
          <li key={m.id} className="c12-jointree__row">
            <span aria-hidden="true">{i === ms.length - 1 && false ? '└─ ' : '├─ '}</span>
            {m.name}{' '}
            <span className="c12-dim">
              <span aria-hidden="true">{MACHINE_GLYPH[live.machines[m.id]!.state]}</span>{' '}
              {g.machineState[live.machines[m.id]!.state]}
            </span>
          </li>
        ))}
        <li className="c12-jointree__new" data-tone={tone} data-st={st.id}>
          <span aria-hidden="true">└─ </span>
          <span aria-hidden="true">{glyph}</span> <strong>{g.nodeKind.machine}</strong>{' '}
          <span>
            {st.id === 'done' ? g.machineState.online : (last?.name ?? st.label)}
          </span>
          {st.id === 'done' ? (
            <ul className="c12-branch__slots">
              {[1, 2, 3].map((n) => (
                <li key={n} data-st="free">
                  <span aria-hidden="true">○</span> {n}{' '}
                  <span className="c12-dim">{g.slot.free}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      </ul>
    </section>
  );
}

export function AddMachine({ x }: { x: ScreenCtx }) {
  const { p } = x;
  const w = p.data.wizard;
  const st = w.states[p.wizardState];
  const ww = p.ui.wizardWords;
  const running = st.id === 'running';
  return (
    <>
      <nav aria-label={ww.stateLabel} className="c12-seg c12-seg--links">
        {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
          <Link
            key={k}
            to={p.wizardHref(k)}
            aria-current={k === p.wizardState ? 'true' : undefined}
          >
            {w.states[k].label}
          </Link>
        ))}
      </nav>
      <ol className="c12-steps" aria-label={ww.steps}>
        {w.steps.map((s, i) => (
          <li
            key={s.id}
            aria-current={i === st.current ? 'step' : undefined}
            data-st={
              i < st.current
                ? 'done'
                : i === st.current
                  ? st.id === 'failed'
                    ? 'failed'
                    : 'now'
                  : 'later'
            }
          >
            <span className="c12-steps__no" aria-hidden="true">
              {i < st.current
                ? '✓'
                : st.id === 'failed' && i === st.current
                  ? '✕'
                  : i + 1}
            </span>
            <span className="c12-steps__name">{s.name}</span>
            <span className="c12-steps__line">{s.line}</span>
          </li>
        ))}
      </ol>
      <div className="c12-grid c12-grid--wiz">
        <div className="c12-stack">
          <p
            className="c12-big"
            data-tone={
              st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : undefined
            }
          >
            {st.line}
          </p>
          {st.current <= 1 || st.current === 3 ? (
            <section className="c12-panel" aria-label={ww.command}>
              <fieldset className="c12-field">
                <legend>{ww.system}</legend>
                <div className="c12-seg c12-seg--wrap">
                  {w.systems.map((s, i) => (
                    <label key={s.id} className="c12-radio">
                      <input type="radio" name="c12-system" defaultChecked={i === 0} />
                      <span>{s.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="c12-field">
                <legend>{ww.how}</legend>
                <div className="c12-seg c12-seg--wrap">
                  {w.methods.map((m, i) => (
                    <label key={m.id} className="c12-radio">
                      <input type="radio" name="c12-how" defaultChecked={i === 0} />
                      <span>{m.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <h2 className="c12-panel__title">{ww.command}</h2>
              <pre className="c12-pre">
                <span aria-hidden="true">$ </span>
                {w.joinCommand.linux}
              </pre>
              <p>
                {ww.oneTimeCode}: <code className="c12-code">{w.oneTimeCode}</code>{' '}
                <span className="c12-dim">{w.codeLine}</span>
              </p>
            </section>
          ) : null}
          <section className="c12-panel" aria-labelledby="c12-live">
            <h2 id="c12-live" className="c12-panel__title">
              {ww.live}
            </h2>
            <ol className="c12-progress">
              {st.progress.map((q) => (
                <li key={q.name} data-st={q.status}>
                  <span aria-hidden="true">{STEP_GLYPH[q.status]}</span> {q.name}
                  <span className="c12-dim">
                    {' '}
                    {
                      p.ui.graph[PROGRESS_WORD[q.status][0]][
                        PROGRESS_WORD[q.status][1] as never
                      ]
                    }
                  </span>
                </li>
              ))}
            </ol>
          </section>
          <div className="c12-savebar">
            <button
              type="button"
              className="c12-btn c12-btn--primary"
              disabled={running}
              aria-busy={running}
            >
              {running ? p.ui.busy.joining : st.primary}
            </button>
            {st.stop ? (
              <button type="button" className="c12-btn">
                {st.stop}
              </button>
            ) : null}
          </div>
        </div>
        <JoinTree x={x} st={st} />
      </div>
    </>
  );
}

export const SCREEN_VIEWS: Record<ScreenId, (props: { x: ScreenCtx }) => ReactNode> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
};

export { blocks, reasonGlyph };
