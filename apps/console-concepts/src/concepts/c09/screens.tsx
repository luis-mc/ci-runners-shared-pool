// Concept 09 Blocks: each screen is a list of blocks (plus an optional toolbar and the page actions).
// Needs-you blocks float to the top and open; healthy ones fold to a line. All words come from the data.
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import type {
  Block,
  Timeline,
  TimelineSpan,
  WizardState,
  WizardStateId,
} from '../../data.ts';
import type { Chip, Tone } from '../../pages.ts';
import type { ConceptProps } from '../../screens.ts';
import type { BlockDef } from './blocks.tsx';
import { Mark, MeterRow, PageLinkItem, Table, TileStrip, worst } from './blocks.tsx';

export interface Model {
  /** Page buttons: the one primary action, and the others. */
  actions?: ReactNode;
  /** A toolbar of chips and fields above the blocks. */
  toolbar?: ReactNode;
  defs: BlockDef[];
  /** A row under the blocks. */
  footer?: ReactNode;
}

const join = (parts: readonly (string | null | undefined | false)[]) =>
  parts.filter(Boolean).join(' · ');

function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div className="c09-chips" role="group" aria-label={label}>
      {chips.map((c) => (
        <span key={c.id} className="c09-chip">
          <button type="button" aria-pressed={c.current}>
            {c.label}
            {c.count === null ? '' : <span className="c09-chip__n">{c.count}</span>}
          </button>
          {c.cli ? <code className="c09-dim">{c.cli}</code> : null}
        </span>
      ))}
    </div>
  );
}

const machineName = (p: ConceptProps, id: string) =>
  p.data.machines.find((m) => m.id === id);

// ---------------------------------------------------------------------------------------------- shared blocks

function needsBlock(p: ConceptProps): BlockDef {
  const { ui, data } = p;
  const n = data.needsYou;
  return {
    id: 'needs',
    title: ui.sections.needsYou,
    count: n.length,
    tone: n.length > 0 ? 'warn' : 'ok',
    badge: n.length > 0 ? ui.severity['needs-you'] : null,
    summary: n.length > 0 ? n[0]!.text : ui.empty.needsYou,
    body:
      n.length === 0 ? (
        <p className="c09-dim">{ui.empty.needsYou}</p>
      ) : (
        <ul className="c09-rows">
          {n.map((x) => (
            <li key={x.id} className="c09-row" data-tone="warn">
              <Mark tone="warn" />
              <span className="c09-row__main">{x.text}</span>
              <Link className="c09-btn" to={p.href(x.screen)}>
                {x.action}
              </Link>
            </li>
          ))}
        </ul>
      ),
  };
}

function doctorBlock(p: ConceptProps): BlockDef {
  const { ui, data } = p;
  const f = data.findings;
  const tone: Tone = f.some((x) => x.severity === 'problem')
    ? 'problem'
    : f.length > 0
      ? 'warn'
      : 'ok';
  const tn = (s: string): Tone =>
    s === 'problem' ? 'problem' : s === 'needs-you' ? 'warn' : 'info';
  return {
    id: 'doctor',
    title: ui.sections.doctor,
    count: f.length,
    tone,
    badge:
      tone === 'problem'
        ? ui.severity.problem
        : tone === 'warn'
          ? ui.severity['needs-you']
          : null,
    summary: f.length > 0 ? f[0]!.title : ui.empty.findings,
    cli: 'crsp doctor',
    body:
      f.length === 0 ? (
        <p className="c09-dim">{ui.empty.findings}</p>
      ) : (
        <ul className="c09-rows">
          {f.map((x) => (
            <li key={x.id} className="c09-row c09-row--tall" data-tone={tn(x.severity)}>
              <Mark tone={tn(x.severity)}>{ui.severity[x.severity]}</Mark>
              <span className="c09-row__main">
                <strong>{x.title}</strong>
                <span className="c09-dim">{x.text}</span>
              </span>
              {x.fix === ui.actions.open ? (
                <Link
                  className="c09-btn"
                  to={p.href(x.scope?.startsWith('r-') ? 'repositories' : 'machines')}
                >
                  {x.fix}
                </Link>
              ) : (
                <button type="button" className="c09-btn">
                  {x.fix}
                </button>
              )}
            </li>
          ))}
        </ul>
      ),
  };
}

