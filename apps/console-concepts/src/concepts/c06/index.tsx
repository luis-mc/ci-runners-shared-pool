// Concept 06, Neon (round two): Dracula turned up. Deep violet-black, neon pink, cyan and green, a glow on live and
// lit things only, big gradient numerals, rounded cards, state chips that look like lit keys. All words come from data.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './style.css';
import type {
  Block,
  Chip,
  Column,
  Meter,
  PageLink,
  SectionHead,
  Tile,
  Timeline,
  TimelineSpan,
  Tone,
  WizardState,
} from '../../data.ts';
import type { ConceptProps, NavAreaItem, NavSubItem, ScreenId } from '../../screens.ts';

type P = ConceptProps;

const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

const BLOCKS = '▁▂▃▄▅▆▇█';

const sv = (v: number | string): CSSProperties => ({ '--v': v }) as CSSProperties;

// ---------------------------------------------------------------------------------------------- small parts

function Lit({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c06-lit" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

function Cli({ cli, label }: { cli: string | null; label: string }) {
  if (!cli) return null;
  return (
    <code className="c06-cli" title={label}>
      <span aria-hidden="true">❯</span> {cli}
    </code>
  );
}

function Go({
  item,
  href,
  primary,
}: {
  item: PageLink;
  href: P['href'];
  primary?: boolean;
}) {
  const cls = primary ? 'c06-btn c06-btn--hot' : 'c06-btn c06-btn--ghost';
  if (item.screen === null)
    return (
      <span className={cls} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={cls} to={href(item.screen)}>
      {item.label} <span aria-hidden="true">→</span>
    </Link>
  );
}

function Card({
  head,
  id,
  cliLabel,
  accent,
  children,
  wide,
}: {
  head: SectionHead;
  id: string;
  cliLabel: string;
  accent: 'pink' | 'cyan' | 'green' | 'violet' | 'amber';
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section
      className="c06-card"
      data-accent={accent}
      data-wide={wide}
      aria-labelledby={id}
    >
      <header className="c06-card__head">
        <h2 id={id}>
          {head.title}
          {head.count === null ? null : <span className="c06-card__n">{head.count}</span>}
        </h2>
        <Cli cli={head.cli} label={cliLabel} />
      </header>
      {head.hint ? <p className="c06-dim">{head.hint}</p> : null}
      {children}
    </section>
  );
}

function Tiles({
  tiles,
  href,
  strip,
}: {
  tiles: readonly Tile[];
  href: P['href'];
  strip?: number[];
}) {
  return (
    <dl className="c06-tiles">
      {tiles.map((t, i) => (
        <div key={t.id} className="c06-tile" data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="c06-tile__num">
            <strong>{t.value}</strong>
            {t.unit ? <span className="c06-tile__unit"> {t.unit}</span> : null}
          </dd>
          {strip && i === 0 ? (
            <dd className="c06-spark" aria-hidden="true">
              {strip.map((n) => BLOCKS[Math.min(7, n)]).join('')}
            </dd>
          ) : null}
          {t.note ? <dd className="c06-dim">{t.note}</dd> : null}
          {t.link ? (
            <dd>
              <Go item={t.link} href={href} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function Chips({
  label,
  chips,
  cliLabel,
}: {
  label: string;
  chips: readonly Chip[];
  cliLabel: string;
}) {
  return (
    <div role="group" aria-label={label} className="c06-keys">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="c06-key"
          aria-pressed={c.current}
          title={c.cli ? `${cliLabel}: ${c.cli}` : undefined}
        >
          {c.label}
          {c.count === null ? null : <span className="c06-key__n">{c.count}</span>}
        </button>
      ))}
    </div>
  );
}

function Segments({ meter, tone }: { meter: Meter; tone?: 'hot' }) {
  const p = meter.percent ?? 0;
  const level = p >= 90 ? 'hot' : p >= 70 ? 'warm' : 'cool';
  return (
    <div className="c06-meter" data-level={tone ?? level}>
      <span className="c06-meter__label">{meter.label}</span>
      <span
        className="c06-meter__bar"
        style={sv(p)}
        role="img"
        aria-label={`${meter.label} ${meter.text}`}
      />
      <span className="c06-meter__text">{meter.text}</span>
    </div>
  );
}

/** A real table that restacks on a phone: every cell carries its column label. */
function Table({
  caption,
  columns,
  rows,
  rowKey,
  rowTone,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  rowTone?: (i: number) => string | undefined;
}) {
  return (
    <div className="c06-table">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.id} scope="col">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={rowKey(i)} data-flag={rowTone?.(i)}>
              {cells.map((cell, j) =>
                j === 0 ? (
                  <th
                    key={columns[j]?.id ?? j}
                    scope="row"
                    data-label={columns[j]?.label}
                  >
                    {cell}
                  </th>
                ) : (
                  <td key={columns[j]?.id ?? j} data-label={columns[j]?.label}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- chart

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="c06-span"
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
      <span aria-hidden="true">{s.glyph}</span>
      <span className="c06-span__t"> {s.label}</span>
    </span>
  );
}

function Chart({ t, cliLabel }: { t: Timeline; cliLabel: string }) {
  return (
    <Card head={t.section} id="c06-chart" cliLabel={cliLabel} accent="violet" wide>
      <div className="c06-chart" role="img" aria-label={t.label}>
        <div className="c06-chart__axis">
          {t.ticks.map((x) => (
            <span key={x.minute} style={{ '--at': pct(x.minute, t) } as CSSProperties}>
              {x.label}
            </span>
          ))}
          <span
            className="c06-chart__now"
            style={{ '--at': pct(t.nowMinute, t) } as CSSProperties}
          >
            {t.nowLabel}
          </span>
        </div>
        <div className="c06-chart__body">
          <span
            className="c06-chart__line"
            aria-hidden="true"
            style={{ '--at': pct(t.nowMinute, t) } as CSSProperties}
          />
          {t.machines.map((m) => (
            <div key={m.machineId} className="c06-chart__machine">
              <h3>{m.name}</h3>
              {[...m.slots, m.waiting].map((slot) => (
                <div
                  key={slot.id}
                  className="c06-chart__row"
                  data-wait={slot.id === m.waiting.id}
                >
                  <span className="c06-chart__label">{slot.label}</span>
                  <span className="c06-chart__track">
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
      <p className="c06-legend">
        <span className="c06-dim">{t.legendTitle}</span>
        {t.legend.map((l) => (
          <span key={l.state} className="c06-legend__i" data-state={l.state}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
      <p className="c06-dim">{t.hint}</p>
      <details className="c06-fold">
        <summary>{t.showAsTable}</summary>
        <Table
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </Card>
  );
}

/** Occupancy of the slots over the window in 24 buckets, as block characters. */
function occupancy(t: Timeline): number[] {
  const buckets = 24;
  const out = new Array<number>(buckets).fill(0);
  for (const m of t.machines)
    for (const slot of m.slots)
      for (const s of slot.spans) {
        if (s.kind === 'forecast') continue;
        const end = s.end ?? t.nowMinute;
        for (let b = 0; b < buckets; b++) {
          const mid = ((b + 0.5) / buckets) * t.windowMinutes;
          if (mid >= s.start && mid <= end && mid <= t.nowMinute) out[b]! += 1;
        }
      }
  return out;
}

// ---------------------------------------------------------------------------------------------- screens

function Overview(p: P) {
  const { data, ui } = p;
  const o = data.overview;
  const cli = ui.shell.cli;
  const strip = useMemo(() => occupancy(o.timeline), [o.timeline]);
  const lit = data.needsYou.length + data.findings.length;
  return (
    <>
      <section className="c06-hero" aria-labelledby="c06-hero-h">
        <p className="c06-hero__kicker">
          <span aria-hidden="true">◆</span> {ui.sections.pool}
        </p>
        <h2 id="c06-hero-h" className="c06-hero__say">
          {p.nav.header.status}
        </h2>
        <p className="c06-hero__sub">
          <Lit tone="ok">{p.nav.header.live}</Lit>
          <span className="c06-caret" aria-hidden="true">
            ▍
          </span>
        </p>
        <div className="c06-hero__need" data-count={lit}>
          <h3>
            <span className="c06-hero__n">{lit}</span> {ui.shell.needsYou}
          </h3>
          <ul>
            {data.needsYou.map((n) => (
              <li key={n.id} className="c06-need" data-tone="warn">
                <span className="c06-need__t">
                  <Lit tone="warn">{ui.shell.needsYou}</Lit>
                  <span>{n.text}</span>
                </span>
                <Link className="c06-btn c06-btn--hot" to={p.href(n.screen)}>
                  {n.action} <span aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
            {data.findings.map((f) => (
              <li
                key={f.id}
                className="c06-need"
                data-tone={
                  f.severity === 'problem'
                    ? 'problem'
                    : f.severity === 'note'
                      ? 'info'
                      : 'warn'
                }
              >
                <span className="c06-need__t">
                  <Lit
                    tone={
                      f.severity === 'problem'
                        ? 'problem'
                        : f.severity === 'note'
                          ? 'info'
                          : 'warn'
                    }
                  >
                    {ui.sections.doctor}: {f.title}
                  </Lit>
                  <span>{f.text}</span>
                </span>
                <span className="c06-need__fix">{f.fix}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="c06-strip">
        <Tiles tiles={o.countTiles} href={p.href} strip={strip} />
        <Tiles tiles={o.savingsTiles} href={p.href} />
      </div>

      <div className="c06-grid">
        <Card head={o.bestNext} id="c06-best" cliLabel={cli} accent="pink">
          <p className="c06-big">{o.bestNext.line}</p>
          <p className="c06-dim">{o.bestNext.saves}</p>
          <Go item={o.bestNext.link} href={p.href} primary />
        </Card>
        <Card head={o.nextToStart} id="c06-next" cliLabel={cli} accent="cyan">
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="c06-list">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <code>{r.job}</code>
                  <Lit tone={r.tone}>{r.status}</Lit>
                  <span className="c06-dim">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <Go item={o.nextToStart.link} href={p.href} />
        </Card>
        <Card head={o.routing} id="c06-routing" cliLabel={cli} accent="green">
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="c06-tags">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <Go item={o.routing.link} href={p.href} />
        </Card>
      </div>

      <Card head={o.machines} id="c06-machines" cliLabel={cli} accent="pink" wide>
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <Go item={o.machines.addLink} href={p.href} />
          </p>
        ) : (
          <ul className="c06-machines">
            {o.machines.cards.map((c) => {
              const m = data.machines.find((x) => x.id === c.machineId);
              const hot = m?.overBudget === true;
              const off = m?.state === 'offline' || m?.state === 'drained';
              return (
                <li
                  key={c.machineId}
                  className="c06-mach"
                  data-flag={hot ? 'hot' : off ? 'off' : 'ok'}
                >
                  <h3>{c.title}</h3>
                  {c.status ? (
                    <Lit tone={m?.state === 'offline' ? 'problem' : 'warn'}>
                      {c.status}
                    </Lit>
                  ) : null}
                  {hot ? <Lit tone="problem">{ui.overBudget}</Lit> : null}
                  <Segments meter={c.cpu} />
                  <Segments meter={c.memory} />
                  <p className="c06-dim">{c.running}</p>
                  <Go item={c.link} href={p.href} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Chart t={o.timeline} cliLabel={cli} />
    </>
  );
}

function stateTone(state: string, ui: P['ui']): Tone {
  if (state === ui.machineState.offline) return 'problem';
  if (state === ui.machineState.drained) return 'warn';
  if (state === ui.machineState.busy) return 'info';
  return 'ok';
}

function Machines(p: P) {
  const m = p.data.machinesList;
  const cli = p.ui.shell.cli;
  return (
    <>
      <Card head={m.section} id="c06-list" cliLabel={cli} accent="cyan" wide>
        <label className="c06-search">
          <span aria-hidden="true">/</span>
          <span className="c06-sr">{m.search}</span>
          <input type="search" placeholder={m.search} />
        </label>
        <Chips label={m.chips.label} chips={m.chips.chips} cliLabel={cli} />
        <p className="c06-dim">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Table
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rowTone={(i) => {
              const t = stateTone(m.rows[i]!.state, p.ui);
              return t === 'ok' ? undefined : t;
            }}
            rows={m.rows.map((r) => [
              <Link key="l" data-jk to={p.href('machine')}>
                {r.name}
              </Link>,
              r.system,
              r.pool,
              r.budget,
              <Lit key="s" tone={stateTone(r.state, p.ui)}>
                {r.state}
              </Lit>,
            ])}
          />
        )}
      </Card>
      <ul className="c06-machines c06-machines--pool">
        {m.poolCards.map((c) => {
          const mm = p.data.machines.find((x) => x.id === c.machineId);
          return (
            <li
              key={c.machineId}
              className="c06-mach"
              data-flag={mm?.overBudget ? 'hot' : 'ok'}
            >
              <h3>{c.title}</h3>
              <Segments meter={c.cpu} />
              <Segments meter={c.memory} />
              <Go item={c.link} href={p.href} />
            </li>
          );
        })}
      </ul>
      <div className="c06-actions">
        <Go item={m.primary} href={p.href} primary />
      </div>
    </>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c06-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c06-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="c06-tiles c06-tiles--small">
          {b.tiles.map((t) => (
            <div key={t.id} className="c06-tile" data-tone={t.tone}>
              <dt>{t.label}</dt>
              <dd className="c06-tile__num">
                <strong>{t.value}</strong>
                {t.unit ? <span className="c06-tile__unit">{t.unit}</span> : null}
              </dd>
              {t.note ? <dd className="c06-dim">{t.note}</dd> : null}
            </div>
          ))}
        </dl>
      );
    case 'table': {
      const t = (
        <Table
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
      return b.rows.length > 12 ? (
        <details className="c06-fold">
          <summary>
            {b.caption} · {b.rows.length}
          </summary>
          {t}
        </details>
      ) : (
        t
      );
    }
    case 'choice':
      return (
        <fieldset className="c06-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="c06-opt">
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small className="c06-dim"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c06-field">
          <span>{b.label}</span>
          <span className="c06-field__in">
            <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? <span className="c06-dim">{b.unit}</span> : null}
          </span>
          {b.help ? <small className="c06-dim">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="c06-opt c06-opt--switch">
          <input type="checkbox" defaultChecked={b.on} />
          <span>
            <strong>{b.label}</strong> <span className="c06-dim">{b.text}</span>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="c06-opt">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="c06-dim"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <button
          type="button"
          className={b.danger ? 'c06-btn c06-btn--danger' : 'c06-btn c06-btn--ghost'}
        >
          {b.label}
        </button>
      );
  }
}

const ACCENTS = ['cyan', 'pink', 'green', 'violet', 'amber'] as const;

function MachineScreen(p: P) {
  const m = p.data.machinePage;
  return (
    <>
      <div className="c06-bar">
        <button type="button" className="c06-btn c06-btn--danger">
          {m.stop}
        </button>
        <p className="c06-dim">{m.hint}</p>
      </div>
      <div className="c06-split">
        <nav className="c06-index" aria-label={p.ui.shell.youAreHere}>
          <ol>
            {m.sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#c06-${s.id}`}>
                  <span aria-hidden="true">{i + 1}</span> {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="c06-stack">
          {m.sections.map((s, i) => (
            <section
              key={s.id}
              id={`c06-${s.id}`}
              className="c06-card"
              data-accent={ACCENTS[i % ACCENTS.length]}
              aria-labelledby={`c06-${s.id}-h`}
            >
              <header className="c06-card__head">
                <h2 id={`c06-${s.id}-h`}>
                  <span className="c06-card__n" aria-hidden="true">
                    {i + 1}
                  </span>
                  {s.title}
                </h2>
              </header>
              {s.blocks.map((b, j) => (
                <BlockView key={`${s.id}-${j}`} b={b} />
              ))}
            </section>
          ))}
        </div>
      </div>
      <div className="c06-save">
        <span className="c06-dim">{m.saveBar.unsaved}</span>
        <button type="button" className="c06-btn c06-btn--ghost" disabled>
          {m.saveBar.cancel}
        </button>
        <button type="button" className="c06-btn c06-btn--hot" disabled>
          {m.saveBar.save}
        </button>
      </div>
    </>
  );
}

function PoolScreen(p: P) {
  const o = p.data.pool;
  const cli = p.ui.shell.cli;
  return (
    <>
      <Tiles tiles={o.tiles} href={p.href} />
      <Card head={o.queuePlan} id="c06-queue" cliLabel={cli} accent="amber" wide>
        <Go item={o.queuePlan.link} href={p.href} />
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Table
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rowTone={(i) => (o.queuePlan.rows[i]!.needsYou ? 'warn' : undefined)}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <code>{r.job}</code>
                <small className="c06-dim">
                  {' '}
                  {r.repository} {r.runId}
                </small>
              </>,
              <>
                {r.why} {r.needsYou ? <Lit tone="warn">{r.needsYou}</Lit> : null}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Card>
      <div className="c06-grid c06-grid--two">
        <Card head={o.running} id="c06-running" cliLabel={cli} accent="green">
          {o.running.rows.length === 0 ? (
            <p>{o.running.empty}</p>
          ) : (
            <Table
              caption={o.running.caption}
              columns={o.running.columns}
              rowKey={(i) => o.running.rows[i]!.id}
              rows={o.running.rows.map((r) => [
                <Link key="l" data-jk to={p.href('jobs')}>
                  {r.job}
                </Link>,
                r.place,
                <Lit key="s" tone={r.tone}>
                  {r.state}
                </Lit>,
                r.timer,
              ])}
            />
          )}
        </Card>
        <Card head={o.routing} id="c06-labels" cliLabel={cli} accent="cyan">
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
        </Card>
      </div>
    </>
  );
}

function JobsScreen(p: P) {
  const j = p.data.jobsList;
  const cli = p.ui.shell.cli;
  return (
    <>
      <Card head={j.section} id="c06-jobs" cliLabel={cli} accent="cyan" wide>
        <Chips label={j.stateChips.label} chips={j.stateChips.chips} cliLabel={cli} />
        <div className="c06-tools">
          <div role="group" aria-label={j.view.label} className="c06-keys">
            {j.view.options.map((o) => (
              <button
                key={o.id}
                type="button"
                className="c06-key"
                aria-pressed={o.current}
              >
                {o.label}
              </button>
            ))}
          </div>
          <label className="c06-search">
            <span aria-hidden="true">/</span>
            <span className="c06-sr">{j.search.label}</span>
            <input type="search" placeholder={j.search.placeholder} />
          </label>
        </div>
        <details className="c06-fold" open>
          <summary>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="c06-filters">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c06-field">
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
        <p className="c06-dim">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{p.ui.empty.jobs}</p>
        ) : (
          <Table
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rowTone={(i) => {
              const t = j.rows[i]!.tone;
              return t === 'problem' || t === 'warn' ? t : undefined;
            }}
            rows={j.rows.map((r) => [
              <>
                <code>{r.name}</code>
                <small className="c06-dim">
                  {' '}
                  {r.repository} {r.runId}
                </small>
              </>,
              <Lit key="s" tone={r.tone}>
                {r.status}
              </Lit>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c06-why">
                  <summary>{j.why}</summary>
                  <span>{r.why}</span>
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p className="c06-dim">{j.footer}</p>
      </Card>
      <div className="c06-actions">
        <button type="button" className="c06-btn c06-btn--ghost">
          {j.export}
        </button>
      </div>
    </>
  );
}

function RepositoriesScreen(p: P) {
  const r = p.data.repoSetup;
  const cli = p.ui.shell.cli;
  return (
    <>
      <Tiles tiles={r.tiles} href={p.href} />
      <p className="c06-note">
        <Lit tone="warn">{r.note.text}</Lit>
        <button type="button" className="c06-btn c06-btn--ghost">
          {r.note.action}
        </button>
      </p>
      <div className="c06-grid c06-grid--two">
        {r.groups.map((g, gi) =>
          g.rows.length === 0 && g.id === 'needs-you' ? null : (
            <Card
              key={g.id}
              head={g.section}
              id={`c06-${g.id}`}
              cliLabel={cli}
              accent={g.id === 'not-using' ? 'amber' : gi === 0 ? 'green' : 'cyan'}
            >
              {g.action ? (
                <button
                  type="button"
                  className="c06-btn c06-btn--ghost"
                  disabled
                  title={g.action.locked ?? undefined}
                >
                  {g.action.label}
                </button>
              ) : null}
              {g.rows.length === 0 ? (
                <p>{g.empty}</p>
              ) : (
                <ul className="c06-ticks">
                  {g.rows.map((row) => (
                    <li key={row.id} data-off={g.id === 'not-using'}>
                      <label className="c06-opt">
                        <input type="checkbox" disabled={row.locked !== null} />
                        <span>{row.name}</span>
                      </label>
                      {row.aside ? <small className="c06-dim">{row.aside}</small> : null}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ),
        )}
      </div>
      <div className="c06-save">
        <span className="c06-dim">{r.actionBar.selected}</span>
        <button type="button" className="c06-btn c06-btn--ghost">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c06-btn c06-btn--hot"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </div>
      <div className="c06-grid c06-grid--two">
        <Card head={r.githubApp} id="c06-app" cliLabel={cli} accent="violet">
          <dl className="c06-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card head={r.switchPane} id="c06-switch" cliLabel={cli} accent="pink">
          <p>{r.switchPane.text}</p>
          <button type="button" className="c06-btn c06-btn--hot">
            {r.switchPane.button}
          </button>
        </Card>
      </div>
    </>
  );
}

function SuggestionsScreen(p: P) {
  const s = p.data.suggestions;
  const cli = p.ui.shell.cli;
  return (
    <>
      <div role="group" aria-label={s.views.label} className="c06-keys c06-keys--big">
        {s.views.options.map((o) => (
          <button key={o.id} type="button" className="c06-key" aria-pressed={o.current}>
            {o.label}
          </button>
        ))}
      </div>
      <Chips label={s.projects.label} chips={s.projects.chips} cliLabel={cli} />
      <Card head={s.section} id="c06-sugg" cliLabel={cli} accent="pink" wide>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Table
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              <span key="r" className="c06-rank">
                {r.rank}
              </span>,
              <>
                <strong>{r.title}</strong>
                <br />
                <small className="c06-dim">
                  {r.fixLabel} {r.fix}
                </small>
              </>,
              r.sure,
              <span key="v" className="c06-save-n">
                {r.saves}
              </span>,
              r.who,
            ])}
          />
        )}
      </Card>
      <div className="c06-actions">
        <button type="button" className="c06-btn c06-btn--hot">
          {s.primary}
        </button>
      </div>
    </>
  );
}

function AddMachine({ data, ui, wizardState, wizardHref }: P) {
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const running = st.id === 'running';
  return (
    <>
      <nav aria-label={w2.stateLabel}>
        <ul className="c06-keys">
          {(Object.keys(w.states) as (keyof typeof w.states)[]).map((k) => (
            <li key={k}>
              <Link
                className="c06-key"
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <section className="c06-card" data-accent="violet" aria-labelledby="c06-steps">
        <h2 id="c06-steps" className="c06-sr">
          {w2.steps}
        </h2>
        <ol className="c06-steps">
          {w.steps.map((s, i) => (
            <li
              key={s.id}
              aria-current={i === st.current ? 'step' : undefined}
              data-st={i < st.current ? 'past' : i === st.current ? 'now' : 'later'}
              data-failed={st.id === 'failed' && i === st.current}
            >
              <span className="c06-steps__n" aria-hidden="true">
                {i < st.current ? '✓' : i + 1}
              </span>
              <strong>{s.name}</strong>
              <span className="c06-dim">{s.line}</span>
            </li>
          ))}
        </ol>
      </section>
      <p className="c06-big" data-failed={st.id === 'failed'}>
        {st.id === 'failed' ? (
          <Lit tone="problem">{st.line}</Lit>
        ) : st.id === 'done' ? (
          <Lit tone="ok">{st.line}</Lit>
        ) : (
          st.line
        )}
      </p>
      {st.current <= 1 || st.current === 3 ? (
        <div className="c06-grid c06-grid--two">
          <section className="c06-card" data-accent="cyan" aria-labelledby="c06-sys">
            <h2 id="c06-sys">{w2.system}</h2>
            <fieldset className="c06-choice">
              <legend className="c06-sr">{w2.system}</legend>
              {w.systems.map((s, i) => (
                <label key={s.id} className="c06-opt">
                  <input
                    type="radio"
                    name="c06-system"
                    defaultChecked={i === 0}
                    disabled={running}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
            <h2 id="c06-how">{w2.how}</h2>
            <fieldset className="c06-choice">
              <legend className="c06-sr">{w2.how}</legend>
              {w.methods.map((m, i) => (
                <label key={m.id} className="c06-opt">
                  <input
                    type="radio"
                    name="c06-how"
                    defaultChecked={i === 0}
                    disabled={running}
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </fieldset>
          </section>
          <section className="c06-card" data-accent="pink" aria-labelledby="c06-cmd">
            <h2 id="c06-cmd">{w2.command}</h2>
            <pre className="c06-term">
              <span aria-hidden="true">❯ </span>
              {w.joinCommand.linux}
              <span className="c06-caret" aria-hidden="true">
                ▍
              </span>
            </pre>
            <p>
              {w2.oneTimeCode}: <code className="c06-code">{w.oneTimeCode}</code>
            </p>
            <p className="c06-dim">{w.codeLine}</p>
          </section>
        </div>
      ) : null}
      <section className="c06-card" data-accent="green" aria-labelledby="c06-live">
        <h2 id="c06-live">{w2.live}</h2>
        <ol className="c06-progress">
          {st.progress.map((q) => (
            <li key={q.name} data-status={q.status}>
              <Lit
                tone={
                  q.status === 'done'
                    ? 'ok'
                    : q.status === 'failed'
                      ? 'problem'
                      : q.status === 'active'
                        ? 'info'
                        : 'off'
                }
              >
                {q.name}
              </Lit>
              <span className="c06-dim">{q.status}</span>
            </li>
          ))}
        </ol>
      </section>
      <div className="c06-actions">
        {st.stop ? (
          <button type="button" className="c06-btn c06-btn--danger">
            {st.stop}
          </button>
        ) : null}
        <button
          type="button"
          className="c06-btn c06-btn--hot"
          disabled={running}
          aria-busy={running}
        >
          {running ? (
            <span aria-hidden="true" className="c06-spin">
              ◐{' '}
            </span>
          ) : null}
          {st.primary}
        </button>
      </div>
    </>
  );
}

const BODIES: Record<ScreenId, (p: P) => ReactNode> = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
};

// ---------------------------------------------------------------------------------------------- frame

function NavEntry({ item, cls }: { item: NavAreaItem | NavSubItem; cls: string }) {
  if (item.href === null)
    return (
      <span className={cls} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={cls} to={item.href} aria-current={item.current ? 'page' : undefined}>
      {item.label}
    </Link>
  );
}

function Palette({ p, onClose }: { p: P; onClose: () => void }) {
  const [q, setQ] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const list = p.nav.commands.filter((c) =>
    c.label.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div
      className="c06-pal"
      role="dialog"
      aria-modal="true"
      aria-label={p.ui.shell.commandsTitle}
    >
      <button
        type="button"
        className="c06-pal__back"
        tabIndex={-1}
        aria-label={p.ui.shell.menuClose}
        onClick={onClose}
      />
      <div className="c06-pal__box">
        <label className="c06-pal__q">
          <span aria-hidden="true">❯</span>
          <input
            ref={ref}
            type="search"
            value={q}
            placeholder={p.ui.shell.commandsSearch}
            aria-label={p.ui.shell.commandsSearch}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {list.length === 0 ? (
          <p className="c06-dim">{p.ui.shell.commandsEmpty}</p>
        ) : (
          <ul>
            {list.map((c) => (
              <li key={c.id}>
                {c.href ? (
                  <Link to={c.href} onClick={onClose}>
                    <span>{c.label}</span>
                    <small>{c.hint}</small>
                    <code>{c.realPath}</code>
                  </Link>
                ) : (
                  <span aria-disabled="true" className="c06-pal__off">
                    <span>{c.label}</span>
                    <small>{c.hint}</small>
                    <code>{c.realPath}</code>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="c06-btn c06-btn--ghost" onClick={onClose}>
          {p.ui.shell.menuClose} <kbd>{'Esc'}</kbd>
        </button>
      </div>
    </div>
  );
}

export default function Concept(p: P) {
  const { data, ui, nav, screen } = p;
  const [menu, setMenu] = useState(false);
  const [pal, setPal] = useState(false);
  const Body = BODIES[screen];
  const head = data.pages[screen];
  const h = nav.header;

  useEffect(() => {
    setMenu(false);
  }, [screen, nav.place.words]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPal((o) => !o);
      } else if (e.key === 'Escape') {
        setPal(false);
        setMenu(false);
      } else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '/') {
          const s = document.querySelector<HTMLInputElement>('.c06 input[type="search"]');
          if (s) {
            e.preventDefault();
            s.focus();
          }
        } else if (e.key === 'j' || e.key === 'k') {
          const items = Array.from(
            document.querySelectorAll<HTMLElement>('.c06 [data-jk]'),
          );
          if (items.length === 0) return;
          const at = items.indexOf(document.activeElement as HTMLElement);
          const next =
            e.key === 'j' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
          items[next]?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="c06-frame">
      <header className="c06-header">
        <span className="c06-logo">
          <span aria-hidden="true">◆</span>{' '}
          <span className="c06-logo__t">{h.product}</span>
        </span>
        <span className="c06-header__state">
          <Lit tone="ok">{h.status}</Lit>
          <Lit tone="info">{h.live}</Lit>
        </span>
        <span className="c06-header__user">
          <button
            type="button"
            className="c06-btn c06-btn--ghost"
            aria-haspopup="dialog"
            onClick={() => setPal(true)}
          >
            {ui.shell.commands} <kbd>{ui.shell.paletteHint}</kbd>
          </button>
          <button type="button" className="c06-btn c06-btn--ghost">
            <span aria-hidden="true">◍</span> {h.login}
          </button>
        </span>
      </header>
      {pal ? <Palette p={p} onClose={() => setPal(false)} /> : null}

      <div className="c06-menu">
        <button
          type="button"
          className="c06-btn c06-btn--ghost c06-menu__toggle"
          aria-expanded={menu}
          aria-controls="c06-areas"
          onClick={() => setMenu((o) => !o)}
        >
          <span aria-hidden="true">☰</span>{' '}
          {menu ? ui.shell.menuClose : `${ui.shell.menuHere}: ${nav.area.label}`}
        </button>
        <nav
          id="c06-areas"
          className="c06-areas"
          aria-label={ui.shell.areas}
          data-open={menu}
        >
          <ul>
            {nav.areas.map((a, i) => (
              <li key={a.id}>
                <NavEntry item={a} cls="c06-area" />
                <span className="c06-area__n" aria-hidden="true">
                  {i + 1}
                </span>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <main id="screen" tabIndex={-1} className="c06-main">
        {nav.trail.length > 0 ? (
          <nav aria-label={ui.shell.youAreHere}>
            <ol className="c06-trail">
              {nav.trail.map((c, i) => (
                <li key={`${c.label}-${i}`}>
                  {c.href ? (
                    <Link to={c.href}>{c.label}</Link>
                  ) : (
                    <span aria-current={i === nav.trail.length - 1 ? 'page' : undefined}>
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <div className="c06-title">
          <h1>{head.title}</h1>
          <Cli cli={head.cli} label={ui.shell.cli} />
        </div>
        {head.lead ? <p className="c06-lead">{head.lead}</p> : null}
        {nav.sub.length > 0 ? (
          <nav className="c06-subs" aria-label={nav.subLabel}>
            <ul>
              {nav.sub.map((x) => (
                <li key={x.id}>
                  <NavEntry item={x} cls="c06-sub" />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <Body {...p} />
      </main>

      <footer className="c06-foot">
        <p className="c06-dim">
          {ui.asOfLabel} {data.asOf}
        </p>
        <ul className="c06-hints" aria-label={ui.shell.keys}>
          {nav.keys.map((k) => (
            <li key={k.key}>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
