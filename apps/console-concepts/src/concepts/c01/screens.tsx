// Night Shift screens: the eight pages, every section of each, from the page data.
import { Link } from 'react-router-dom';
import type {
  Block,
  Machine,
  MachineState,
  Timeline,
  TimelineSpan,
  Tone,
  WizardState,
} from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import {
  Chips,
  DataTable,
  Echo,
  Gauge,
  GLYPH,
  PageLinkItem,
  Section,
  Segmented,
  Status,
  Strip,
} from './parts.tsx';

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

const MACHINE_TONE: Record<MachineState, Tone> = {
  online: 'ok',
  busy: 'info',
  drained: 'warn',
  offline: 'problem',
};

const toneOfMachine = (m: Machine | undefined): Tone =>
  !m ? 'off' : m.overBudget ? 'problem' : MACHINE_TONE[m.state];

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

// ------------------------------------------------------------------------------------------ needs you

function NeedsYou({ p }: { p: P }) {
  const { data, ui } = p;
  return (
    <div className="c01-attn">
      <section
        className="c01-sec c01-sec--lead"
        aria-labelledby="c01-needs"
        data-tone="warn"
      >
        <header className="c01-sec__head">
          <h2 id="c01-needs">{ui.shell.needsYou}</h2>
          <span className="c01-count">{data.needsYou.length}</span>
        </header>
        {data.needsYou.length === 0 ? (
          <p className="c01-hint">{ui.empty.needsYou}</p>
        ) : (
          <ul className="c01-rows">
            {data.needsYou.map((n) => (
              <li key={n.id} className="c01-row" data-tone="warn">
                <span className="c01-row__g" aria-hidden="true">
                  {GLYPH.warn}
                </span>
                <span className="c01-row__t">{n.text}</span>
                <Link className="c01-btn c01-btn--primary" to={p.href(n.screen)}>
                  {n.action} <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Doctor p={p} />
    </div>
  );
}

function Doctor({ p }: { p: P }) {
  const { data, ui } = p;
  const toneOf = { problem: 'problem', 'needs-you': 'warn', note: 'info' } as const;
  const open = (scope: string | null): 'machines' | 'repositories' | null =>
    scope?.startsWith('m-')
      ? 'machines'
      : scope?.startsWith('r-')
        ? 'repositories'
        : null;
  return (
    <section className="c01-sec" aria-labelledby="c01-doctor">
      <header className="c01-sec__head">
        <h2 id="c01-doctor">{ui.sections.doctor}</h2>
        <span className="c01-count">{data.findings.length}</span>
        <Echo cli={data.nav.areas.find((a) => a.id === 'doctor')?.cli ?? null} />
      </header>
      {data.findings.length === 0 ? (
        <p className="c01-hint">{ui.empty.findings}</p>
      ) : (
        <ul className="c01-rows">
          {data.findings.map((f) => {
            const tone = toneOf[f.severity];
            const dest = open(f.scope);
            return (
              <li key={f.id} className="c01-row" data-tone={tone}>
                <span className="c01-row__g" aria-hidden="true">
                  {GLYPH[tone]}
                </span>
                <span className="c01-row__t">
                  <span className="c01-row__k">{ui.severity[f.severity]}</span>
                  <strong>{f.title}</strong>
                  <span className="c01-muted">{f.text}</span>
                </span>
                {dest && f.fix === 'Open' ? (
                  <Link className="c01-btn" to={p.href(dest)}>
                    {f.fix}
                  </Link>
                ) : (
                  <button type="button" className="c01-btn">
                    {f.fix}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// ------------------------------------------------------------------------------------------ chart

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <>
      {s.waitFrom !== null && s.waitFrom < s.start ? (
        <span
          className="c01-span__wait"
          style={
            {
              '--from': pct(s.waitFrom, t),
              '--len': pct(s.start - s.waitFrom, t),
            } as React.CSSProperties
          }
        />
      ) : null}
      <span
        className="c01-span"
        data-kind={s.kind}
        data-state={s.state}
        title={`${s.glyph} ${s.label}`}
        style={
          {
            '--from': pct(s.start, t),
            '--len': pct(Math.max(end - s.start, 6), t),
          } as React.CSSProperties
        }
      >
        <span aria-hidden="true">{s.glyph}</span> {s.label}
      </span>
    </>
  );
}

function Chart({ t }: { t: Timeline }) {
  return (
    <Section head={t.section} id="c01-chart" className="c01-sec--chart">
      <div className="c01-chart" role="img" aria-label={t.label}>
        <div className="c01-chart__axis">
          {t.ticks.map((x) => (
            <span
              key={x.minute}
              style={{ '--at': pct(x.minute, t) } as React.CSSProperties}
            >
              {x.label}
            </span>
          ))}
        </div>
        <div className="c01-chart__body">
          <span
            className="c01-chart__now"
            style={{ '--at': pct(t.nowMinute, t) } as React.CSSProperties}
          >
            <span>{t.nowLabel}</span>
          </span>
          {t.machines.map((m) => (
            <div key={m.machineId} className="c01-chart__machine">
              <h3>{m.name}</h3>
              {[...m.slots, m.waiting]
                .filter((slot) => slot.spans.length > 0)
                .map((slot) => (
                  <div key={slot.id} className="c01-chart__row">
                    <span className="c01-chart__label">{slot.label}</span>
                    <span className="c01-chart__track">
                      {slot.spans.map((s) => (
                        <Span key={s.id} s={s} t={t} />
                      ))}
                    </span>
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>
      <p className="c01-legend">
        <span className="c01-muted">{t.legendTitle}</span>
        {t.legend.map((l) => (
          <span key={l.state} className="c01-legend__i" data-state={l.state}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
      <p className="c01-hint">{t.hint}</p>
      <details className="c01-details">
        <summary>{t.showAsTable}</summary>
        <DataTable
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Section>
  );
}

// ------------------------------------------------------------------------------------------ overview

function Overview(p: P) {
  const o = p.data.overview;
  return (
    <>
      <NeedsYou p={p} />
      <div className="c01-band">
        <Strip tiles={o.countTiles} href={p.href} live />
        <Strip tiles={o.savingsTiles} href={p.href} />
      </div>
      <section className="c01-best" aria-labelledby="c01-best">
        <h2 id="c01-best">{o.bestNext.title}</h2>
        <p className="c01-best__line">{o.bestNext.line}</p>
        <p className="c01-muted">{o.bestNext.saves}</p>
        <PageLinkItem item={o.bestNext.link} href={p.href} kind="button" />
      </section>
      <div className="c01-cols">
        <Section head={o.machines} id="c01-machines">
          {o.machines.cards.length === 0 ? (
            <p className="c01-hint">
              {o.machines.empty} <PageLinkItem item={o.machines.addLink} href={p.href} />
            </p>
          ) : (
            <ul className="c01-mcards">
              {o.machines.cards.map((c) => {
                const m = p.data.machines.find((x) => x.id === c.machineId);
                return (
                  <li
                    key={c.machineId}
                    className="c01-mcard"
                    data-tone={toneOfMachine(m)}
                  >
                    <h3>
                      <span aria-hidden="true">{GLYPH[toneOfMachine(m)]}</span> {c.title}
                    </h3>
                    {c.status ? (
                      <p className="c01-mcard__s">
                        <Status tone={toneOfMachine(m)}>{c.status}</Status>
                      </p>
                    ) : null}
                    <Gauge meter={c.cpu} />
                    <Gauge meter={c.memory} />
                    <p className="c01-muted">{c.running}</p>
                    <PageLinkItem item={c.link} href={p.href} />
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
        <div className="c01-stack">
          <Section head={o.nextToStart} id="c01-next">
            {o.nextToStart.rows.length === 0 ? (
              <p className="c01-hint">{o.nextToStart.empty}</p>
            ) : (
              <ul className="c01-rows">
                {o.nextToStart.rows.map((r) => (
                  <li key={r.id} className="c01-row" data-tone={r.tone}>
                    <span className="c01-row__t">
                      <code>{r.job}</code>
                    </span>
                    <Status tone={r.tone}>{r.status}</Status>
                    <span className="c01-muted">{r.when}</span>
                  </li>
                ))}
              </ul>
            )}
            <PageLinkItem item={o.nextToStart.link} href={p.href} />
          </Section>
          <Section head={o.routing} id="c01-routing">
            {o.routing.labels.length === 0 ? (
              <p className="c01-hint">{o.routing.empty}</p>
            ) : (
              <ul className="c01-labels">
                {o.routing.labels.map((l) => (
                  <li key={l}>
                    <code>{l}</code>
                  </li>
                ))}
              </ul>
            )}
            <PageLinkItem item={o.routing.link} href={p.href} />
          </Section>
        </div>
      </div>
      <Chart t={o.timeline} />
    </>
  );
}

// ------------------------------------------------------------------------------------------ machines

function Machines(p: P) {
  const m = p.data.machinesList;
  return (
    <>
      <Section head={m.section} id="c01-list">
        <div className="c01-tools">
          <label className="c01-field">
            <span>{m.search}</span>
            <input type="search" />
          </label>
          <Chips label={m.chips.label} chips={m.chips.chips} />
        </div>
        <p className="c01-muted">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p className="c01-hint">{m.empty}</p>
        ) : (
          <DataTable
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rowTone={(i) => {
              const t = toneOfMachine(
                p.data.machines.find((x) => x.name === m.rows[i]!.name),
              );
              return t === 'problem' || t === 'warn' ? t : undefined;
            }}
            rows={m.rows.map((r) => {
              const t = toneOfMachine(p.data.machines.find((x) => x.name === r.name));
              return [
                <Link key="l" to={p.href('machine')}>
                  {r.name}
                </Link>,
                r.system,
                r.pool,
                r.budget,
                <Status key="s" tone={t}>
                  {r.state}
                </Status>,
              ];
            })}
          />
        )}
      </Section>
      <ul className="c01-mcards c01-mcards--wide">
        {m.poolCards.map((c) => {
          const mm = p.data.machines.find((x) => x.id === c.machineId);
          return (
            <li key={c.machineId} className="c01-mcard" data-tone={toneOfMachine(mm)}>
              <h3>
                <span aria-hidden="true">{GLYPH[toneOfMachine(mm)]}</span> {c.title}
              </h3>
              <Gauge meter={c.cpu} />
              <Gauge meter={c.memory} />
              <PageLinkItem item={c.link} href={p.href} />
            </li>
          );
        })}
      </ul>
      <div className="c01-actions">
        <PageLinkItem item={m.primary} href={p.href} kind="button" />
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------ one machine

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c01-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c01-muted' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="c01-strip c01-strip--in" data-n={b.tiles.length}>
          {b.tiles.map((t) => (
            <div key={t.id} className="c01-num" data-tone={t.tone}>
              <dt>{t.label}</dt>
              <dd className="c01-num__v">
                <strong>{t.value}</strong>
                {t.unit ? <span className="c01-num__u">{t.unit}</span> : null}
              </dd>
              {t.note ? <dd className="c01-num__n">{t.note}</dd> : null}
            </div>
          ))}
        </dl>
      );
    case 'table': {
      const table = (
        <DataTable
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
      return b.rows.length > 12 ? (
        <details className="c01-details">
          <summary>
            {b.caption} <span className="c01-count">{b.rows.length}</span>
          </summary>
          {table}
        </details>
      ) : (
        table
      );
    }
    case 'choice':
      return (
        <fieldset className="c01-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label}>
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small>{o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c01-field">
          <span>{b.label}</span>
          <span className="c01-field__in">
            <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? <span className="c01-muted">{b.unit}</span> : null}
          </span>
          {b.help ? <small className="c01-muted">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="c01-switch">
          <input type="checkbox" role="switch" defaultChecked={b.on} />
          <span>
            <strong>{b.label}</strong>
            <small className="c01-muted">{b.text}</small>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="c01-check">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="c01-muted">{b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <button type="button" className="c01-btn" data-danger={b.danger}>
          {b.label}
        </button>
      );
  }
}

function MachineScreen(p: P) {
  const m = p.data.machinePage;
  const mach = p.data.machines.find((x) => x.id === m.machineId);
  return (
    <div className="c01-split">
      <nav className="c01-index" aria-label={m.sections.map((s) => s.title).join(', ')}>
        <ol>
          {m.sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#c01-${s.id}`}>
                <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span> {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="c01-split__main">
        <div className="c01-machinebar" data-tone={toneOfMachine(mach)}>
          <span className="c01-muted">{m.hint}</span>
          <button type="button" className="c01-btn">
            {m.stop}
          </button>
        </div>
        {m.sections.map((s) => (
          <section
            key={s.id}
            id={`c01-${s.id}`}
            className="c01-sec"
            aria-labelledby={`c01-h-${s.id}`}
            data-danger={
              s.blocks.some((b) => b.kind === 'button' && b.danger) || undefined
            }
          >
            <header className="c01-sec__head">
              <h2 id={`c01-h-${s.id}`}>{s.title}</h2>
            </header>
            <div className="c01-blocks">
              {s.blocks.map((b, i) => (
                <BlockView key={`${s.id}-${i}`} b={b} />
              ))}
            </div>
          </section>
        ))}
        <div className="c01-savebar">
          <span className="c01-muted">{m.saveBar.unsaved}</span>
          <button type="button" className="c01-btn" disabled>
            {m.saveBar.cancel}
          </button>
          <button type="button" className="c01-btn c01-btn--primary" disabled>
            {m.saveBar.save}
          </button>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------ pool

function PoolScreen(p: P) {
  const o = p.data.pool;
  return (
    <>
      <Strip tiles={o.tiles} href={p.href} live />
      <Section head={o.queuePlan} id="c01-queue">
        <PageLinkItem item={o.queuePlan.link} href={p.href} />
        {o.queuePlan.rows.length === 0 ? (
          <p className="c01-hint">{o.queuePlan.empty}</p>
        ) : (
          <DataTable
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rowTone={(i) => (o.queuePlan.rows[i]!.needsYou ? 'warn' : undefined)}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <code>{r.job}</code>
                <small className="c01-sub">
                  {r.repository} {r.runId}
                </small>
              </>,
              <>
                {r.why}
                {r.needsYou ? (
                  <>
                    {' '}
                    <Status tone="warn">{r.needsYou}</Status>
                  </>
                ) : null}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Section>
      <div className="c01-cols c01-cols--even">
        <Section head={o.running} id="c01-running">
          {o.running.rows.length === 0 ? (
            <p className="c01-hint">{o.running.empty}</p>
          ) : (
            <DataTable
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
        <Section head={o.routing} id="c01-labels">
          {o.routing.rows.length === 0 ? (
            <p className="c01-hint">{o.routing.empty}</p>
          ) : (
            <DataTable
              caption={o.routing.caption}
              columns={o.routing.columns}
              rowKey={(i) => o.routing.rows[i]!.label}
              numeric={[1, 2]}
              rows={o.routing.rows.map((r) => [
                <code key="c">{r.label}</code>,
                r.jobs,
                r.runners,
              ])}
            />
          )}
        </Section>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------ jobs

function JobsScreen(p: P) {
  const j = p.data.jobsList;
  return (
    <>
      <Section head={j.section} id="c01-jobs">
        <div className="c01-tools">
          <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
          <Segmented label={j.view.label} options={j.view.options} />
        </div>
        <label className="c01-field c01-field--wide">
          <span>{j.search.label}</span>
          <input type="search" placeholder={j.search.placeholder} />
        </label>
        <details className="c01-details">
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="c01-tools">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c01-field">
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
        <p className="c01-muted">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p className="c01-hint">{p.ui.empty.jobs}</p>
        ) : (
          <DataTable
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rowTone={(i) => {
              const t = j.rows[i]!.tone;
              return t === 'warn' || t === 'problem' ? t : undefined;
            }}
            rows={j.rows.map((r) => [
              <>
                <code>{r.name}</code>
                <small className="c01-sub">
                  {r.repository} {r.runId}
                </small>
              </>,
              <Status key="s" tone={r.tone}>
                {r.status}
              </Status>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c01-why">
                  <summary>{j.why}</summary>
                  <p>{r.why}</p>
                </details>
              ) : (
                <span key="n" className="c01-muted">
                  —
                </span>
              ),
            ])}
          />
        )}
        <p className="c01-muted">{j.footer}</p>
      </Section>
      <div className="c01-actions">
        <button type="button" className="c01-btn">
          {j.export}
        </button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------ pool setup

function RepositoriesScreen(p: P) {
  const r = p.data.repoSetup;
  const groups = r.groups.filter((g) => !(g.rows.length === 0 && g.id === 'needs-you'));
  const lead = groups.filter((g) => g.id === 'needs-you');
  const rest = groups.filter((g) => g.id !== 'needs-you');
  const render = (g: (typeof groups)[number]) => (
    <Section
      key={g.id}
      head={g.section}
      id={`c01-${g.id}`}
      tone={g.id === 'needs-you' ? 'warn' : g.id === 'not-using' ? 'off' : undefined}
    >
      {g.action ? (
        <button
          type="button"
          className="c01-btn"
          disabled
          title={g.action.locked ?? undefined}
        >
          {g.action.label}
        </button>
      ) : null}
      {g.rows.length === 0 ? (
        <p className="c01-hint">{g.empty}</p>
      ) : (
        <ul className="c01-rows">
          {g.rows.map((row) => (
            <li key={row.id} className="c01-row">
              <label className="c01-check">
                <input type="checkbox" disabled={row.locked !== null} />
                <span>
                  <code>{row.name}</code>
                </span>
              </label>
              {row.aside ? <span className="c01-muted">{row.aside}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
  return (
    <>
      <Strip tiles={r.tiles} href={p.href} />
      <div className="c01-note">
        <span>{r.note.text}</span>
        <button type="button" className="c01-btn">
          {r.note.action}
        </button>
      </div>
      {lead.map(render)}
      <div className="c01-cols c01-cols--even">{rest.map(render)}</div>
      <div className="c01-savebar">
        <span className="c01-muted">{r.actionBar.selected}</span>
        <button type="button" className="c01-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c01-btn c01-btn--primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </div>
      <div className="c01-cols c01-cols--even">
        <Section head={r.githubApp} id="c01-app">
          <dl className="c01-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Section>
        <Section head={r.switchPane} id="c01-switch">
          <p>{r.switchPane.text}</p>
          <div>
            <button type="button" className="c01-btn">
              {r.switchPane.button}
            </button>
          </div>
        </Section>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------ suggestions

function SuggestionsScreen(p: P) {
  const s = p.data.suggestions;
  return (
    <>
      <div className="c01-tools">
        <Segmented label={s.views.label} options={s.views.options} />
        <Chips label={s.projects.label} chips={s.projects.chips} />
      </div>
      <Section head={s.section} id="c01-sugg">
        {s.rows.length === 0 ? (
          <p className="c01-hint">{s.empty}</p>
        ) : (
          <DataTable
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              <span key="r" className="c01-rank">
                {r.rank}
              </span>,
              <>
                <strong>{r.title}</strong>
                <small className="c01-sub">
                  {r.fixLabel} {r.fix}
                </small>
              </>,
              r.sure,
              <strong key="v" className="c01-save">
                {r.saves}
              </strong>,
              r.who,
            ])}
          />
        )}
      </Section>
      <div className="c01-actions">
        <button type="button" className="c01-btn c01-btn--primary">
          {s.primary}
        </button>
      </div>
    </>
  );
}

// ------------------------------------------------------------------------------------------ add a machine

const PROGRESS_TONE: Record<string, Tone> = {
  done: 'ok',
  active: 'info',
  later: 'off',
  failed: 'problem',
};

function AddMachine({ data, wizardState, wizardHref, ui }: P) {
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const running = st.id === 'running';
  return (
    <>
      <nav aria-label={w2.stateLabel} className="c01-seg c01-seg--links">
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
      <ol className="c01-steps" aria-label={w2.steps}>
        {w.steps.map((s, i) => (
          <li
            key={s.id}
            aria-current={i === st.current ? 'step' : undefined}
            data-s={i < st.current ? 'done' : i === st.current ? 'now' : 'later'}
            aria-disabled={i > st.current ? 'true' : undefined}
          >
            <span className="c01-steps__n" aria-hidden="true">
              {i < st.current ? '✓' : i + 1}
            </span>
            <span className="c01-steps__t">
              <strong>{s.name}</strong>
              <small>{s.line}</small>
            </span>
          </li>
        ))}
      </ol>
      <section
        className="c01-sec"
        aria-labelledby="c01-wiz"
        data-tone={st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : undefined}
      >
        <header className="c01-sec__head">
          <h2 id="c01-wiz">{w.steps[st.current]?.name}</h2>
        </header>
        <p className="c01-lead2">{st.line}</p>
        {st.current <= 1 || st.current === 3 ? (
          <div className="c01-form">
            <fieldset className="c01-choice">
              <legend>{w2.system}</legend>
              {w.systems.map((s, i) => (
                <label key={s.id}>
                  <input
                    type="radio"
                    name="c01-system"
                    defaultChecked={i === 0}
                    disabled={running}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="c01-choice">
              <legend>{w2.how}</legend>
              {w.methods.map((m, i) => (
                <label key={m.id}>
                  <input
                    type="radio"
                    name="c01-how"
                    defaultChecked={i === 0}
                    disabled={running}
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </fieldset>
            <div className="c01-cmd">
              <span className="c01-cmd__k">{w2.command}</span>
              <pre>
                <span aria-hidden="true">❯ </span>
                {w.joinCommand.linux}
              </pre>
              <p>
                <span className="c01-muted">{w2.oneTimeCode}</span>{' '}
                <code>{w.oneTimeCode}</code>
              </p>
              <p className="c01-muted">{w.codeLine}</p>
            </div>
          </div>
        ) : null}
        <h3 className="c01-h3">{w2.live}</h3>
        <ol className="c01-progress">
          {st.progress.map((q) => {
            const tone = PROGRESS_TONE[q.status] ?? 'off';
            return (
              <li key={q.name} data-tone={tone} data-active={q.status === 'active'}>
                <span aria-hidden="true">{GLYPH[tone]}</span>
                <span>{q.name}</span>
                <span className="c01-progress__s">{q.status}</span>
              </li>
            );
          })}
        </ol>
      </section>
      <div className="c01-savebar">
        {st.stop ? (
          <button type="button" className="c01-btn">
            {st.stop}
          </button>
        ) : null}
        <button
          type="button"
          className="c01-btn c01-btn--primary"
          disabled={running}
          aria-busy={running}
        >
          {running ? <span aria-hidden="true">◐ </span> : null}
          {st.primary}
        </button>
      </div>
    </>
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
