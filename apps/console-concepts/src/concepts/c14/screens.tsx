// Orbit screens (c14): the eight pages. Overview and Pool lead with the map; every other page shows the local piece
// of the map for its subject (a machine's own orbit, repositories to labels to runners, the repositories a change
// would act on, the machine that is joining). The sections, labels and sentences are the real page's.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Timeline, TimelineSpan, WizardState } from '../../data.ts';
import type { ConceptProps, GateId, GraphClock } from '../../screens.ts';
import { OrbitMap } from './OrbitMap.tsx';
import type { Ghost } from './OrbitMap.tsx';
import { Workspace } from './Workspace.tsx';
import {
  BlockView,
  Bar,
  Chips,
  PageLinkItem,
  Section,
  Status,
  Table,
  Tiles,
  TONE_GLYPH,
} from './parts.tsx';
import { Branch, MachineScope, RepoRoute } from './Scope.tsx';
import { orbit } from './store.ts';
import { GateStrip, blocks } from './views.tsx';

interface Args {
  props: ConceptProps;
  clock: GraphClock;
}

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}`;

/** Slots of a machine as cells: ■ held, □ free. */
function Cells({ props, clock, machine }: Args & { machine: string }) {
  const slots = props.graph.nodes.filter(
    (n) => n.kind === 'slot' && n.parent === machine,
  );
  if (slots.length === 0) return null;
  return (
    <span className="c14-cells" aria-hidden="true">
      {slots.map((s) => (clock.live.slots[s.id] ? '■' : '□')).join('')}
    </span>
  );
}

/** How far a waiting job got through the seven gates: ▰ passed, ▱ not reached. */
function Reach({ gate, label }: { gate: GateId | null; label: string }) {
  if (!gate) return null;
  return (
    <span className="c14-reach" title={label}>
      <span aria-hidden="true">
        {'▰'.repeat(gate - 1)}
        <b>▣</b>
        {'▱'.repeat(7 - gate)}
      </span>
    </span>
  );
}

function ShowOnMap({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className="c14-link"
      onClick={() => {
        orbit.select(id);
        document.querySelector('.c14-ws')?.scrollIntoView({ block: 'start' });
      }}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function TimelineView({ t, cliLabel }: { t: Timeline; cliLabel: string }) {
  const span = (s: TimelineSpan) => {
    const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
    return (
      <span
        key={s.id}
        className="c14-span"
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
  };
  return (
    <Section head={t.section} id="c14-timeline" cliLabel={cliLabel}>
      <div className="c14-chart" role="img" aria-label={t.label}>
        <div className="c14-chart__axis" aria-hidden="true">
          {t.ticks.map((x) => (
            <span
              key={x.minute}
              style={{ '--at': pct(x.minute, t) } as React.CSSProperties}
            >
              {x.label}
            </span>
          ))}
          <span
            className="c14-chart__now"
            style={{ '--at': pct(t.nowMinute, t) } as React.CSSProperties}
          >
            {t.nowLabel}
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="c14-chart__machine">
            <h3>{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="c14-chart__row">
                <span className="c14-chart__label">{slot.label}</span>
                <span className="c14-chart__track">{slot.spans.map(span)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="c14-legend">
        <b>{t.legendTitle}</b>{' '}
        {t.legend.map((l) => (
          <span key={l.state}>
            {l.glyph} {l.word}
          </span>
        ))}
      </p>
      <p className="c14-hint">{t.hint}</p>
      <details className="c14-details">
        <summary>{t.showAsTable}</summary>
        <Table
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]?.id ?? String(i)}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Section>
  );
}

function Overview({ props, clock }: Args) {
  const { data, ui, href } = props;
  const o = data.overview;
  const cli = ui.shell.cli;
  return (
    <>
      <div className="c14-readout">
        <Tiles tiles={o.countTiles} href={href} />
        <Tiles tiles={o.savingsTiles} href={href} />
      </div>
      <Workspace props={props} clock={clock} />
      <div className="c14-grid">
        <Section head={o.bestNext} id="c14-best" cliLabel={cli}>
          <p className="c14-lead">{o.bestNext.line}</p>
          <p>{o.bestNext.saves}</p>
          <PageLinkItem item={o.bestNext.link} href={href} />
        </Section>
        <Section head={o.nextToStart} id="c14-next" cliLabel={cli}>
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="c14-list">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <ShowOnMap id={r.id}>{r.job}</ShowOnMap>{' '}
                  <Status tone={r.tone}>{r.status}</Status>{' '}
                  <span className="c14-dim">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <PageLinkItem item={o.nextToStart.link} href={href} />
        </Section>
        <Section head={o.routing} id="c14-routing" cliLabel={cli}>
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="c14-inline">
              {o.routing.labels.map((l) => {
                const loose = props.graph.nodes.some(
                  (n) => n.kind === 'label' && n.name === l && n.carriedBy === 0,
                );
                return (
                  <li key={l} data-tone={loose ? 'problem' : undefined}>
                    <code>
                      {loose ? '⊘ ' : ''}
                      {l}
                    </code>
                  </li>
                );
              })}
            </ul>
          )}
          <PageLinkItem item={o.routing.link} href={href} />
        </Section>
      </div>
      <Section head={o.machines} id="c14-machines" cliLabel={cli}>
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <PageLinkItem item={o.machines.addLink} href={href} />
          </p>
        ) : (
          <ul className="c14-cards">
            {o.machines.cards.map((c) => (
              <li key={c.machineId} className="c14-card">
                <h3>
                  <button
                    type="button"
                    className="c14-link"
                    onClick={() => {
                      orbit.select(c.machineId);
                      document
                        .querySelector('.c14-ws')
                        ?.scrollIntoView({ block: 'start' });
                    }}
                  >
                    {c.title}
                  </button>
                </h3>
                {c.status ? <Status tone="warn">{c.status}</Status> : null}
                <Bar meter={c.cpu} />
                <Bar meter={c.memory} />
                <p className="c14-dim">
                  <Cells props={props} clock={clock} machine={c.machineId} /> {c.running}
                </p>
                <PageLinkItem item={c.link} href={href} />
              </li>
            ))}
          </ul>
        )}
      </Section>
      <TimelineView t={o.timeline} cliLabel={cli} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------- setup > machines

function Machines({ props, clock }: Args) {
  const { data, ui, href } = props;
  const m = data.machinesList;
  const cli = ui.shell.cli;
  const [hot, setHot] = useState<string | null>(null);
  return (
    <div className="c14-split">
      <div>
        <Section head={m.section} id="c14-machines" cliLabel={cli}>
          <label className="c14-search">
            <span>{m.search}</span>
            <input type="search" />
          </label>
          <Chips label={m.chips.label} chips={m.chips.chips} cliLabel={cli} />
          <p className="c14-hint">{m.countText}</p>
          {m.rows.length === 0 ? (
            <p>{m.empty}</p>
          ) : (
            <Table
              caption={m.caption}
              columns={m.columns}
              rowKey={(i) => m.rows[i]?.id ?? String(i)}
              rowProps={(i) => ({
                onMouseEnter: () => setHot(m.rows[i]?.id ?? null),
                onFocus: () => setHot(m.rows[i]?.id ?? null),
              })}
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
        </Section>
        <ul className="c14-cards">
          {m.poolCards.map((c) => (
            <li key={c.machineId} className="c14-card">
              <h3>{c.title}</h3>
              <Bar meter={c.cpu} />
              <Bar meter={c.memory} />
              <p className="c14-dim">
                <Cells props={props} clock={clock} machine={c.machineId} />
              </p>
              <PageLinkItem item={c.link} href={href} />
            </li>
          ))}
        </ul>
        <p>
          <PageLinkItem
            item={m.primary}
            href={href}
            className="c14-btn c14-btn--primary"
          />
        </p>
      </div>
      <div className="c14-local" aria-label={ui.graph.pane.youAreHere}>
        <OrbitMap
          ui={ui}
          graph={props.graph}
          live={clock.live}
          fresh={clock.fresh}
          sel={hot}
          onSelect={setHot}
          gate={null}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function MachineScreen({ props, clock }: Args) {
  const { data, ui } = props;
  const m = data.machinePage;
  return (
    <>
      <p className="c14-stopbar">
        <button type="button" className="c14-btn">
          {m.stop}
        </button>
        <span className="c14-hint">{m.hint}</span>
      </p>
      <div className="c14-split c14-split--machine">
        <aside className="c14-side" aria-label={ui.graph.pane.youAreHere}>
          <MachineScope
            ui={ui}
            graph={props.graph}
            live={clock.live}
            machine={m.machineId}
            onPick={orbit.select}
          />
          <Branch ui={ui} graph={props.graph} live={clock.live} machine={m.machineId} />
          <nav className="c14-jump" aria-label={ui.shell.youAreHere}>
            <ol>
              {m.sections.map((s, i) => (
                <li key={s.id}>
                  <a href={`#c14-${s.id}`}>
                    <span aria-hidden="true">{i + 1}</span> {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
        <div className="c14-sections">
          {m.sections.map((s) => (
            <section key={s.id} className="c14-sec" aria-labelledby={`c14-${s.id}`}>
              <h2 id={`c14-${s.id}`} tabIndex={-1}>
                {s.title}
              </h2>
              {s.blocks.map((b, i) => (
                <BlockView key={`${s.id}-${i}`} b={b} />
              ))}
            </section>
          ))}
        </div>
      </div>
      <p className="c14-savebar">
        <span>{m.saveBar.unsaved}</span>
        <button type="button" className="c14-btn" disabled>
          {m.saveBar.cancel}
        </button>
        <button type="button" className="c14-btn c14-btn--primary" disabled>
          {m.saveBar.save}
        </button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool > overview

function PoolScreen({ props, clock }: Args) {
  const { data, ui, href } = props;
  const o = data.pool;
  const cli = ui.shell.cli;
  const live = clock.live;
  return (
    <>
      <div className="c14-readout">
        <Tiles tiles={o.tiles} href={href} />
      </div>
      <Workspace props={props} clock={clock} />
      <Section
        head={o.queuePlan}
        id="c14-queue"
        cliLabel={cli}
        aside={<PageLinkItem item={o.queuePlan.link} href={href} />}
      >
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Table
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]?.id ?? String(i)}
            rowProps={(i) => ({
              'data-need': o.queuePlan.rows[i]?.needsYou ? 'true' : undefined,
            })}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <ShowOnMap id={r.id}>{r.job}</ShowOnMap>
                <br />
                <small className="c14-dim">
                  {r.repository} {r.runId}
                </small>
              </>,
              <>
                {r.needsYou ? <Status tone="warn">{r.needsYou}</Status> : null} {r.why}
                <br />
                <Reach gate={live.jobs[r.id]?.gate ?? null} label={ui.graph.gatesTitle} />
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Section>
      <Section head={o.running} id="c14-running" cliLabel={cli}>
        {o.running.rows.length === 0 ? (
          <p>{o.running.empty}</p>
        ) : (
          <Table
            caption={o.running.caption}
            columns={o.running.columns}
            rowKey={(i) => o.running.rows[i]?.id ?? String(i)}
            rows={o.running.rows.map((r) => [
              <Link key="l" to={href('jobs')}>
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
      <Section head={o.routing} id="c14-labels" cliLabel={cli}>
        {o.routing.rows.length === 0 ? (
          <p>{o.routing.empty}</p>
        ) : (
          <Table
            caption={o.routing.caption}
            columns={o.routing.columns}
            rowKey={(i) => o.routing.rows[i]?.label ?? String(i)}
            rows={o.routing.rows.map((r) => [
              <code key="c">{r.label}</code>,
              r.jobs,
              r.runners,
            ])}
          />
        )}
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool > jobs

function JobsScreen({ props, clock }: Args) {
  const { data, ui } = props;
  const j = data.jobsList;
  const cli = ui.shell.cli;
  const live = clock.live;
  return (
    <>
      <GateStrip
        ui={ui}
        graph={props.graph}
        live={live}
        gate={null}
        onGate={() => undefined}
      />
      <Section head={j.section} id="c14-jobs" cliLabel={cli}>
        <Chips label={j.stateChips.label} chips={j.stateChips.chips} cliLabel={cli} />
        <div className="c14-seg" role="group" aria-label={j.view.label}>
          {j.view.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <label className="c14-search">
          <span>{j.search.label}</span>
          <input type="search" placeholder={j.search.placeholder} />
        </label>
        <details className="c14-details" open>
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="c14-filters">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c14-field">
                <span>{f.label}</span>
                <select defaultValue={f.value}>
                  {f.options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </details>
        <p className="c14-hint">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{ui.empty.jobs}</p>
        ) : (
          <Table
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]?.id ?? String(i)}
            rows={j.rows.map((r) => [
              <>
                <code>{r.name}</code>
                <br />
                <small className="c14-dim">
                  {r.repository} {r.runId}
                </small>
              </>,
              <>
                <Status tone={r.tone}>{r.status}</Status>
                <br />
                <Reach gate={live.jobs[r.id]?.gate ?? null} label={ui.graph.gatesTitle} />
              </>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c14-details">
                  <summary>{j.why}</summary>
                  {r.why}
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p className="c14-hint">{j.footer}</p>
      </Section>
      <p>
        <button type="button" className="c14-btn">
          {j.export}
        </button>
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

function RepositoriesScreen({ props, clock }: Args) {
  const { data, ui, href } = props;
  const r = data.repoSetup;
  const cli = ui.shell.cli;
  const g = ui.graph;
  return (
    <>
      <div className="c14-readout">
        <Tiles tiles={r.tiles} href={href} />
      </div>
      <section className="c14-sec" aria-labelledby="c14-route">
        <h2 id="c14-route">
          {g.nodeKind.repository} → {g.nodeKind.label} → {g.nodeKind.runner}
        </h2>
        <RepoRoute ui={ui} graph={props.graph} live={clock.live} />
      </section>
      <p className="c14-note">
        <span>{r.note.text}</span>
        <button type="button" className="c14-btn">
          {r.note.action}
        </button>
      </p>
      <div className="c14-grid">
        {r.groups.map((grp) =>
          grp.rows.length === 0 && grp.id === 'needs-you' ? null : (
            <Section key={grp.id} head={grp.section} id={`c14-${grp.id}`} cliLabel={cli}>
              {grp.action ? (
                <p>
                  <button
                    type="button"
                    className="c14-btn"
                    disabled
                    title={grp.action.locked ?? undefined}
                  >
                    {grp.action.label}
                  </button>
                </p>
              ) : null}
              {grp.rows.length === 0 ? (
                <p>{grp.empty}</p>
              ) : (
                <ul className="c14-ticks">
                  {grp.rows.map((row) => {
                    const node = props.graph.nodes.find(
                      (n) => n.kind === 'repository' && n.name === row.name,
                    );
                    return (
                      <li key={row.id}>
                        <label className="c14-check">
                          <input type="checkbox" disabled={row.locked !== null} />{' '}
                          <span>{row.name}</span>
                          {row.aside ? <small>{row.aside}</small> : null}
                        </label>
                        {node ? (
                          <ShowOnMap id={node.id}>{ui.graph.view.map}</ShowOnMap>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </Section>
          ),
        )}
      </div>
      <p className="c14-actionbar">
        <span>{r.actionBar.selected}</span>
        <button type="button" className="c14-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c14-btn c14-btn--primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </p>
      <div className="c14-grid">
        <Section head={r.githubApp} id="c14-app" cliLabel={cli}>
          <dl className="c14-facts c14-facts--wide">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section head={r.switchPane} id="c14-switch" cliLabel={cli}>
          <p>{r.switchPane.text}</p>
          <p>
            <button type="button" className="c14-btn">
              {r.switchPane.button}
            </button>
          </p>
        </Section>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

function SuggestionsScreen({ props, clock }: Args) {
  const { data, ui } = props;
  const s = data.suggestions;
  const cli = ui.shell.cli;
  const [lit, setLit] = useState<string | null>(null);
  const repoId = (name: string) =>
    props.graph.nodes.find((n) => n.kind === 'repository' && n.name === name)?.id ?? null;
  const marks = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of s.rows) {
      const id = repoId(r.repository);
      if (id) m.set(id, m.has(id) ? `${m.get(id)}·${r.rank}` : String(r.rank));
    }
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.rows, props.graph]);
  return (
    <div className="c14-split">
      <div>
        <div className="c14-seg" role="group" aria-label={s.views.label}>
          {s.views.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <Chips label={s.projects.label} chips={s.projects.chips} cliLabel={cli} />
        <Section head={s.section} id="c14-suggestions" cliLabel={cli}>
          {s.rows.length === 0 ? (
            <p>{s.empty}</p>
          ) : (
            <Table
              caption={s.caption}
              columns={s.columns}
              rowKey={(i) => s.rows[i]?.id ?? String(i)}
              rowProps={(i) => ({
                tabIndex: 0,
                onMouseEnter: () => setLit(repoId(s.rows[i]?.repository ?? '')),
                onFocus: () => setLit(repoId(s.rows[i]?.repository ?? '')),
                'data-lit':
                  lit !== null && lit === repoId(s.rows[i]?.repository ?? '')
                    ? 'true'
                    : undefined,
              })}
              rows={s.rows.map((r) => [
                r.rank,
                <>
                  <b>{r.title}</b>
                  <br />
                  <small className="c14-dim">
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
          <button type="button" className="c14-btn c14-btn--primary">
            {s.primary}
          </button>
        </p>
      </div>
      <div className="c14-local" aria-label={ui.graph.pane.youAreHere}>
        <OrbitMap
          ui={ui}
          graph={props.graph}
          live={clock.live}
          fresh={clock.fresh}
          sel={null}
          onSelect={() => undefined}
          gate={null}
          marks={marks}
          lit={lit}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

const STATE_GLYPH: Record<string, string> = {
  done: '✓',
  active: '◔',
  later: '○',
  failed: '✕',
};

function AddMachine({ props, clock }: Args) {
  const { data, ui, wizardState, wizardHref } = props;
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const [system, setSystem] = useState<string>(w.systems[0]?.id ?? 'linux');
  const [how, setHow] = useState<string>(w.methods[0]?.id ?? '');
  const sysNode = props.graph.nodes.find((n) => n.kind === 'system' && n.os === system);
  const ghost: Ghost | undefined = sysNode
    ? {
        system: sysNode.id,
        label: st.label,
        glyph:
          wizardState === 'done'
            ? '●'
            : wizardState === 'failed'
              ? '✕'
              : wizardState === 'running'
                ? '◔'
                : '◌',
        tone:
          wizardState === 'done'
            ? 'ok'
            : wizardState === 'failed'
              ? 'problem'
              : wizardState === 'running'
                ? 'info'
                : 'off',
      }
    : undefined;
  const busy = st.id === 'running';
  const command =
    (w.joinCommand as Record<string, string>)[system] ?? w.joinCommand.linux;
  const form = st.current <= 1 || st.current === 3;
  return (
    <div className="c14-split">
      <div className="c14-wizard">
        <nav aria-label={w2.stateLabel} className="c14-seg">
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <Link
              key={k}
              to={wizardHref(k)}
              aria-current={k === wizardState ? 'true' : undefined}
            >
              {w.states[k].label}
            </Link>
          ))}
        </nav>
        <section className="c14-sec" aria-labelledby="c14-steps">
          <h2 id="c14-steps">{w2.steps}</h2>
          <ol className="c14-steps">
            {w.steps.map((x, i) => (
              <li
                key={x.id}
                aria-current={i === st.current ? 'step' : undefined}
                data-state={i < st.current ? 'done' : i === st.current ? 'now' : 'later'}
                aria-disabled={i > st.current ? 'true' : undefined}
              >
                <span aria-hidden="true">
                  {i < st.current
                    ? '✓'
                    : i === st.current
                      ? wizardState === 'failed'
                        ? '✕'
                        : '▶'
                      : '○'}
                </span>{' '}
                <b>{x.name}</b>
                <small>{x.line}</small>
              </li>
            ))}
          </ol>
        </section>
        <p className="c14-lead" role="status">
          {st.line}
        </p>
        {form ? (
          <>
            <fieldset className="c14-field" disabled={busy}>
              <legend>{w2.system}</legend>
              {w.systems.map((s) => (
                <label key={s.id} className="c14-check">
                  <input
                    type="radio"
                    name="c14-system"
                    checked={system === s.id}
                    onChange={() => setSystem(s.id)}
                  />{' '}
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="c14-field" disabled={busy}>
              <legend>{w2.how}</legend>
              {w.methods.map((m) => (
                <label key={m.id} className="c14-check">
                  <input
                    type="radio"
                    name="c14-how"
                    checked={how === m.id}
                    onChange={() => setHow(m.id)}
                  />{' '}
                  <span>{m.label}</span>
                </label>
              ))}
            </fieldset>
            <section className="c14-sec" aria-labelledby="c14-cmd">
              <h2 id="c14-cmd">{w2.command}</h2>
              <pre className="c14-pre">{command}</pre>
              <p>
                {w2.oneTimeCode}: <code>{w.oneTimeCode}</code>. {w.codeLine}
              </p>
            </section>
          </>
        ) : null}
        <section className="c14-sec" aria-labelledby="c14-live">
          <h2 id="c14-live">{w2.live}</h2>
          <ol className="c14-progress">
            {st.progress.map((q) => (
              <li key={q.name} data-state={q.status}>
                <span aria-hidden="true">{STATE_GLYPH[q.status] ?? '○'}</span> {q.name}:{' '}
                <b>{q.status}</b>
              </li>
            ))}
          </ol>
        </section>
        <p className="c14-actionbar">
          <button
            type="button"
            className="c14-btn c14-btn--primary"
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? <span aria-hidden="true">◔ </span> : null}
            {st.primary}
          </button>
          {st.stop ? (
            <button type="button" className="c14-btn">
              {st.stop}
            </button>
          ) : null}
        </p>
      </div>
      <div className="c14-local" aria-label={ui.graph.pane.youAreHere}>
        <OrbitMap
          ui={ui}
          graph={props.graph}
          live={clock.live}
          fresh={clock.fresh}
          sel={null}
          onSelect={() => undefined}
          gate={null}
          ghost={ghost}
        />
      </div>
    </div>
  );
}

export const BODIES = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
} as const;

export { TONE_GLYPH, blocks };
