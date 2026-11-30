// The eight screens of the plain baseline. Each stands for one real page and shows every section of it, in the
// real order, from the page data of data.ts. A concept agent reads this file as the reference and never edits it.
import { Link } from 'react-router-dom';
import type { Block, Timeline, TimelineSpan, WizardState } from '../data.ts';
import type { ConceptProps } from '../screens.ts';
import { Ux } from './Ux.tsx';
import { GraphReference } from './GraphReference.tsx';
import { OverviewBoard, PoolViews, RunBody, RunnerBody } from './PartsBaseline.tsx';
import { Bar, Chips, PageLinkItem, Section, Status, Table, Tiles } from './parts.tsx';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

const sh = (p: P) => p.ui.shell;

// ---------------------------------------------------------------------------------------------- chart

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="cn-bl-span"
      data-kind={s.kind}
      data-state={s.state}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pct(s.start, t),
          '--len': pct(Math.max(end - s.start, 2), t),
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span> {s.label}
    </span>
  );
}

/** The slot chart in plain form: a track per slot, a now line, and the same rows as a table. */
function TimelineView({ t, cliLabel }: { t: Timeline; cliLabel: string }) {
  return (
    <Section head={t.section} id="bl-timeline" cliLabel={cliLabel}>
      <div className="cn-bl-chart" role="img" aria-label={t.label}>
        <div className="cn-bl-chart__axis">
          {t.ticks.map((x) => (
            <span
              key={x.minute}
              style={{ '--at': pct(x.minute, t) } as React.CSSProperties}
            >
              {x.label}
            </span>
          ))}
          <span
            className="cn-bl-chart__now"
            style={{ '--at': pct(t.nowMinute, t) } as React.CSSProperties}
          >
            {t.nowLabel}
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="cn-bl-chart__machine">
            <h3>{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="cn-bl-chart__row">
                <span className="cn-bl-chart__label">{slot.label}</span>
                <span className="cn-bl-chart__track">
                  {slot.spans.map((s) => (
                    <Span key={s.id} s={s} t={t} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p>
        {t.legendTitle}:{' '}
        {t.legend.map((l) => (
          <span key={l.state}>
            {l.glyph} {l.word}{' '}
          </span>
        ))}
      </p>
      <p>{t.hint}</p>
      <details>
        <summary>{t.showAsTable}</summary>
        <Table
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Section>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function Overview(p: P) {
  const o = p.data.overview;
  const cli = sh(p).cli;
  return (
    <>
      <Tiles tiles={o.countTiles} href={p.href} />
      <Tiles tiles={o.savingsTiles} href={p.href} />
      <Section head={o.bestNext} id="bl-best" cliLabel={cli}>
        <p>
          <strong>{o.bestNext.line}</strong>
        </p>
        <p>{o.bestNext.saves}</p>
        <p>
          <PageLinkItem item={o.bestNext.link} href={p.href} />
        </p>
      </Section>
      <Section head={o.machines} id="bl-machines" cliLabel={cli}>
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <PageLinkItem item={o.machines.addLink} href={p.href} />
          </p>
        ) : (
          <ul className="cn-bl-cards">
            {o.machines.cards.map((c) => (
              <li key={c.machineId}>
                <h3>{c.title}</h3>
                {c.status ? <p>{c.status}</p> : null}
                <Bar meter={c.cpu} />
                <Bar meter={c.memory} />
                <p>{c.running}</p>
                <p>
                  <PageLinkItem item={c.link} href={p.href} />
                </p>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section head={o.nextToStart} id="bl-next" cliLabel={cli}>
        {o.nextToStart.rows.length === 0 ? (
          <p>{o.nextToStart.empty}</p>
        ) : (
          <ul>
            {o.nextToStart.rows.map((r) => (
              <li key={r.id}>
                <code>{r.job}</code> <Status tone={r.tone}>{r.status}</Status> {r.when}
              </li>
            ))}
          </ul>
        )}
        <p>
          <PageLinkItem item={o.nextToStart.link} href={p.href} />
        </p>
      </Section>
      <Section head={o.routing} id="bl-routing" cliLabel={cli}>
        {o.routing.labels.length === 0 ? (
          <p>{o.routing.empty}</p>
        ) : (
          <ul className="cn-bl-inline">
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
      </Section>
      <TimelineView t={o.timeline} cliLabel={cli} />
      <OverviewBoard data={p.data} ui={p.ui} href={p.href} />
      <GraphReference graph={p.data.graph} ui={p.ui} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------- setup > machines

function Machines(p: P) {
  const m = p.data.machinesList;
  const cli = sh(p).cli;
  return (
    <>
      <Section head={m.section} id="bl-machines" cliLabel={cli}>
        <p>
          <label>
            {m.search} <input type="search" />
          </label>
        </p>
        <Chips label={m.chips.label} chips={m.chips.chips} cliLabel={cli} />
        <p>{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Table
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rows={m.rows.map((r) => [
              <Link key="l" to={p.href('machine')}>
                {r.name}
              </Link>,
              r.system,
              <div key="p" className="cn-bl-poolsize">
                <Bar meter={r.poolCpu} />
                <Bar meter={r.poolMemory} />
              </div>,
              r.budget,
              r.state,
              <PageLinkItem key="a" item={r.action} href={p.href} />,
            ])}
          />
        )}
      </Section>
      <p>
        <PageLinkItem item={m.primary} href={p.href} />
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="cn-bl-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="cn-bl-tiles">
          {b.tiles.map((t) => (
            <div key={t.id}>
              <dt>{t.label}</dt>
              <dd>
                <strong>{t.value}</strong>
                {t.unit}
              </dd>
              <dd>{t.note}</dd>
            </div>
          ))}
        </dl>
      );
    case 'table':
      return (
        <Table
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
    case 'choice':
      return (
        <fieldset>
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label}>
              <input type="radio" name={b.label} defaultChecked={o.selected} /> {o.label}
              {o.help ? <small> {o.help}</small> : null}
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <p>
          <label>
            {b.label} <input type="text" defaultValue={b.value} size={6} />
            {b.unit}
          </label>
          {b.help ? <small> {b.help}</small> : null}
        </p>
      );
    case 'switch':
      return (
        <p>
          <label>
            <input type="checkbox" defaultChecked={b.on} /> {b.label}
          </label>{' '}
          {b.text}
        </p>
      );
    case 'check':
      return (
        <p>
          <label>
            <input type="checkbox" defaultChecked={b.checked} /> {b.label}
          </label>
          {b.help ? <small> {b.help}</small> : null}
        </p>
      );
    case 'button':
      return (
        <p>
          <button type="button" data-danger={b.danger}>
            {b.label}
          </button>
        </p>
      );
  }
}

function MachineScreen(p: P) {
  const m = p.data.machinePage;
  return (
    <>
      <p>
        <button type="button">{m.stop}</button> {m.hint}
      </p>
      {m.sections.map((s) => (
        <section key={s.id} aria-labelledby={`bl-${s.id}`}>
          <h2 id={`bl-${s.id}`}>{s.title}</h2>
          {s.blocks.map((b, i) => (
            <BlockView key={`${s.id}-${i}`} b={b} />
          ))}
        </section>
      ))}
      <p>
        {m.saveBar.unsaved}{' '}
        <button type="button" disabled>
          {m.saveBar.cancel}
        </button>{' '}
        <button type="button" disabled>
          {m.saveBar.save}
        </button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool > overview

function PoolScreen(p: P) {
  const o = p.data.pool;
  const cli = sh(p).cli;
  return (
    <>
      <Tiles tiles={o.tiles} href={p.href} />
      <Section head={o.machines} id="bl-machines-now" cliLabel={cli}>
        {o.machines.rows.length === 0 ? (
          <p>{o.machines.empty}</p>
        ) : (
          <Table
            caption={o.machines.caption}
            columns={o.machines.columns}
            rowKey={(i) => o.machines.rows[i]!.id}
            rows={o.machines.rows.map((r) => [
              <Link key="l" to={p.href('machine')}>
                {r.name}
              </Link>,
              r.state,
              r.slots,
              <>
                {r.now} {r.why}
              </>,
            ])}
          />
        )}
      </Section>
      <Section head={o.queuePlan} id="bl-queue" cliLabel={cli}>
        <p>
          <PageLinkItem item={o.queuePlan.link} href={p.href} />
        </p>
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Table
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <code>{r.job}</code> {r.repository} {r.runId}
              </>,
              <>
                {r.why} {r.needsYou ? <Status tone="warn">{r.needsYou}</Status> : null}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Section>
      <Section head={o.running} id="bl-running" cliLabel={cli}>
        {o.running.rows.length === 0 ? (
          <p>{o.running.empty}</p>
        ) : (
          <Table
            caption={o.running.caption}
            columns={o.running.columns}
            rowKey={(i) => o.running.rows[i]!.id}
            rows={o.running.rows.map((r) => [
              <Link key="l" to={p.href('jobs')}>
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
      </Section>
      <Section head={o.routing} id="bl-labels" cliLabel={cli}>
        {o.routing.rows.length === 0 ? (
          <p>{o.routing.empty}</p>
        ) : (
          <Table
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
      </Section>
      <PoolViews data={p.data} ui={p.ui} href={p.href} />
      <GraphReference graph={p.data.graph} ui={p.ui} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool > jobs

function JobsScreen(p: P) {
  const j = p.data.jobsList;
  const cli = sh(p).cli;
  return (
    <>
      <Section head={j.section} id="bl-jobs" cliLabel={cli}>
        <Chips label={j.stateChips.label} chips={j.stateChips.chips} cliLabel={cli} />
        <div role="group" aria-label={j.view.label} className="cn-bl-inline">
          {j.view.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <p>
          <label>
            {j.search.label}{' '}
            <input type="search" placeholder={j.search.placeholder} size={36} />
          </label>
        </p>
        <details open>
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="cn-bl-inline">
            {j.filters.fields.map((f) => (
              <label key={f.id}>
                {f.label}{' '}
                <select defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </details>
        <p>{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{p.ui.empty.jobs}</p>
        ) : (
          <Table
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rows={j.rows.map((r) => [
              <>
                <code>{r.name}</code>
                <br />
                <small>
                  {r.repository} {r.runId}
                </small>
              </>,
              <Status key="s" tone={r.tone}>
                {r.status}
              </Status>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w">
                  <summary>{j.why}</summary>
                  {r.why}
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p>{j.footer}</p>
      </Section>
      <p>
        <button type="button">{j.export}</button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

function RepositoriesScreen(p: P) {
  const r = p.data.repoSetup;
  const cli = sh(p).cli;
  return (
    <>
      <Tiles tiles={r.tiles} href={p.href} />
      <p>
        {r.note.text} <button type="button">{r.note.action}</button>
      </p>
      {r.groups.map((g) =>
        g.rows.length === 0 && g.id === 'needs-you' ? null : (
          <Section key={g.id} head={g.section} id={`bl-${g.id}`} cliLabel={cli}>
            {g.action ? (
              <p>
                <button type="button" disabled title={g.action.locked ?? undefined}>
                  {g.action.label}
                </button>
              </p>
            ) : null}
            {g.rows.length === 0 ? (
              <p>{g.empty}</p>
            ) : (
              <ul className="cn-bl-ticks">
                {g.rows.map((row) => (
                  <li key={row.id}>
                    <label>
                      <input type="checkbox" disabled={row.locked !== null} /> {row.name}
                    </label>{' '}
                    {row.aside ? <small>{row.aside}</small> : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ),
      )}
      <p>
        {r.actionBar.selected} <button type="button">{r.actionBar.add}</button>{' '}
        <button type="button" disabled title={r.actionBar.locked}>
          {r.actionBar.primary}
        </button>
      </p>
      <Section head={r.githubApp} id="bl-app" cliLabel={cli}>
        <dl className="cn-bl-facts">
          {r.githubApp.facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section head={r.switchPane} id="bl-switch" cliLabel={cli}>
        <p>{r.switchPane.text}</p>
        <p>
          <button type="button">{r.switchPane.button}</button>
        </p>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

function SuggestionsScreen(p: P) {
  const s = p.data.suggestions;
  const cli = sh(p).cli;
  return (
    <>
      <div role="group" aria-label={s.views.label} className="cn-bl-inline">
        {s.views.options.map((o) => (
          <button key={o.id} type="button" aria-pressed={o.current}>
            {o.label}
          </button>
        ))}
      </div>
      <Chips label={s.projects.label} chips={s.projects.chips} cliLabel={cli} />
      <Section head={s.section} id="bl-suggestions" cliLabel={cli}>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Table
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              r.rank,
              <>
                <strong>{r.title}</strong>
                <br />
                <small>
                  {r.fixLabel} {r.fix}
                </small>
              </>,
              r.sure,
              r.saves,
              r.who,
            ])}
          />
        )}
      </Section>
      <p>
        <button type="button">{s.primary}</button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

function AddMachine({ data, wizardState, wizardHref, ui }: P) {
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  return (
    <>
      <nav aria-label={w2.stateLabel}>
        <ul className="cn-bl-inline">
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <section aria-labelledby="bl-steps">
        <h2 id="bl-steps">{w2.steps}</h2>
        <ol>
          {w.steps.map((s, i) => (
            <li key={s.id} aria-current={i === st.current ? 'step' : undefined}>
              <strong>{s.name}</strong>: {s.line}
            </li>
          ))}
        </ol>
      </section>
      <p>{st.line}</p>
      {st.current <= 1 || st.current === 3 ? (
        <>
          <fieldset>
            <legend>{w2.system}</legend>
            {w.systems.map((s, i) => (
              <label key={s.id}>
                <input type="radio" name="bl-system" defaultChecked={i === 0} /> {s.label}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>{w2.how}</legend>
            {w.methods.map((m, i) => (
              <label key={m.id}>
                <input type="radio" name="bl-how" defaultChecked={i === 0} /> {m.label}
              </label>
            ))}
          </fieldset>
          <h2>{w2.command}</h2>
          <pre>{w.joinCommand.linux}</pre>
          <p>
            {w2.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
          </p>
        </>
      ) : null}
      <h2>{w2.live}</h2>
      <ol>
        {st.progress.map((q) => (
          <li key={q.name}>
            {q.name}: {q.status}
          </li>
        ))}
      </ol>
      <p>
        <button type="button" disabled={st.id === 'running'}>
          {st.primary}
        </button>{' '}
        {st.stop ? <button type="button">{st.stop}</button> : null}
      </p>
    </>
  );
}

export const SCREEN_BODIES = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
  ux: Ux,
  run: RunBody,
  runner: RunnerBody,
} as const;
