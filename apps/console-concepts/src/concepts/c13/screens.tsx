// Concept 13: the eight screens. Overview and Pool lead with the map; every other screen shows the local piece of
// the map for its subject (a machine's branch, a job's cord, repositories to labels to runners, where a change acts,
// the new machine joining the tree).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Block, Timeline, TimelineSpan, WizardState } from '../../data.ts';
import { useC13 } from './ctx.ts';
import * as M from './model.ts';
import { MapSection } from './MapPanel.tsx';
import { PanelList, stateWord } from './Board.tsx';
import { wireText } from './Views.tsx';
import { Bar, Chips, Cli, DataTable, LinkItem, Plate, Tag, Tiles } from './parts.tsx';

// ---------------------------------------------------------------------------------------------- local pieces

/** One job's cord as a line of text: repository, labels, the gate that stops it, the machine and slot. */
function Cord({ id }: { id: string | null }) {
  const c = useC13();
  const { ui } = c.p;
  const g = ui.graph;
  const v = c.small;
  const j = id ? v.live.jobs[id] : null;
  if (!id || !j) return <p className="c13-cord c13-cord--empty">{g.pane.pick}</p>;
  const repo = M.nodeOf(v, M.repoOfJob(v, id) ?? '');
  const labels = M.labelsOfJob(v, id);
  const gate = j.gate ? c.p.graph.gates.order[j.gate - 1] : null;
  const machine = j.machine ? M.nodeOf(v, j.machine) : null;
  const slot = j.slot ? M.nodeOf(v, j.slot) : null;
  return (
    <div className="c13-cord" data-tone={M.jobTone(j)}>
      <ol className="c13-cord__line" aria-label={g.pane.youAreHere}>
        <li className="c13-cord__stop">
          <span aria-hidden="true">{M.jobGlyph(j)}</span> {M.nodeOf(v, id)?.name}
        </li>
        <li>{repo?.name}</li>
        {labels.map((l) => (
          <li key={l.id} data-loose={l.carriedBy === 0 ? 'yes' : 'no'}>
            <code>{l.name}</code>
            {l.carriedBy === 0 ? ` ⊘ ${g.looseLabel}` : ` · ${l.carriedBy}`}
          </li>
        ))}
        {gate && j.state === 'queued' ? (
          <li className="c13-cord__stop">
            {g.gateWord} {gate.id} {gate.name}
          </li>
        ) : null}
        {machine ? (
          <li>
            {machine.name}
            {j.place ? ` · ${g.facts.place} ${j.place}` : ''}
            {slot?.kind === 'slot' ? ` · ${g.nodeKind.slot} ${slot.n}` : ''}
          </li>
        ) : (
          <li className="c13-cord__air">{ui.noMachine}</li>
        )}
      </ol>
      <p className="c13-cord__why">
        {M.jobWord(j, g)}
        {wireText(v, ui, id) ? ` · ${wireText(v, ui, id)}` : ''}
      </p>
    </div>
  );
}