// ---------------------------------------------------------------------------------------------- the slot chart

const pctOf = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function SpanBar({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="c09-span"
      data-state={s.state}
      data-kind={s.kind}
      title={`${s.glyph} ${s.label}`}
      style={
        {
          '--from': pctOf(s.start, t),
          '--len': pctOf(Math.max(end - s.start, 3), t),
        } as React.CSSProperties
      }
    >
      <span aria-hidden="true">{s.glyph}</span>
      <span className="c09-span__t">{s.label}</span>
    </span>
  );
}

function Chart({ t }: { t: Timeline }) {
  return (
    <div>
      <div className="c09-chart" role="img" aria-label={t.label}>
        <div className="c09-chart__axis">
          <span aria-hidden="true" />
          <span className="c09-chart__ticks">
            {t.ticks.map((x) => (
              <span
                key={x.minute}
                style={{ '--at': pctOf(x.minute, t) } as React.CSSProperties}
              >
                {x.label}
              </span>
            ))}
            <span
              className="c09-chart__now"
              style={{ '--at': pctOf(t.nowMinute, t) } as React.CSSProperties}
            >
              {t.nowLabel}
            </span>
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="c09-chart__machine">
            <h3>{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="c09-chart__row">
                <span className="c09-chart__label">{slot.label}</span>
                <span className="c09-chart__track">
                  <span
                    className="c09-chart__nowline"
                    style={{ '--at': pctOf(t.nowMinute, t) } as React.CSSProperties}
                  />
                  {slot.spans.map((s) => (
                    <SpanBar key={s.id} s={s} t={t} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="c09-legend">
        <span className="c09-dim">{t.legendTitle}</span>
        {t.legend.map((l) => (
          <span key={l.state} data-state={l.state}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
      <p className="c09-dim">{t.hint}</p>
      <details className="c09-details">
        <summary>{t.showAsTable}</summary>
        <Table
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function overview(p: ConceptProps): Model {
  const { data, ui, href } = p;
  const o = data.overview;
  const cardTone = (id: string): Tone => {
    const m = machineName(p, id);
    if (!m) return 'ok';
    return m.state === 'offline'
      ? 'problem'
      : m.overBudget
        ? 'problem'
        : m.state === 'drained'
          ? 'warn'
          : 'ok';
  };
  const cardTones = o.machines.cards.map((c) => cardTone(c.machineId));
  const tilesTone = worst(o.countTiles.map((t) => (t.value === '0' ? 'ok' : t.tone)));
  return {
    defs: [
      needsBlock(p),
      doctorBlock(p),
      {
        id: 'pool',
        title: ui.sections.pool,
        tone: tilesTone,
        badge: null,
        float: false,
        open: true,
        summary: join(o.countTiles.map((t) => `${t.label} ${t.value}`)),
        body: (
          <div className="c09-stack">
            <TileStrip tiles={o.countTiles} href={href} />
            <h3 className="c09-sub">{ui.sections.savings}</h3>
            <TileStrip tiles={o.savingsTiles} href={href} />
          </div>
        ),
      },
      {
        id: 'best',
        title: o.bestNext.title,
        tone: 'info',
        open: false,
        summary: o.bestNext.line,
        body: (
          <div className="c09-stack">
            <p className="c09-big">{o.bestNext.line}</p>
            <p className="c09-dim">{o.bestNext.saves}</p>
            <PageLinkItem item={o.bestNext.link} href={href} />
          </div>
        ),
      },
      {
        id: 'machines',
        title: o.machines.title,
        count: o.machines.count,
        tone: worst(cardTones),
        badge: cardTones.includes('problem')
          ? ui.severity.problem
          : cardTones.includes('warn')
            ? ui.severity['needs-you']
            : null,
        float: false,
        open: true,
        summary: join(o.machines.cards.map((c) => c.title.split(' ')[0])),
        body:
          o.machines.cards.length === 0 ? (
            <p>
              {o.machines.empty} <PageLinkItem item={o.machines.addLink} href={href} />
            </p>
          ) : (
            <ul className="c09-cards">
              {o.machines.cards.map((c) => {
                const m = machineName(p, c.machineId);
                const t = cardTone(c.machineId);
                return (
                  <li key={c.machineId} className="c09-card" data-tone={t}>
                    <div className="c09-card__head">
                      <h3>{c.title}</h3>
                      {m ? (
                        <Mark tone={t === 'ok' ? 'ok' : t}>
                          {m.overBudget ? ui.overBudget : ui.machineState[m.state]}
                        </Mark>
                      ) : null}
                    </div>
                    {c.status && c.status !== (m && ui.machineState[m.state]) ? (
                      <p className="c09-dim">{c.status}</p>
                    ) : null}
                    <MeterRow meter={c.cpu} />
                    <MeterRow meter={c.memory} />
                    <p className="c09-dim">{c.running}</p>
                    <PageLinkItem item={c.link} href={href} />
                  </li>
                );
              })}
            </ul>
          ),
      },
      {
        id: 'next',
        title: o.nextToStart.title,
        count: o.nextToStart.count,
        tone: o.nextToStart.rows.some((r) => r.tone === 'warn') ? 'warn' : 'info',
        badge: ui.severity['needs-you'],
        float: false,
        open: true,
        summary: o.nextToStart.rows[0]
          ? `${o.nextToStart.rows[0].job} ${o.nextToStart.rows[0].status}`
          : o.nextToStart.empty,
        body:
          o.nextToStart.rows.length === 0 ? (
            <p className="c09-dim">{o.nextToStart.empty}</p>
          ) : (
            <div className="c09-stack">
              <ul className="c09-rows">
                {o.nextToStart.rows.map((r) => (
                  <li key={r.id} className="c09-row" data-tone={r.tone}>
                    <Mark tone={r.tone}>{r.status}</Mark>
                    <code className="c09-row__main">{r.job}</code>
                    <span className="c09-dim">{r.when}</span>
                  </li>
                ))}
              </ul>
              <PageLinkItem item={o.nextToStart.link} href={href} />
            </div>
          ),
      },
      {
        id: 'routing',
        title: o.routing.title,
        count: o.routing.count,
        tone: 'info',
        open: false,
        summary: join(o.routing.labels.slice(0, 4)),
        body: (
          <div className="c09-stack">
            {o.routing.labels.length === 0 ? (
              <p className="c09-dim">{o.routing.empty}</p>
            ) : (
              <ul className="c09-tags">
                {o.routing.labels.map((l) => (
                  <li key={l}>
                    <code>{l}</code>
                  </li>
                ))}
              </ul>
            )}
            <PageLinkItem item={o.routing.link} href={href} />
          </div>
        ),
      },
      {
        id: 'timeline',
        title: o.timeline.section.title,
        tone: 'info',
        open: false,
        summary: `${o.timeline.nowLabel} · ${o.timeline.legend.map((l) => l.glyph).join(' ')}`,
        body: <Chart t={o.timeline} />,
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------------- setup > machines

function machines(p: ConceptProps): Model {
  const { data, ui, href } = p;
  const m = data.machinesList;
  const rowTone = (id: string): Tone => {
    const mm = machineName(p, id);
    if (!mm) return 'ok';
    return mm.state === 'offline' || mm.overBudget
      ? 'problem'
      : mm.state === 'drained'
        ? 'warn'
        : 'ok';
  };
  const tones = m.rows.map((r) => rowTone(r.id));
  return {
    actions: (
      <Link className="c09-btn c09-btn--primary" to={href('add-machine')}>
        {m.primary.label}
      </Link>
    ),
    defs: [
      {
        id: 'list',
        title: m.section.title,
        count: m.section.count,
        tone: worst(tones),
        badge: tones.includes('problem')
          ? ui.severity.problem
          : tones.includes('warn')
            ? ui.severity['needs-you']
            : null,
        cli: m.section.cli,
        open: true,
        summary: m.countText,
        body: (
          <div className="c09-stack">
            <div className="c09-toolbar">
              <label className="c09-field">
                <span>{m.search}</span>
                <input type="search" />
              </label>
              <Chips label={m.chips.label} chips={m.chips.chips} />
            </div>
            <p className="c09-dim">{m.countText}</p>
            {m.rows.length === 0 ? (
              <p>{m.empty}</p>
            ) : (
              <Table
                caption={m.caption}
                columns={m.columns}
                rowKey={(i) => m.rows[i]!.id}
                tones={tones}
                rows={m.rows.map((r, i) => [
                  <Link key="l" to={href('machine')}>
                    {r.name}
                  </Link>,
                  r.system,
                  r.pool,
                  r.budget,
                  <Mark key="s" tone={tones[i]!}>
                    {machineName(p, r.id)?.overBudget
                      ? `${r.state} · ${ui.overBudget}`
                      : r.state}
                  </Mark>,
                ])}
              />
            )}
          </div>
        ),
      },
      {
        id: 'sizes',
        title: m.poolCards[0] ? m.poolCards[0].link.label : m.section.title,
        count: m.poolCards.length,
        tone: 'ok',
        open: false,
        summary: join(m.poolCards.map((c) => c.title)),
        body: (
          <ul className="c09-cards">
            {m.poolCards.map((c) => (
              <li key={c.machineId} className="c09-card">
                <div className="c09-card__head">
                  <h3>{c.title}</h3>
                </div>
                <MeterRow meter={c.cpu} />
                <MeterRow meter={c.memory} />
                <PageLinkItem item={c.link} href={href} />
              </li>
            ))}
          </ul>
        ),
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockBody({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c09-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c09-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="c09-tiles">
          {b.tiles.map((t) => (
            <div key={t.id} className="c09-tile">
              <dt>{t.label}</dt>
              <dd className="c09-tile__value">
                <strong>{t.value}</strong>
                {t.unit ? <span className="c09-tile__unit"> {t.unit}</span> : null}
              </dd>
              <dd className="c09-dim">{t.note}</dd>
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
        <fieldset className="c09-fieldset">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="c09-check">
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small className="c09-dim"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c09-field">
          <span>{b.label}</span>
          <span className="c09-field__in">
            <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? <span className="c09-dim">{b.unit}</span> : null}
          </span>
          {b.help ? <small className="c09-dim">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="c09-check">
          <input type="checkbox" defaultChecked={b.on} />
          <span>
            {b.label} <span className="c09-dim">{b.text}</span>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="c09-check">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="c09-dim"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <button type="button" className={`c09-btn${b.danger ? ' c09-btn--danger' : ''}`}>
          {b.label}
        </button>
      );
  }
}

/** The folded line of a machine section: what its first block says, in a few words. */
function sectionLine(blocks: readonly Block[]): string {
  const b = blocks[0];
  if (!b) return '';
  switch (b.kind) {
    case 'facts':
      return join(b.rows.slice(0, 3).map(([k, v]) => `${k} ${v}`));
    case 'tiles':
      return join(
        b.tiles.map((t) => `${t.label} ${t.value}${t.unit ? ` ${t.unit}` : ''}`),
      );
    case 'text':
      return b.text;
    case 'button':
      return b.label;
    case 'check':
      return join(
        blocks.flatMap((x) =>
          x.kind === 'check' ? [`${x.checked ? '✓' : '○'} ${x.label}`] : [],
        ),
      );
    case 'field':
      return join(
        blocks
          .flatMap((x) =>
            x.kind === 'field' ? [`${x.label} ${x.value}${x.unit ?? ''}`] : [],
          )
          .slice(0, 3),
      );
    default:
      return '';
  }
}

function machine(p: ConceptProps): Model {
  const { data, ui } = p;
  const m = data.machinePage;
  const det = data.machineDetail.machine;
  const sectionTone = (id: string): Tone =>
    id === 'budget' && det.overBudget
      ? 'problem'
      : id === 'disk'
        ? 'warn'
        : id === 'remove'
          ? 'off'
          : 'ok';
  const defs: BlockDef[] = m.sections.map((s) => {
    const tone = sectionTone(s.id);
    return {
      id: s.id,
      title: s.title,
      tone,
      badge:
        tone === 'problem' ? ui.overBudget : tone === 'warn' ? ui.severity.note : null,
      float: tone === 'problem' || tone === 'warn',
      open: tone === 'problem' || tone === 'warn' || s.id === 'facts',
      summary: sectionLine(s.blocks),
      body: (
        <div className="c09-stack">
          {s.blocks.map((b, i) => (
            <BlockBody key={`${s.id}-${i}`} b={b} />
          ))}
        </div>
      ),
    };
  });
  return {
    actions: (
      <button type="button" className="c09-btn">
        {m.stop}
      </button>
    ),
    defs,
    footer: (
      <div className="c09-savebar">
        <span className="c09-dim">{m.hint}</span>
        <span className="c09-savebar__in">
          <Mark tone="off">{m.saveBar.unsaved}</Mark>
          <button type="button" className="c09-btn" disabled>
            {m.saveBar.cancel}
          </button>
          <button type="button" className="c09-btn c09-btn--primary" disabled>
            {m.saveBar.save}
          </button>
        </span>
      </div>
    ),
  };
}

// ---------------------------------------------------------------------------------------------- pool

function pool(p: ConceptProps): Model {
  const { data, ui, href } = p;
  const o = data.pool;
  const needs = o.queuePlan.rows.filter((r) => r.needsYou).length;
  return {
    defs: [
      {
        id: 'tiles',
        title: ui.sections.pool,
        tone: worst(o.tiles.map((t) => (t.value === '0' ? 'ok' : t.tone))),
        float: false,
        open: true,
        summary: join(o.tiles.map((t) => `${t.label} ${t.value}`)),
        body: <TileStrip tiles={o.tiles} href={href} />,
      },
      {
        id: 'queue',
        title: o.queuePlan.title,
        count: o.queuePlan.count,
        tone: needs > 0 ? 'warn' : 'info',
        badge: needs > 0 ? `${ui.severity['needs-you']} ${needs}` : null,
        cli: o.queuePlan.cli,
        summary: o.queuePlan.rows[0]
          ? `#${o.queuePlan.rows[0].position} ${o.queuePlan.rows[0].job}`
          : o.queuePlan.empty,
        action: <PageLinkItem item={o.queuePlan.link} href={href} />,
        body:
          o.queuePlan.rows.length === 0 ? (
            <p className="c09-dim">{o.queuePlan.empty}</p>
          ) : (
            <Table
              caption={o.queuePlan.caption}
              columns={o.queuePlan.columns}
              rowKey={(i) => o.queuePlan.rows[i]!.id}
              tones={o.queuePlan.rows.map((r) => (r.needsYou ? 'warn' : undefined))}
              rows={o.queuePlan.rows.map((r) => [
                <span key="p" className="c09-nw">{`#${r.position}`}</span>,
                <>
                  <code>{r.job}</code>
                  <span className="c09-dim">
                    {' '}
                    {r.repository} {r.runId}
                  </span>
                </>,
                <>
                  {r.why}
                  {r.needsYou ? (
                    <>
                      {' '}
                      <Mark tone="warn">{r.needsYou}</Mark>
                    </>
                  ) : null}
                </>,
                r.start,
                r.place,
              ])}
            />
          ),
      },
      {
        id: 'running',
        title: o.running.title,
        count: o.running.count,
        tone: 'info',
        open: true,
        float: false,
        cli: o.running.cli,
        summary: o.running.rows[0]
          ? `${o.running.rows[0].job} ${o.running.rows[0].timer}`
          : o.running.empty,
        body:
          o.running.rows.length === 0 ? (
            <p className="c09-dim">{o.running.empty}</p>
          ) : (
            <Table
              caption={o.running.caption}
              columns={o.running.columns}
              rowKey={(i) => o.running.rows[i]!.id}
              rows={o.running.rows.map((r) => [
                <Link key="l" to={href('jobs')}>
                  {r.job}
                </Link>,
                r.place,
                <Mark key="s" tone={r.tone}>
                  {r.state}
                </Mark>,
                <span key="t" className="c09-timer">
                  {r.timer}
                </span>,
              ])}
            />
          ),
      },
      {
        id: 'labels',
        title: o.routing.title,
        count: o.routing.count,
        tone: 'info',
        open: false,
        cli: o.routing.cli,
        summary: join(o.routing.rows.slice(0, 4).map((r) => r.label)),
        body:
          o.routing.rows.length === 0 ? (
            <p className="c09-dim">{o.routing.empty}</p>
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
          ),
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------------- pool > jobs

function jobs(p: ConceptProps): Model {
  const { data, ui } = p;
  const j = data.jobsList;
  const queueStates = ['queued', 'reserved'];
  const groups: {
    id: string;
    chip: Chip | undefined;
    rows: typeof j.rows;
    tone: Tone;
  }[] = [
    {
      id: 'queue',
      chip: j.stateChips.chips.find((c) => c.id === 'queued'),
      rows: j.rows.filter((r) => queueStates.includes(r.state)),
      tone: 'warn',
    },
    {
      id: 'running',
      chip: j.stateChips.chips.find((c) => c.id === 'running'),
      rows: j.rows.filter((r) => r.state === 'running' || r.state === 'starting'),
      tone: 'info',
    },
    {
      id: 'done',
      chip: j.stateChips.chips.find((c) => c.id === 'done'),
      rows: j.rows.filter(
        (r) =>
          !queueStates.includes(r.state) &&
          r.state !== 'running' &&
          r.state !== 'starting',
      ),
      tone: 'ok',
    },
  ];
  const defs: BlockDef[] = groups.map((g) => {
    const bad = g.rows.filter((r) => r.tone === 'problem').length;
    return {
      id: g.id,
      title: g.chip?.label ?? j.section.title,
      count: g.rows.length,
      tone: g.tone,
      badge: g.id === 'queue' ? ui.severity['needs-you'] : null,
      float: g.id === 'queue',
      open: g.id !== 'done',
      cli: g.chip?.cli ?? null,
      summary: join([g.rows[0]?.name, bad > 0 ? `✕ ${bad}` : null]),
      body: (
        <Table
          caption={j.caption}
          columns={[...j.columns, { id: 'why', label: j.why }]}
          rowKey={(i) => g.rows[i]!.id}
          tones={g.rows.map((r) =>
            r.tone === 'warn' || r.tone === 'problem' ? r.tone : undefined,
          )}
          rows={g.rows.map((r) => [
            <>
              <code>{r.name}</code>
              <span className="c09-dim">
                {' '}
                {r.repository} {r.runId}
              </span>
            </>,
            <Mark key="s" tone={r.tone}>
              {r.status}
            </Mark>,
            r.machine,
            r.start,
            r.why ? (
              <details key="w" className="c09-why">
                <summary>{j.why}</summary>
                <span>{r.why}</span>
              </details>
            ) : (
              '—'
            ),
          ])}
        />
      ),
    };
  });
  return {
    actions: (
      <button type="button" className="c09-btn">
        {j.export}
      </button>
    ),
    toolbar: (
      <div className="c09-toolbar">
        <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
        <div className="c09-chips" role="group" aria-label={j.view.label}>
          {j.view.options.map((o) => (
            <button key={o.id} type="button" className="c09-seg" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <label className="c09-field c09-field--wide">
          <span>{j.search.label}</span>
          <input type="search" placeholder={j.search.placeholder} />
        </label>
        <details className="c09-details c09-filters" open>
          <summary>
            {j.filters.toggle}:{' '}
            <span className="c09-dim">{j.filters.summary.join(' · ')}</span>
          </summary>
          <div className="c09-filters__in">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c09-field">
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
        <p className="c09-dim">{j.countText}</p>
      </div>
    ),
    defs,
    footer: <p className="c09-dim">{j.footer}</p>,
  };
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

function repositories(p: ConceptProps): Model {
  const { data, ui, href } = p;
  const r = data.repoSetup;
  const groupBlocks: BlockDef[] = r.groups.map((g) => {
    const tone: Tone = g.id === 'needs-you' ? 'warn' : g.id === 'using' ? 'ok' : 'off';
    return {
      id: g.id,
      title: g.section.title,
      count: g.rows.length,
      tone,
      badge: g.id === 'needs-you' ? ui.severity['needs-you'] : null,
      cli: g.section.cli,
      open: g.id !== 'not-using' && g.rows.length > 0,
      float: g.id === 'needs-you' && g.rows.length > 0,
      summary: g.rows.length === 0 ? g.empty : join(g.rows.map((x) => x.name)),
      action: g.action ? (
        <button
          type="button"
          className="c09-btn"
          disabled
          title={g.action.locked ?? undefined}
        >
          {g.action.label}
        </button>
      ) : undefined,
      body:
        g.rows.length === 0 ? (
          <p className="c09-dim">{g.empty}</p>
        ) : (
          <ul className="c09-rows">
            {g.rows.map((row) => (
              <li key={row.id} className="c09-row" data-tone={tone}>
                <label className="c09-check">
                  <input type="checkbox" disabled={row.locked !== null} />
                  <span>{row.name}</span>
                </label>
                {row.aside ? (
                  <span className="c09-dim c09-row__main">{row.aside}</span>
                ) : (
                  <span className="c09-row__main" />
                )}
              </li>
            ))}
          </ul>
        ),
    };
  });
  return {
    actions: (
      <>
        <button type="button" className="c09-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c09-btn c09-btn--primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </>
    ),
    toolbar: (
      <div className="c09-note">
        <Mark tone="info" />
        <span>{r.note.text}</span>
        <button type="button" className="c09-btn">
          {r.note.action}
        </button>
      </div>
    ),
    defs: [
      {
        id: 'tiles',
        title: ui.sections.pool,
        tone: 'info',
        float: false,
        open: true,
        summary: join(r.tiles.map((t) => `${t.label} ${t.value}`)),
        body: <TileStrip tiles={r.tiles} href={href} />,
      },
      ...groupBlocks,
      {
        id: 'app',
        title: r.githubApp.title,
        tone: 'ok',
        open: false,
        cli: r.githubApp.cli,
        summary: join(r.githubApp.facts.map(([k, v]) => `${k} ${v}`).slice(0, 2)),
        body: (
          <dl className="c09-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        ),
      },
      {
        id: 'switch',
        title: r.switchPane.title,
        tone: 'ok',
        open: false,
        summary: r.switchPane.text,
        body: (
          <div className="c09-stack">
            <p>{r.switchPane.text}</p>
            <div>
              <button type="button" className="c09-btn">
                {r.switchPane.button}
              </button>
            </div>
          </div>
        ),
      },
    ],
    footer: <p className="c09-dim">{r.actionBar.selected}</p>,
  };
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

function suggestions(p: ConceptProps): Model {
  const { data } = p;
  const s = data.suggestions;
  return {
    actions: (
      <button type="button" className="c09-btn c09-btn--primary">
        {s.primary}
      </button>
    ),
    toolbar: (
      <div className="c09-toolbar">
        <div className="c09-chips" role="group" aria-label={s.views.label}>
          {s.views.options.map((o) => (
            <button key={o.id} type="button" className="c09-seg" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <Chips label={s.projects.label} chips={s.projects.chips} />
      </div>
    ),
    defs: [
      {
        id: 'list',
        title: s.section.title,
        count: s.section.count,
        tone: 'info',
        open: true,
        cli: s.section.cli,
        summary: s.rows[0] ? s.rows[0].title : s.empty,
        body:
          s.rows.length === 0 ? (
            <p className="c09-dim">{s.empty}</p>
          ) : (
            <Table
              caption={s.caption}
              columns={s.columns}
              rowKey={(i) => s.rows[i]!.id}
              rows={s.rows.map((r) => [
                <span key="r" className="c09-rank">
                  {r.rank}
                </span>,
                <>
                  <strong>{r.title}</strong>
                  <span className="c09-dim c09-fix">
                    {r.fixLabel} {r.fix}
                  </span>
                </>,
                <Mark
                  key="s"
                  tone={r.sure === 'sure' ? 'ok' : r.sure === 'likely' ? 'info' : 'off'}
                >
                  {r.sure}
                </Mark>,
                <span key="m" className="c09-timer">
                  {r.saves}
                </span>,
                r.who,
              ])}
            />
          ),
      },
    ],
  };
}

// ---------------------------------------------------------------------------------------------- add a machine

function addMachine(p: ConceptProps): Model {
  const { data, ui, wizardState, wizardHref, href } = p;
  const w = data.wizard;
  const w2 = ui.wizardWords;
  const st: WizardState = w.states[wizardState];
  const failed = st.id === 'failed';
  const running = st.id === 'running';
  const done = st.id === 'done';
  const keys = Object.keys(w.states) as WizardStateId[];

  const progress = (
    <ol className="c09-steps">
      {st.progress.map((q) => {
        const tone: Tone =
          q.status === 'done'
            ? 'ok'
            : q.status === 'active'
              ? 'info'
              : q.status === 'failed'
                ? 'problem'
                : 'off';
        return (
          <li
            key={q.name}
            data-tone={tone}
            data-busy={q.status === 'active' ? 'true' : undefined}
          >
            <Mark tone={tone}>{q.name}</Mark>
          </li>
        );
      })}
    </ol>
  );

  const bodies: ReactNode[] = [
    <fieldset key="0" className="c09-fieldset">
      <legend>{w2.system}</legend>
      {w.systems.map((s, i) => (
        <label key={s.id} className="c09-check">
          <input type="radio" name="c09-system" defaultChecked={i === 0} />
          <span>{s.label}</span>
        </label>
      ))}
    </fieldset>,
    <fieldset key="1" className="c09-fieldset">
      <legend>{w2.how}</legend>
      {w.methods.map((m, i) => (
        <label key={m.id} className="c09-check">
          <input type="radio" name="c09-how" defaultChecked={i === 0} />
          <span>{m.label}</span>
        </label>
      ))}
    </fieldset>,
    <div key="2" className="c09-stack">
      <p className="c09-dim">{w2.nothingChanged}</p>
      <h3 className="c09-sub">{w2.command}</h3>
      <pre className="c09-pre">
        <span aria-hidden="true">❯ </span>
        {w.joinCommand.linux}
      </pre>
      <p>
        {w2.oneTimeCode}: <code className="c09-code">{w.oneTimeCode}</code>{' '}
        <span className="c09-dim">{w.codeLine}</span>
      </p>
    </div>,
    <div key="3" className="c09-stack">
      <p>{st.line}</p>
      <h3 className="c09-sub">{w2.live}</h3>
      {progress}
    </div>,
    <div key="4" className="c09-stack">
      <p className="c09-big">{st.line}</p>
      {progress}
    </div>,
  ];

  const defs: BlockDef[] = w.steps.map((s, i) => {
    const before = i < st.current;
    const now = i === st.current;
    const tone: Tone = before
      ? 'ok'
      : now
        ? failed
          ? 'problem'
          : done
            ? 'ok'
            : 'info'
        : 'off';
    return {
      id: s.id,
      title: `${i + 1} ${s.name}`,
      tone,
      badge: now && failed ? ui.severity.problem : null,
      locked: i > st.current,
      open: now,
      float: false,
      summary: s.line,
      ...(now && running ? { stamp: w2.live } : {}),
      body: bodies[i],
    };
  });

  return {
    toolbar: (
      <nav aria-label={w2.stateLabel} className="c09-chips">
        {keys.map((k) => (
          <Link
            key={k}
            className="c09-seg"
            to={wizardHref(k)}
            aria-current={k === wizardState ? 'true' : undefined}
          >
            {w.states[k].label}
          </Link>
        ))}
      </nav>
    ),
    actions: (
      <>
        {st.stop ? (
          <button type="button" className="c09-btn c09-btn--danger">
            {st.stop}
          </button>
        ) : null}
        {done ? (
          <Link className="c09-btn c09-btn--primary" to={href('machines')}>
            {st.primary}
          </Link>
        ) : (
          <button
            type="button"
            className="c09-btn c09-btn--primary"
            disabled={running}
            aria-busy={running ? 'true' : undefined}
          >
            {running ? <span aria-hidden="true">◔ </span> : null}
            {st.primary}
          </button>
        )}
      </>
    ),
    defs,
  };
}

export const SCREEN_MODELS: Record<ConceptProps['screen'], (p: ConceptProps) => Model> = {
  overview,
  machines,
  machine,
  pool,
  jobs,
  repositories,
  suggestions,
  'add-machine': addMachine,
};