/** The repositories as plugs to labels to runners: who asks for what and who carries it. */
function RepoPatch() {
  const c = useC13();
  const { ui } = c.p;
  const g = ui.graph;
  const v = c.small;
  const repos = [...M.repoNodes(v)].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="c13-plate" aria-labelledby="c13-patch-h">
      <h2 id="c13-patch-h" className="c13-plate__title">
        <span aria-hidden="true">▤</span> {g.nodeKind.repository}{' '}
        <span aria-hidden="true">→</span> {g.nodeKind.label}{' '}
        <span aria-hidden="true">→</span> {g.nodeKind.runner}
      </h2>
      <ul className="c13-patch">
        {repos.map((r) => {
          const jobs = M.boardJobs(v).filter((j) => M.repoOfJob(v, j.id) === r.id);
          const labels = new Map<string, number>();
          for (const j of jobs)
            for (const l of M.labelsOfJob(v, j.id))
              labels.set(l.id, (labels.get(l.id) ?? 0) + 1);
          return (
            <li key={r.id} className="c13-patch__row" data-off={r.poolOn ? 'no' : 'yes'}>
              <button
                type="button"
                className="c13-linkbtn"
                aria-pressed={c.sel === r.id}
                onClick={() => c.select(r.id)}
              >
                {r.name}
              </button>
              <span className="c13-patch__state" data-tone={r.poolOn ? 'ok' : 'off'}>
                <span aria-hidden="true">{r.poolOn ? '✓' : '○'}</span>{' '}
                {r.poolOn ? ui.poolOn : ui.poolOff}
              </span>
              <ul className="c13-patch__cords">
                {[...labels.entries()].map(([id, n]) => {
                  const l = M.nodeOf(v, id);
                  if (l?.kind !== 'label') return null;
                  return (
                    <li key={id} data-loose={l.carriedBy === 0 ? 'yes' : 'no'}>
                      <span aria-hidden="true">─</span> <code>{l.name}</code> ×{n}{' '}
                      <span aria-hidden="true">{l.carriedBy === 0 ? '─ ⊘' : '─▸'}</span>{' '}
                      {l.carriedBy === 0
                        ? g.looseLabel
                        : `${l.carriedBy} ${g.nodeKind.runner}`}
                    </li>
                  );
                })}
                {labels.size === 0 ? (
                  <li className="c13-patch__none">{g.noJobs}</li>
                ) : null}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function SpanBar({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const pct = (m: number) =>
    `${Math.max(0, Math.min(100, (m / t.windowMinutes) * 100)).toFixed(2)}%`;
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="c13-span"
      data-kind={s.kind}
      data-state={s.state}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pct(s.start),
          '--len': pct(Math.max(end - s.start, 2)),
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span>
      <span className="c13-span__t"> {s.label}</span>
    </span>
  );
}

function TimelineSection() {
  const c = useC13();
  const t = c.p.data.overview.timeline;
  const cli = c.p.ui.shell.cli;
  const at = (m: number) => `${((m / t.windowMinutes) * 100).toFixed(2)}%`;
  return (
    <Plate head={t.section} id="c13-timeline" cliLabel={cli}>
      <div className="c13-chart" role="img" aria-label={t.label}>
        <div className="c13-chart__axis">
          {t.ticks.map((x) => (
            <span key={x.minute} style={{ '--at': at(x.minute) } as React.CSSProperties}>
              {x.label}
            </span>
          ))}
          <span
            className="c13-chart__now"
            style={{ '--at': at(t.nowMinute) } as React.CSSProperties}
          >
            {t.nowLabel}
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="c13-chart__machine">
            <h3>{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="c13-chart__row">
                <span className="c13-chart__label">{slot.label}</span>
                <span className="c13-chart__track">
                  {slot.spans.map((s) => (
                    <SpanBar key={s.id} s={s} t={t} />
                  ))}
                  <i
                    className="c13-chart__line"
                    style={{ '--at': at(t.nowMinute) } as React.CSSProperties}
                  />
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="c13-legendline">
        {t.legendTitle}:{' '}
        {t.legend.map((l) => (
          <span key={l.state}>
            {l.glyph} {l.word}{' '}
          </span>
        ))}
      </p>
      <p className="c13-plate__hint">{t.hint}</p>
      <details className="c13-details">
        <summary>{t.showAsTable}</summary>
        <DataTable
          caption={t.label}
          hideCaption
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Plate>
  );
}

function NeedsYou() {
  const c = useC13();
  const { ui, data, href } = c.p;
  if (data.needsYou.length === 0)
    return (
      <p className="c13-quiet" data-tone="ok">
        ✓ {ui.empty.needsYou}
      </p>
    );
  return (
    <section className="c13-needs" aria-labelledby="c13-needs-h">
      <h2 id="c13-needs-h" className="c13-plate__title">
        <span aria-hidden="true">◷</span> {ui.shell.needsYou}
        <span className="c13-rail__n">{data.needsYou.length}</span>
      </h2>
      <ul>
        {data.needsYou.map((n) => (
          <li key={n.id}>
            <p>{n.text}</p>
            {n.screen ? (
              <Link className="c13-btn" to={href(n.screen)}>
                {n.action} <span aria-hidden="true">›</span>
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Overview() {
  const c = useC13();
  const { data, href, ui } = c.p;
  const o = data.overview;
  const cli = ui.shell.cli;
  return (
    <>
      <div className="c13-top">
        <Tiles tiles={o.countTiles} href={href} />
        <NeedsYou />
      </div>
      <MapSection />
      <div className="c13-grid">
        <Plate head={o.bestNext} id="c13-best" cliLabel={cli}>
          <p className="c13-big">{o.bestNext.line}</p>
          <p>{o.bestNext.saves}</p>
          <p>
            <LinkItem item={o.bestNext.link} href={href} />
          </p>
        </Plate>
        <Plate head={o.nextToStart} id="c13-next" cliLabel={cli}>
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="c13-rows">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <code>{r.job}</code> <Tag tone={r.tone}>{r.status}</Tag>{' '}
                  <span className="c13-dim">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <p>
            <LinkItem item={o.nextToStart.link} href={href} />
          </p>
        </Plate>
        <Plate head={o.routing} id="c13-routing" cliLabel={cli}>
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="c13-sockets-inline">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <span aria-hidden="true" className="c13-socket__hole" />
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <p>
            <LinkItem item={o.routing.link} href={href} />
          </p>
        </Plate>
      </div>
      <Tiles tiles={o.savingsTiles} href={href} />
      <Plate head={o.machines} id="c13-cards" cliLabel={cli}>
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <LinkItem item={o.machines.addLink} href={href} />
          </p>
        ) : (
          <ul className="c13-cards">
            {o.machines.cards.map((m) => (
              <li key={m.machineId} className="c13-card">
                <h3>{m.title}</h3>
                {m.status ? <p className="c13-card__status">{m.status}</p> : null}
                <Bar meter={m.cpu} />
                <Bar meter={m.memory} />
                <p className="c13-dim">{m.running}</p>
                <p>
                  <LinkItem item={m.link} href={href} />
                </p>
              </li>
            ))}
          </ul>
        )}
      </Plate>
      <TimelineSection />
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool

function PoolScreen() {
  const c = useC13();
  const { data, href, ui } = c.p;
  const o = data.pool;
  const cli = ui.shell.cli;
  return (
    <>
      <Tiles tiles={o.tiles} href={href} />
      <MapSection />
      <Plate head={o.queuePlan} id="c13-queue" cliLabel={cli}>
        <p>
          <LinkItem item={o.queuePlan.link} href={href} />
        </p>
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <DataTable
            caption={o.queuePlan.caption}
            hideCaption
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <button
                  type="button"
                  className="c13-linkbtn"
                  onClick={() => c.select(r.id)}
                >
                  {r.job}
                </button>
                <br />
                <small>
                  {r.repository} {r.runId}
                </small>
              </>,
              <>
                {r.why} {r.needsYou ? <Tag tone="warn">{r.needsYou}</Tag> : null}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Plate>
      <div className="c13-grid c13-grid--2">
        <Plate head={o.running} id="c13-running" cliLabel={cli}>
          {o.running.rows.length === 0 ? (
            <p>{o.running.empty}</p>
          ) : (
            <DataTable
              caption={o.running.caption}
              hideCaption
              columns={o.running.columns}
              rowKey={(i) => o.running.rows[i]!.id}
              rows={o.running.rows.map((r) => [
                <Link key="l" to={href('jobs')}>
                  {r.job}
                </Link>,
                r.place,
                <Tag key="s" tone={r.tone}>
                  {r.state}
                </Tag>,
                r.timer,
              ])}
            />
          )}
        </Plate>
        <Plate head={o.routing} id="c13-labels" cliLabel={cli}>
          {o.routing.rows.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <DataTable
              caption={o.routing.caption}
              hideCaption
              columns={o.routing.columns}
              rowKey={(i) => o.routing.rows[i]!.label}
              rows={o.routing.rows.map((r) => [
                <code key="c">{r.label}</code>,
                r.jobs,
                r.runners,
              ])}
            />
          )}
        </Plate>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- machines

function Machines() {
  const c = useC13();
  const { data, href, ui } = c.p;
  const m = data.machinesList;
  const cli = ui.shell.cli;
  const ids = c.small.body.nodes.filter((n) => n.kind === 'machine').map((n) => n.id);
  return (
    <>
      <section className="c13-plate" aria-labelledby="c13-ml-h">
        <h2 id="c13-ml-h" className="c13-plate__title">
          <span aria-hidden="true">▤</span> {ui.graph.nodeKind.machine}
        </h2>
        <PanelList ids={ids} v={c.small} />
      </section>
      <Plate head={m.section} id="c13-machines" cliLabel={cli}>
        <form
          className="c13-find c13-find--wide"
          role="search"
          onSubmit={(e) => e.preventDefault()}
        >
          <label>
            <span className="c13-find__k">{m.search}</span>
            <span className="c13-find__box">
              <span aria-hidden="true">❯</span>
              <input type="search" />
            </span>
          </label>
        </form>
        <Chips label={m.chips.label} chips={m.chips.chips} />
        <p className="c13-dim">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <DataTable
            caption={m.caption}
            hideCaption
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rows={m.rows.map((r) => [
              <Link key="l" to={href('machine')}>
                {r.name}
              </Link>,
              r.system,
              r.pool,
              r.budget,
              r.state,
            ])}
          />
        )}
      </Plate>
      <ul className="c13-cards">
        {m.poolCards.map((cd) => (
          <li key={cd.machineId} className="c13-card">
            <h3>{cd.title}</h3>
            <Bar meter={cd.cpu} />
            <Bar meter={cd.memory} />
            <p>
              <LinkItem item={cd.link} href={href} />
            </p>
          </li>
        ))}
      </ul>
      <p className="c13-actions">
        <LinkItem item={m.primary} href={href} />
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c13-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c13-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="c13-tiles" data-size="small">
          {b.tiles.map((t) => (
            <div key={t.id} className="c13-tile" data-tone={t.tone}>
              <dt>{t.label}</dt>
              <dd className="c13-tile__v">
                <strong>{t.value}</strong>
                {t.unit ? <span className="c13-tile__u"> {t.unit}</span> : null}
              </dd>
              {t.note ? <dd className="c13-tile__n">{t.note}</dd> : null}
            </div>
          ))}
        </dl>
      );
    case 'table':
      return (
        <DataTable
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
    case 'choice':
      return (
        <fieldset className="c13-field">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="c13-check">
              <input type="radio" name={b.label} defaultChecked={o.selected} /> {o.label}
              {o.help ? <small> {o.help}</small> : null}
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <p className="c13-field">
          <label>
            {b.label} <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? ` ${b.unit}` : ''}
          </label>
          {b.help ? <small className="c13-dim"> {b.help}</small> : null}
        </p>
      );
    case 'switch':
      return (
        <p className="c13-field">
          <label className="c13-check">
            <input type="checkbox" defaultChecked={b.on} /> {b.label}
          </label>{' '}
          <span className="c13-dim">{b.text}</span>
        </p>
      );
    case 'check':
      return (
        <p className="c13-field">
          <label className="c13-check">
            <input type="checkbox" defaultChecked={b.checked} /> {b.label}
          </label>
          {b.help ? <small className="c13-dim"> {b.help}</small> : null}
        </p>
      );
    case 'button':
      return (
        <p>
          <button
            type="button"
            className={b.danger ? 'c13-btn c13-btn--danger' : 'c13-btn'}
          >
            {b.label}
          </button>
        </p>
      );
  }
}

function MachineScreen() {
  const c = useC13();
  const { data, ui } = c.p;
  const m = data.machinePage;
  const v = c.small;
  const node = M.nodeOf(v, m.machineId);
  const labels = M.labelsOfMachine(v, m.machineId);
  const st = node?.kind === 'machine' ? stateWord(v, ui, node) : null;
  return (
    <>
      <section className="c13-plate" aria-labelledby="c13-branch-h">
        <h2 id="c13-branch-h" className="c13-plate__title">
          <span aria-hidden="true">▤</span> {ui.graph.pane.youAreHere}
        </h2>
        <PanelList ids={[m.machineId]} v={v} />
        <ul className="c13-sockets-inline" aria-label={ui.graph.nodeKind.label}>
          {labels.map((l) => (
            <li key={l.id}>
              <span aria-hidden="true" className="c13-socket__hole" />
              <code>{l.name}</code>
            </li>
          ))}
        </ul>
        {st ? (
          <p>
            <Tag tone={st.tone === 'ok' ? 'ok' : st.tone === 'warn' ? 'warn' : 'problem'}>
              {st.word}
            </Tag>
          </p>
        ) : null}
      </section>
      <div className="c13-machine">
        <nav className="c13-jump" aria-label={ui.graph.pane.title}>
          <ol>
            {m.sections.map((s) => (
              <li key={s.id}>
                <a href={`#c13-sec-${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="c13-machine__body">
          <p className="c13-actions">
            <button type="button" className="c13-btn">
              {m.stop}
            </button>{' '}
            <span className="c13-dim">{m.hint}</span>
          </p>
          {m.sections.map((s) => (
            <section
              key={s.id}
              id={`c13-sec-${s.id}`}
              className="c13-plate"
              aria-labelledby={`c13-h-${s.id}`}
            >
              <h2 id={`c13-h-${s.id}`} className="c13-plate__title">
                <span aria-hidden="true">▤</span> {s.title}
              </h2>
              {s.blocks.map((b, i) => (
                <BlockView key={`${s.id}-${i}`} b={b} />
              ))}
            </section>
          ))}
          <p className="c13-savebar">
            <span className="c13-dim">{m.saveBar.unsaved}</span>{' '}
            <button type="button" className="c13-btn" disabled>
              {m.saveBar.cancel}
            </button>{' '}
            <button type="button" className="c13-btn c13-btn--primary" disabled>
              {m.saveBar.save}
            </button>
          </p>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

function JobsScreen() {
  const c = useC13();
  const { data, ui } = c.p;
  const j = data.jobsList;
  const cli = ui.shell.cli;
  const job = c.sel && c.small.live.jobs[c.sel] ? c.sel : null;
  return (
    <>
      <section className="c13-plate" aria-labelledby="c13-cord-h">
        <h2 id="c13-cord-h" className="c13-plate__title">
          <span aria-hidden="true">▤</span> {ui.graph.pane.youAreHere}
        </h2>
        <Cord id={job} />
      </section>
      <Plate head={j.section} id="c13-jobs" cliLabel={cli}>
        <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
        <div role="group" aria-label={j.view.label} className="c13-seg c13-seg--wrap">
          {j.view.options.map((o) => (
            <button
              key={o.id}
              type="button"
              className="c13-seg__btn"
              aria-pressed={o.current}
            >
              {o.label}
            </button>
          ))}
        </div>
        <form
          className="c13-find c13-find--wide"
          role="search"
          onSubmit={(e) => e.preventDefault()}
        >
          <label>
            <span className="c13-find__k">{j.search.label}</span>
            <span className="c13-find__box">
              <span aria-hidden="true">❯</span>
              <input type="search" placeholder={j.search.placeholder} />
            </span>
          </label>
        </form>
        <details className="c13-details" open>
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="c13-filters">
            {j.filters.fields.map((f) => (
              <label key={f.id}>
                <span className="c13-find__k">{f.label}</span>
                <select defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </details>
        <p className="c13-dim">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{ui.empty.jobs}</p>
        ) : (
          <DataTable
            caption={j.caption}
            hideCaption
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rows={j.rows.map((r) => [
              <>
                {c.small.idx.byId.has(r.id) ? (
                  <button
                    type="button"
                    className="c13-linkbtn"
                    aria-pressed={c.sel === r.id}
                    onClick={() => c.select(r.id)}
                  >
                    {r.name}
                  </button>
                ) : (
                  <code>{r.name}</code>
                )}
                <br />
                <small className="c13-dim">
                  {r.repository} {r.runId}
                </small>
              </>,
              <Tag key="s" tone={r.tone}>
                {r.status}
              </Tag>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c13-why">
                  <summary>{j.why}</summary>
                  {r.why}
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p className="c13-dim">{j.footer}</p>
      </Plate>
      <p className="c13-actions">
        <button type="button" className="c13-btn">
          {j.export}
        </button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- repositories

function Repositories() {
  const c = useC13();
  const { data, href, ui } = c.p;
  const r = data.repoSetup;
  const cli = ui.shell.cli;
  return (
    <>
      <Tiles tiles={r.tiles} href={href} />
      <RepoPatch />
      <p className="c13-note">
        <span>{r.note.text}</span>{' '}
        <button type="button" className="c13-btn">
          {r.note.action}
        </button>
      </p>
      <div className="c13-grid c13-grid--2">
        {r.groups.map((g) =>
          g.rows.length === 0 && g.id === 'needs-you' ? null : (
            <Plate
              key={g.id}
              head={g.section}
              id={`c13-g-${g.id}`}
              cliLabel={cli}
              tone={g.id === 'needs-you' ? 'warn' : undefined}
            >
              {g.action ? (
                <p>
                  <button
                    type="button"
                    className="c13-btn"
                    disabled
                    title={g.action.locked ?? undefined}
                  >
                    {g.action.label}
                  </button>
                </p>
              ) : null}
              {g.rows.length === 0 ? (
                <p>{g.empty}</p>
              ) : (
                <ul className="c13-ticks">
                  {g.rows.map((row) => (
                    <li key={row.id}>
                      <label className="c13-check">
                        <input type="checkbox" disabled={row.locked !== null} />{' '}
                        {row.name}
                      </label>
                      {row.aside ? <small className="c13-dim"> {row.aside}</small> : null}
                    </li>
                  ))}
                </ul>
              )}
            </Plate>
          ),
        )}
      </div>
      <p className="c13-actions c13-actions--bar">
        <span className="c13-dim">{r.actionBar.selected}</span>{' '}
        <button type="button" className="c13-btn">
          {r.actionBar.add}
        </button>{' '}
        <button
          type="button"
          className="c13-btn c13-btn--primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </p>
      <div className="c13-grid c13-grid--2">
        <Plate head={r.githubApp} id="c13-app" cliLabel={cli}>
          <dl className="c13-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Plate>
        <Plate head={r.switchPane} id="c13-switch" cliLabel={cli}>
          <p>{r.switchPane.text}</p>
          <p>
            <button type="button" className="c13-btn">
              {r.switchPane.button}
            </button>
          </p>
        </Plate>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- suggestions

function Suggestions() {
  const c = useC13();
  const { data, ui } = c.p;
  const s = data.suggestions;
  const cli = ui.shell.cli;
  const v = c.small;
  const repos = [...M.repoNodes(v)].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <section className="c13-plate" aria-labelledby="c13-acts-h">
        <h2 id="c13-acts-h" className="c13-plate__title">
          <span aria-hidden="true">▤</span> {ui.graph.pane.youAreHere}
        </h2>
        <ul className="c13-plugs">
          {repos.map((r) => {
            const mine = s.rows.filter((x) => x.repository === r.name);
            return (
              <li
                key={r.id}
                className="c13-plug"
                data-hit={mine.length > 0 ? 'yes' : 'no'}
              >
                <button
                  type="button"
                  className="c13-linkbtn"
                  aria-pressed={c.sel === r.id}
                  onClick={() => c.select(r.id)}
                >
                  {r.name}
                </button>
                <span className="c13-plug__marks">
                  {mine.length === 0 ? (
                    <span className="c13-dim" aria-hidden="true">
                      ·
                    </span>
                  ) : (
                    mine.map((m) => (
                      <span key={m.id} className="c13-mark">
                        <span aria-hidden="true">▸</span> {m.rank}
                      </span>
                    ))
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      <div role="group" aria-label={s.views.label} className="c13-seg c13-seg--wrap">
        {s.views.options.map((o) => (
          <button
            key={o.id}
            type="button"
            className="c13-seg__btn"
            aria-pressed={o.current}
          >
            {o.label}
          </button>
        ))}
      </div>
      <Chips label={s.projects.label} chips={s.projects.chips} />
      <Plate head={s.section} id="c13-suggest" cliLabel={cli}>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <DataTable
            caption={s.caption}
            hideCaption
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              r.rank,
              <>
                <strong>{r.title}</strong>
                <br />
                <small className="c13-dim">
                  {r.fixLabel} {r.fix}
                </small>
              </>,
              r.sure,
              r.saves,
              r.who,
            ])}
          />
        )}
      </Plate>
      <p className="c13-actions">
        <button type="button" className="c13-btn c13-btn--primary">
          {s.primary}
        </button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

const STEP_GLYPH = { done: '✓', active: '▶', later: '○', failed: '✕' } as const;

function AddMachine() {
  const c = useC13();
  const { data, ui, wizardState, wizardHref } = c.p;
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const [system, setSystem] = useState<string>('linux');
  const [how, setHow] = useState<string>('copy');
  const v = c.small;
  const running = st.id === 'running';
  const systems = M.nodesOf(v, 'system');
  const target = systems.find((s) => s.os === system) ?? systems[0];
  const ghost =
    st.id === 'failed' ? '✕' : st.id === 'done' ? '✓' : st.id === 'running' ? '◔' : '○';
  const showForm = st.current <= 1 || st.current === 3;
  return (
    <>
      <nav aria-label={w2.stateLabel}>
        <ul className="c13-seg c13-seg--wrap">
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                className="c13-seg__btn"
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="c13-wiz">
        <section className="c13-plate" aria-labelledby="c13-steps-h">
          <h2 id="c13-steps-h" className="c13-plate__title">
            <span aria-hidden="true">▤</span> {w2.steps}
          </h2>
          <ol className="c13-steps">
            {w.steps.map((s, i) => {
              const state =
                i < st.current
                  ? 'done'
                  : i === st.current
                    ? st.id === 'failed'
                      ? 'failed'
                      : 'active'
                    : 'later';
              return (
                <li
                  key={s.id}
                  data-state={state}
                  aria-current={i === st.current ? 'step' : undefined}
                >
                  <span className="c13-steps__g" aria-hidden="true">
                    {STEP_GLYPH[state]}
                  </span>
                  <span>
                    <strong>{s.name}</strong>
                    <small>{s.line}</small>
                  </span>
                </li>
              );
            })}
          </ol>
        </section>
        <section className="c13-plate" aria-labelledby="c13-join-h">
          <h2 id="c13-join-h" className="c13-plate__title">
            <span aria-hidden="true">▤</span> {ui.graph.pane.youAreHere}
          </h2>
          <pre className="c13-jointree" aria-label={ui.graph.supply}>
            {`${v.body.nodes.find((n) => n.kind === 'pool')?.name ?? ''}\n`}
            {systems.map((s, i) => {
              const last = i === systems.length - 1;
              const kids = M.nodesOf(v, 'machine').filter((m) => m.parent === s.id);
              const hit = s.id === target?.id;
              return (
                <span key={s.id}>
                  {last ? '└─ ' : '├─ '}
                  {s.name}
                  {'\n'}
                  {kids.map((m, k) => (
                    <span key={m.id}>
                      {last ? '   ' : '│  '}
                      {k === kids.length - 1 && !hit ? '└─ ' : '├─ '}
                      {m.name}
                      {'\n'}
                    </span>
                  ))}
                  {hit ? (
                    <span className="c13-jointree__new" data-state={st.id}>
                      {last ? '   ' : '│  '}└─ {ghost} {ui.graph.nodeKind.machine} ·{' '}
                      {st.progress.map((q) => `${STEP_GLYPH[q.status]}`).join(' ')}
                      {'\n'}
                    </span>
                  ) : null}
                </span>
              );
            })}
          </pre>
          <ul className="c13-progress" aria-label={w2.live}>
            {st.progress.map((q) => (
              <li key={q.name} data-state={q.status}>
                <span aria-hidden="true">{STEP_GLYPH[q.status]}</span> {q.name}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p className="c13-lead">{st.line}</p>
      {showForm ? (
        <div className="c13-grid c13-grid--2">
          <fieldset className="c13-field" disabled={running}>
            <legend>{w2.system}</legend>
            {w.systems.map((s) => (
              <label key={s.id} className="c13-check">
                <input
                  type="radio"
                  name="c13-system"
                  checked={system === s.id}
                  onChange={() => setSystem(s.id)}
                />{' '}
                {s.label}
              </label>
            ))}
          </fieldset>
          <fieldset className="c13-field" disabled={running}>
            <legend>{w2.how}</legend>
            {w.methods.map((m) => (
              <label key={m.id} className="c13-check">
                <input
                  type="radio"
                  name="c13-how"
                  checked={how === m.id}
                  onChange={() => setHow(m.id)}
                />{' '}
                {m.label}
              </label>
            ))}
          </fieldset>
        </div>
      ) : null}
      {showForm ? (
        <section className="c13-plate" aria-labelledby="c13-cmd-h">
          <h2 id="c13-cmd-h" className="c13-plate__title">
            <span aria-hidden="true">▤</span> {w2.command}
          </h2>
          <pre className="c13-pre">
            {w.joinCommand[system as keyof typeof w.joinCommand] ?? w.joinCommand.linux}
          </pre>
          <p>
            {w2.oneTimeCode}: <code>{w.oneTimeCode}</code>.{' '}
            <span className="c13-dim">{w.codeLine}</span>
          </p>
        </section>
      ) : null}
      <p className="c13-actions">
        <button
          type="button"
          className="c13-btn c13-btn--primary"
          disabled={running}
          aria-busy={running}
        >
          {running ? <span aria-hidden="true">◔ </span> : null}
          {st.primary}
        </button>{' '}
        {st.stop ? (
          <button type="button" className="c13-btn c13-btn--danger">
            {st.stop}
          </button>
        ) : null}
      </p>
    </>
  );
}

export const BODIES = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: Repositories,
  suggestions: Suggestions,
  'add-machine': AddMachine,
} as const;

export { Cli };
