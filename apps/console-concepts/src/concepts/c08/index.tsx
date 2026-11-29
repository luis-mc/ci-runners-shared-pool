// Concept 08, Teletype: a line printer. Warm paper with green-bar tables and one red in light mode, carbon paper in
// dark. Rules are made of dashes and equals signs, column rulers sit above tables, the chart is a printed plot of
// characters, the page has a perforated tractor edge. Every word comes from ConceptProps (data.ts).
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type {
  Block,
  Chip,
  Column,
  Meter,
  PageLink,
  SectionHead,
  Tile,
  Timeline,
  TimelineSlot,
  TimelineState,
  Tone,
} from '../../data.ts';
import type { ConceptProps, NavAreaItem, NavSubItem } from '../../screens.ts';
import './style.css';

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

const rep = (ch: string, n: number) => ch.repeat(Math.max(0, n));
/** A rule of one character, wider than any page: the box clips it. */
const RULE_EQ = rep('=', 400);
const RULE_DASH = rep('-', 400);
const RULER = Array.from({ length: 60 }, (_, i) => `----+----${(i + 1) % 10}`).join('');

// ---------------------------------------------------------------------------------------------- small parts

function Rule({ kind }: { kind: 'eq' | 'dash' }) {
  return (
    <div className={`c08-rule c08-rule--${kind}`} aria-hidden="true">
      {kind === 'eq' ? RULE_EQ : RULE_DASH}
    </div>
  );
}

/** A state: glyph and word, never colour alone. */
function St({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c08-st" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

/** The print head: a block that blinks on a live line. */
function Head() {
  return (
    <span className="c08-head" aria-hidden="true">
      ▌
    </span>
  );
}

function Cmd({ cli }: { cli: string | null }) {
  if (!cli) return null;
  return (
    <code className="c08-cmd">
      <span aria-hidden="true">$ </span>
      {cli}
    </code>
  );
}

function PageLinkItem({
  item,
  href,
  primary,
}: {
  item: PageLink;
  href: P['href'];
  primary?: boolean | undefined;
}) {
  const cls = primary ? 'c08-btn c08-btn--primary' : 'c08-link';
  if (item.screen === null)
    return (
      <span className={cls} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={cls} to={href(item.screen)}>
      {item.label}
    </Link>
  );
}

/** A section: a form feed, a numbered title, its count, the command that printed it. */
function Sec({
  head,
  n,
  id,
  children,
  className,
}: {
  head: Pick<SectionHead, 'title' | 'count' | 'hint' | 'cli'>;
  n: number;
  id: string;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <section className={`c08-sec ${className ?? ''}`} aria-labelledby={id}>
      <div className="c08-ff" aria-hidden="true">
        <span>^L</span>
      </div>
      <header className="c08-sec__head">
        <h2 id={id}>
          <span className="c08-sec__n" aria-hidden="true">
            {String(n).padStart(2, '0')}
          </span>
          {head.title}
          {head.count === null ? null : (
            <span className="c08-sec__count"> {head.count}</span>
          )}
        </h2>
        <Cmd cli={head.cli} />
      </header>
      {head.hint ? <p className="c08-hint">{head.hint}</p> : null}
      {children}
    </section>
  );
}

/** Totals as a report prints them: label, dot leaders, the figure. */
function Totals({ tiles, href }: { tiles: readonly Tile[]; href: P['href'] }) {
  return (
    <dl className="c08-totals">
      {tiles.map((t) => (
        <div key={t.id} className="c08-totals__row" data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="c08-totals__fig">
            <span className="c08-totals__lead" aria-hidden="true" />
            <strong>{t.value}</strong>
            {t.unit ? <span className="c08-totals__unit"> {t.unit}</span> : null}
          </dd>
          {t.note ? <dd className="c08-totals__note">{t.note}</dd> : null}
          {t.link ? (
            <dd className="c08-totals__link">
              <PageLinkItem item={t.link} href={href} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function Facts({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="c08-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className="c08-facts__lead" aria-hidden="true" />
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div role="group" aria-label={label} className="c08-chips">
      {chips.map((c) => (
        <span key={c.id} className="c08-chip">
          <button type="button" aria-pressed={c.current}>
            {c.label}
            {c.count === null ? '' : ` ${c.count}`}
          </button>
          <Cmd cli={c.cli} />
        </span>
      ))}
    </div>
  );
}

/** A meter printed in characters; the words say the same. */
function Gauge({
  meter,
  budget,
  bad,
}: {
  meter: Meter;
  budget?: number | undefined;
  bad?: boolean | undefined;
}) {
  const cells = 20;
  const filled = meter.percent === null ? 0 : Math.round((meter.percent / 100) * cells);
  const mark = budget === undefined ? -1 : Math.round((budget / 100) * cells);
  return (
    <div className="c08-gauge" data-bad={bad ? 'true' : undefined}>
      <span className="c08-gauge__label">{meter.label}</span>
      <span
        className="c08-gauge__bar"
        role="img"
        aria-label={`${meter.label} ${meter.text}`}
      >
        <span aria-hidden="true">
          [
          {Array.from({ length: cells }, (_, i) =>
            i === mark ? '|' : i < filled ? '█' : '·',
          ).join('')}
          ]
        </span>
      </span>
      <span className="c08-gauge__text">
        {meter.percent === null ? '—' : `${meter.percent}%`} {meter.text}
      </span>
    </div>
  );
}

/** A real table with a column ruler above it, green-bar bands, and a stacked form on a phone. */
function Table({
  caption,
  columns,
  rows,
  rowKey,
  rowMark,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  rowMark?: ((i: number) => boolean) | undefined;
}) {
  return (
    <div className="c08-table">
      <div className="c08-ruler" aria-hidden="true">
        {RULER}
      </div>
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
            <tr key={rowKey(i)} data-mark={rowMark?.(i) ? 'true' : undefined}>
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

// ---------------------------------------------------------------------------------------------- printed plot

const FILL: Record<TimelineState, string> = {
  running: '█',
  waiting_runner: '░',
  waiting_room: '░',
  reserved: '▒',
  forecast: '░',
  no_runner_fits: '╳',
  timer_ran_out: '▓',
  done: '▒',
  failed: '▓',
};

function plotCells(slot: TimelineSlot, t: Timeline, cols: number): string[] {
  const at = (minute: number) =>
    Math.max(0, Math.min(cols - 1, Math.floor((minute / t.windowMinutes) * cols)));
  const cells: string[] = Array.from({ length: cols }, () => '·');
  for (const s of slot.spans) {
    if (s.waitFrom !== null)
      for (let c = at(s.waitFrom); c < at(s.start); c += 1) cells[c] = '┈';
    const endMinute = s.end ?? (s.kind === 'running' ? t.nowMinute : s.start);
    const from = at(s.start);
    const to = Math.max(from, at(endMinute));
    for (let c = from; c <= to; c += 1) cells[c] = FILL[s.state];
    cells[from] = s.glyph;
  }
  return cells;
}

/** The chart as a printed plot: one line per slot, a now column, the same rows as a table. */
function Plot({ t, n }: { t: Timeline; n: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(60);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => {
      const w = el.clientWidth;
      const label = w < 520 ? 0 : 8;
      setCols(Math.max(24, Math.min(120, Math.floor(w / 7.9) - label - 2)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const nowCol = Math.floor((t.nowMinute / t.windowMinutes) * cols);
  const axis = useMemo(() => {
    const cells: string[] = Array.from({ length: cols }, () => ' ');
    for (const k of t.ticks) {
      const c = Math.floor((k.minute / t.windowMinutes) * cols);
      [...k.label].forEach((ch, i) => {
        if (c + i < cols) cells[c + i] = ch;
      });
    }
    return cells.join('');
  }, [t, cols]);
  return (
    <Sec head={t.section} n={n} id="c08-plot">
      <div className="c08-plot" ref={box}>
        <div role="img" aria-label={t.label}>
          <div className="c08-plot__line c08-plot__axis" aria-hidden="true">
            <span className="c08-plot__label">{t.nowLabel}</span>
            <span className="c08-plot__track">
              {axis}
              <span
                className="c08-plot__nowtag"
                style={{ '--col': nowCol } as CSSProperties}
              >
                ▼
              </span>
            </span>
          </div>
          {t.machines.map((m) => (
            <div key={m.machineId} className="c08-plot__machine">
              <h3>{m.name}</h3>
              {[...m.slots, m.waiting].map((slot) => {
                const cells = plotCells(slot, t, cols);
                return (
                  <div key={slot.id} className="c08-plot__line" aria-hidden="true">
                    <span className="c08-plot__label">{slot.label}</span>
                    <span className="c08-plot__track">
                      {cells.slice(0, nowCol).join('')}
                      <span className="c08-plot__now">┃</span>
                      {cells.slice(nowCol + 1).join('')}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className="c08-legend">
          <span>{t.legendTitle}:</span>{' '}
          {t.legend.map((l) => (
            <span key={l.state} className="c08-legend__item">
              <span aria-hidden="true">{l.glyph}</span> {l.word}
            </span>
          ))}
        </p>
        <p className="c08-hint">{t.hint}</p>
        <details className="c08-details">
          <summary>{t.showAsTable}</summary>
          <Table
            caption={t.label}
            columns={t.columns}
            rowKey={(i) => t.rows[i]!.id}
            rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
          />
        </details>
      </div>
    </Sec>
  );
}

// ---------------------------------------------------------------------------------------------- screens

type Body = Pick<P, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

const MACHINE_TONE = {
  online: 'ok',
  busy: 'info',
  drained: 'warn',
  offline: 'problem',
} as const;

function Attention({ data, ui, href, n }: Body & { n: number }) {
  const sevTone = { problem: 'problem', 'needs-you': 'warn', note: 'info' } as const;
  return (
    <div className="c08-attn">
      <Sec
        head={{
          title: ui.sections.needsYou,
          count: data.needsYou.length,
          hint: null,
          cli: null,
        }}
        n={n}
        id="c08-needs"
        className="c08-sec--alert"
      >
        {data.needsYou.length === 0 ? (
          <p>{ui.empty.needsYou}</p>
        ) : (
          <ul className="c08-notices">
            {data.needsYou.map((x) => (
              <li key={x.id}>
                <span className="c08-flag">
                  <span aria-hidden="true">{GLYPH.warn}</span> {ui.shell.needsYou}
                </span>
                <span className="c08-notices__text">{x.text}</span>
                <Link className="c08-btn" to={href(x.screen)}>
                  {x.action}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Sec>
      <Sec
        head={{
          title: ui.sections.doctor,
          count: data.findings.length,
          hint: null,
          cli: data.nav.areas.find((a) => a.id === 'doctor')?.cli ?? null,
        }}
        n={n + 1}
        id="c08-doctor"
      >
        {data.findings.length === 0 ? (
          <p>{ui.empty.findings}</p>
        ) : (
          <ul className="c08-findings">
            {data.findings.map((f) => (
              <li key={f.id} data-sev={f.severity}>
                <St tone={sevTone[f.severity]}>
                  <strong>{ui.severity[f.severity]}</strong>
                </St>
                <span className="c08-findings__title">{f.title}</span>
                <span className="c08-findings__text">{f.text}</span>
                <span className="c08-findings__fix">{f.fix}</span>
              </li>
            ))}
          </ul>
        )}
      </Sec>
    </div>
  );
}

function Overview(p: Body) {
  const { data, ui, href } = p;
  const o = data.overview;
  return (
    <>
      <Attention {...p} n={1} />
      <div className="c08-twin">
        <Sec
          head={{ title: ui.sections.pool, count: null, hint: null, cli: null }}
          n={3}
          id="c08-totals"
        >
          <Totals tiles={o.countTiles} href={href} />
          <Rule kind="dash" />
          <Totals tiles={o.savingsTiles} href={href} />
        </Sec>
        <Sec head={o.bestNext} n={4} id="c08-best">
          <p className="c08-big">{o.bestNext.line}</p>
          <p>{o.bestNext.saves}</p>
          <p>
            <PageLinkItem item={o.bestNext.link} href={href} primary />
          </p>
        </Sec>
      </div>
      <Sec head={o.machines} n={5} id="c08-machines">
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <PageLinkItem item={o.machines.addLink} href={href} />
          </p>
        ) : (
          <ul className="c08-slips">
            {o.machines.cards.map((c) => {
              const m = data.machines.find((x) => x.id === c.machineId);
              const tone: Tone = m ? MACHINE_TONE[m.state] : 'ok';
              return (
                <li key={c.machineId} className="c08-slip" data-tone={tone}>
                  <h3>
                    <St tone={tone}>{c.title}</St>
                  </h3>
                  {c.status ? (
                    <p className="c08-slip__state">
                      <St tone={tone}>
                        <strong>{c.status}</strong>
                      </St>
                    </p>
                  ) : null}
                  {m?.overBudget ? (
                    <p className="c08-slip__state">
                      <St tone="problem">
                        <strong>{ui.overBudget}</strong>
                      </St>
                    </p>
                  ) : null}
                  <Gauge meter={c.cpu} budget={m?.loadBudget} bad={m?.overBudget} />
                  <Gauge meter={c.memory} budget={m?.memoryBudget} bad={m?.overBudget} />
                  {c.running ? <p className="c08-slip__run">{c.running}</p> : null}
                  <p>
                    <PageLinkItem item={c.link} href={href} />
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Sec>
      <div className="c08-twin">
        <Sec head={o.nextToStart} n={6} id="c08-next">
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ol className="c08-lines">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <code>{r.job}</code>
                  <St tone={r.tone}>{r.status}</St>
                  <span className="c08-lines__when">{r.when}</span>
                </li>
              ))}
            </ol>
          )}
          <p>
            <PageLinkItem item={o.nextToStart.link} href={href} />
          </p>
        </Sec>
        <Sec head={o.routing} n={7} id="c08-routing">
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="c08-labels">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <p>
            <PageLinkItem item={o.routing.link} href={href} />
          </p>
        </Sec>
      </div>
      <Plot t={o.timeline} n={8} />
    </>
  );
}

function Machines({ data, href, ui }: Body) {
  const m = data.machinesList;
  return (
    <>
      <Sec head={m.section} n={1} id="c08-machines">
        <label className="c08-field">
          <span>{m.search}</span>
          <input type="search" />
        </label>
        <Chips label={m.chips.label} chips={m.chips.chips} />
        <p className="c08-count">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Table
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rowMark={(i) => {
              const x = data.machines.find((y) => y.id === m.rows[i]!.id);
              return x?.state === 'offline' || x?.overBudget === true;
            }}
            rows={m.rows.map((r) => {
              const x = data.machines.find((y) => y.id === r.id);
              const tone: Tone = x ? MACHINE_TONE[x.state] : 'ok';
              return [
                <Link key="l" className="c08-link" to={href('machine')}>
                  {r.name}
                </Link>,
                r.system,
                r.pool,
                r.budget,
                <span key="s">
                  <St tone={tone}>{r.state}</St>
                  {x?.overBudget ? (
                    <>
                      <br />
                      <St tone="problem">{ui.overBudget}</St>
                    </>
                  ) : null}
                </span>,
              ];
            })}
          />
        )}
      </Sec>
      <ul className="c08-slips">
        {m.poolCards.map((c) => {
          const x = data.machines.find((y) => y.id === c.machineId);
          return (
            <li key={c.machineId} className="c08-slip">
              <h3>{c.title}</h3>
              <Gauge meter={c.cpu} budget={x?.loadBudget} bad={x?.overBudget} />
              <Gauge meter={c.memory} budget={x?.memoryBudget} bad={x?.overBudget} />
              <p>
                <PageLinkItem item={c.link} href={href} />
              </p>
            </li>
          );
        })}
      </ul>
      <p className="c08-actions">
        <PageLinkItem item={m.primary} href={href} primary />
      </p>
    </>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return <Facts rows={b.rows} />;
    case 'text':
      return <p className={b.muted ? 'c08-hint' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="c08-strip">
          {b.tiles.map((t) => (
            <div key={t.id}>
              <dt>{t.label}</dt>
              <dd>
                <strong>{t.value}</strong>
                {t.unit ? ` ${t.unit}` : ''}
              </dd>
              {t.note ? <dd className="c08-hint">{t.note}</dd> : null}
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
        <fieldset className="c08-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="c08-tick">
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small className="c08-hint"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c08-field">
          <span>{b.label}</span>
          <span className="c08-field__in">
            <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? <span>{b.unit}</span> : null}
          </span>
          {b.help ? <small className="c08-hint">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="c08-tick c08-tick--box">
          <input type="checkbox" defaultChecked={b.on} />
          <span>
            {b.label} <small className="c08-hint">{b.text}</small>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="c08-tick c08-tick--box">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="c08-hint"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <button
            type="button"
            className={b.danger ? 'c08-btn c08-btn--danger' : 'c08-btn'}
          >
            {b.label}
          </button>
        </p>
      );
  }
}

function MachineScreen({ data }: Body) {
  const m = data.machinePage;
  return (
    <div className="c08-machine">
      <nav className="c08-index" aria-label={data.pages.machine.title}>
        <ol>
          {m.sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#c08-${s.id}`}>
                <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span> {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="c08-machine__body">
        <p className="c08-stop">
          <button type="button" className="c08-btn">
            {m.stop}
          </button>
          <span className="c08-hint">{m.hint}</span>
        </p>
        {m.sections.map((s, i) => (
          <Sec
            key={s.id}
            head={{ title: s.title, count: null, hint: null, cli: null }}
            n={i + 1}
            id={`c08-${s.id}`}
          >
            <div className="c08-blocks">
              {s.blocks.map((b, j) => (
                <BlockView key={`${s.id}-${j}`} b={b} />
              ))}
            </div>
          </Sec>
        ))}
        <div className="c08-savebar">
          <span>
            <Head /> {m.saveBar.unsaved}
          </span>
          <button type="button" className="c08-btn" disabled>
            {m.saveBar.cancel}
          </button>
          <button type="button" className="c08-btn c08-btn--primary" disabled>
            {m.saveBar.save}
          </button>
        </div>
      </div>
    </div>
  );
}

function PoolScreen({ data, href }: Body) {
  const o = data.pool;
  return (
    <>
      <Sec
        head={{ title: data.pages.pool.title, count: null, hint: null, cli: null }}
        n={1}
        id="c08-pool-totals"
      >
        <Totals tiles={o.tiles} href={href} />
      </Sec>
      <Sec head={o.queuePlan} n={2} id="c08-queue">
        <p>
          <PageLinkItem item={o.queuePlan.link} href={href} />
        </p>
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Table
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rowMark={(i) => o.queuePlan.rows[i]!.needsYou !== null}
            rows={o.queuePlan.rows.map((r) => [
              String(r.position).padStart(2, '0'),
              <span key="j">
                <code>{r.job}</code>
                <br />
                <small>
                  {r.repository} {r.runId}
                </small>
              </span>,
              <span key="w">
                {r.why}
                {r.needsYou ? (
                  <>
                    <br />
                    <span className="c08-flag">
                      <span aria-hidden="true">{GLYPH.warn}</span> {r.needsYou}
                    </span>
                  </>
                ) : null}
              </span>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Sec>
      <div className="c08-twin">
        <Sec head={o.running} n={3} id="c08-running">
          {o.running.rows.length === 0 ? (
            <p>{o.running.empty}</p>
          ) : (
            <Table
              caption={o.running.caption}
              columns={o.running.columns}
              rowKey={(i) => o.running.rows[i]!.id}
              rows={o.running.rows.map((r) => [
                <Link key="l" className="c08-link" to={href('jobs')}>
                  {r.job}
                </Link>,
                r.place,
                <St key="s" tone={r.tone}>
                  {r.state}
                </St>,
                r.timer,
              ])}
            />
          )}
        </Sec>
        <Sec head={o.routing} n={4} id="c08-labels">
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
        </Sec>
      </div>
    </>
  );
}

function JobsScreen({ data, ui }: Body) {
  const j = data.jobsList;
  const needs = (id: string) => {
    const x = data.jobs.find((y) => y.id === id);
    return (
      x?.state === 'queued' &&
      (x.waitReason === 'no_runner_with_labels' || x.waitReason === 'machine_drained')
    );
  };
  return (
    <Sec head={j.section} n={1} id="c08-jobs">
      <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
      <div role="group" aria-label={j.view.label} className="c08-chips c08-chips--view">
        {j.view.options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.current}
            className="c08-toggle"
          >
            {o.label}
          </button>
        ))}
      </div>
      <label className="c08-field">
        <span>{j.search.label}</span>
        <input type="search" placeholder={j.search.placeholder} />
      </label>
      <details className="c08-details" open>
        <summary>
          {j.filters.toggle}: {j.filters.summary.join(' · ')}
        </summary>
        <div className="c08-filters">
          {j.filters.fields.map((f) => (
            <label key={f.id} className="c08-field">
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
      <p className="c08-count">{j.countText}</p>
      {j.rows.length === 0 ? (
        <p>{ui.empty.jobs}</p>
      ) : (
        <Table
          caption={j.caption}
          columns={[...j.columns, { id: 'why', label: j.why }]}
          rowKey={(i) => j.rows[i]!.id}
          rowMark={(i) => needs(j.rows[i]!.id)}
          rows={j.rows.map((r) => [
            <span key="n">
              <code>{r.name}</code>
              <br />
              <small>
                {r.repository} {r.runId}
              </small>
            </span>,
            <St key="s" tone={r.tone}>
              {r.status}
            </St>,
            r.machine,
            r.start,
            r.why ? (
              <details key="w" className="c08-why">
                <summary>{j.why}</summary>
                {needs(r.id) ? (
                  <span className="c08-flag">
                    <span aria-hidden="true">{GLYPH.warn}</span> {ui.shell.needsYou}
                  </span>
                ) : null}{' '}
                {r.why}
              </details>
            ) : (
              '—'
            ),
          ])}
        />
      )}
      <p className="c08-hint">{j.footer}</p>
      <p className="c08-actions">
        <button type="button" className="c08-btn">
          {j.export}
        </button>
      </p>
    </Sec>
  );
}

function RepositoriesScreen({ data, href }: Body) {
  const r = data.repoSetup;
  return (
    <>
      <Sec
        head={{
          title: data.pages.repositories.title,
          count: null,
          hint: null,
          cli: data.pages.repositories.cli,
        }}
        n={1}
        id="c08-repo-totals"
      >
        <Totals tiles={r.tiles} href={href} />
        <p className="c08-note">
          {r.note.text}{' '}
          <button type="button" className="c08-btn">
            {r.note.action}
          </button>
        </p>
      </Sec>
      <div className="c08-twin">
        {r.groups.map((g, i) =>
          g.rows.length === 0 && g.id === 'needs-you' ? null : (
            <Sec
              key={g.id}
              head={g.section}
              n={i + 2}
              id={`c08-${g.id}`}
              className={g.id === 'needs-you' ? 'c08-sec--alert' : undefined}
            >
              {g.action ? (
                <p>
                  <button
                    type="button"
                    className="c08-btn"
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
                <ul className="c08-ticks">
                  {g.rows.map((row) => (
                    <li key={row.id}>
                      <label className="c08-tick c08-tick--box">
                        <input type="checkbox" disabled={row.locked !== null} />
                        <span>
                          {row.name}
                          {row.aside ? (
                            <small className="c08-hint"> {row.aside}</small>
                          ) : null}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </Sec>
          ),
        )}
      </div>
      <div className="c08-savebar">
        <span>{r.actionBar.selected}</span>
        <button type="button" className="c08-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c08-btn c08-btn--primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </div>
      <div className="c08-twin">
        <Sec head={r.githubApp} n={6} id="c08-app">
          <Facts rows={r.githubApp.facts} />
        </Sec>
        <Sec head={r.switchPane} n={7} id="c08-switch">
          <p>{r.switchPane.text}</p>
          <p>
            <button type="button" className="c08-btn">
              {r.switchPane.button}
            </button>
          </p>
        </Sec>
      </div>
    </>
  );
}

const SURE = { sure: '●●●', likely: '●●○', 'a guess': '●○○' } as const;

function SuggestionsScreen({ data }: Body) {
  const s = data.suggestions;
  return (
    <>
      <div role="group" aria-label={s.views.label} className="c08-chips c08-chips--view">
        {s.views.options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.current}
            className="c08-toggle"
          >
            {o.label}
          </button>
        ))}
      </div>
      <Chips label={s.projects.label} chips={s.projects.chips} />
      <Sec head={s.section} n={1} id="c08-suggestions">
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Table
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              String(r.rank).padStart(2, '0'),
              <span key="t">
                <strong>{r.title}</strong>
                <br />
                <small>
                  {r.fixLabel} {r.fix}
                </small>
              </span>,
              <span key="s">
                <span aria-hidden="true" className="c08-dots">
                  {SURE[r.sure as keyof typeof SURE] ?? '○○○'}
                </span>{' '}
                {r.sure}
              </span>,
              r.saves,
              r.who,
            ])}
          />
        )}
      </Sec>
      <p className="c08-actions">
        <button type="button" className="c08-btn c08-btn--primary">
          {s.primary}
        </button>
      </p>
    </>
  );
}

function AddMachine({ data, ui, wizardState, wizardHref }: Body) {
  const w = data.wizard;
  const st = w.states[wizardState];
  const w2 = ui.wizardWords;
  const [system, setSystem] = useState(w.systems[0]?.id ?? 'linux');
  const showForm = st.current <= 1 || st.current === 3;
  const live = st.id === 'running';
  const mark: Record<'done' | 'active' | 'later' | 'failed', string> = {
    done: '✓',
    active: '▶',
    later: '○',
    failed: '✕',
  };
  return (
    <>
      <nav aria-label={w2.stateLabel} className="c08-states">
        <ul>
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
      <Sec
        head={{ title: w2.steps, count: null, hint: null, cli: null }}
        n={1}
        id="c08-steps"
      >
        <ol className="c08-steps">
          {w.steps.map((s, i) => (
            <li
              key={s.id}
              aria-current={i === st.current ? 'step' : undefined}
              data-step={i < st.current ? 'past' : i === st.current ? 'now' : 'later'}
              data-failed={st.id === 'failed' && i === st.current ? 'true' : undefined}
            >
              <span className="c08-steps__n" aria-hidden="true">
                {i < st.current ? '✓' : i + 1}
              </span>
              <strong>{s.name}</strong>
              <span className="c08-steps__line">{s.line}</span>
            </li>
          ))}
        </ol>
        <p className="c08-status" data-state={st.id}>
          {live ? (
            <Head />
          ) : (
            <span aria-hidden="true">
              {st.id === 'failed' ? '✕' : st.id === 'done' ? '✓' : '▶'}
            </span>
          )}{' '}
          {st.line}
        </p>
      </Sec>
      {showForm ? (
        <div className="c08-twin">
          <Sec
            head={{ title: w2.system, count: null, hint: null, cli: null }}
            n={2}
            id="c08-system"
          >
            <fieldset className="c08-choice">
              <legend>{w2.system}</legend>
              {w.systems.map((s) => (
                <label key={s.id} className="c08-tick">
                  <input
                    type="radio"
                    name="c08-system"
                    checked={system === s.id}
                    disabled={live}
                    onChange={() => setSystem(s.id)}
                  />
                  <span>{s.label}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="c08-choice">
              <legend>{w2.how}</legend>
              {w.methods.map((m, i) => (
                <label key={m.id} className="c08-tick">
                  <input
                    type="radio"
                    name="c08-how"
                    defaultChecked={i === 0}
                    disabled={live}
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </fieldset>
          </Sec>
          <Sec
            head={{ title: w2.command, count: null, hint: null, cli: null }}
            n={3}
            id="c08-command"
          >
            <pre className="c08-slipcode">{w.joinCommand[system]}</pre>
            <p>
              {w2.oneTimeCode}: <code className="c08-code">{w.oneTimeCode}</code>
            </p>
            <p className="c08-hint">{w.codeLine}</p>
            <p>
              <button type="button" className="c08-btn">
                {ui.actions.copy}
              </button>
            </p>
          </Sec>
        </div>
      ) : null}
      <Sec
        head={{ title: w2.live, count: null, hint: null, cli: null }}
        n={showForm ? 4 : 2}
        id="c08-live"
      >
        <ol className="c08-log">
          {st.progress.map((q) => (
            <li key={q.name} data-status={q.status}>
              <span className="c08-log__mark" aria-hidden="true">
                {q.status === 'active' ? <Head /> : mark[q.status]}
              </span>
              <span>{q.name}</span>
              <span className="c08-log__lead" aria-hidden="true" />
              <span className="c08-log__status">{q.status}</span>
            </li>
          ))}
        </ol>
        <p className="c08-actions">
          {st.stop ? (
            <button type="button" className="c08-btn">
              {st.stop}
            </button>
          ) : null}
          <button
            type="button"
            className="c08-btn c08-btn--primary"
            disabled={live}
            aria-busy={live}
          >
            {st.primary}
          </button>
          {live ? <span className="c08-busy">{ui.busy.joining}</span> : null}
        </p>
      </Sec>
    </>
  );
}

const BODIES = {
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
} as const;

// ---------------------------------------------------------------------------------------------- frame

function NavEntry({ item }: { item: NavAreaItem | NavSubItem }) {
  if (item.href === null)
    return (
      <span className="c08-nav__item" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      className="c08-nav__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {item.label}
    </Link>
  );
}

export default function C08(props: P) {
  const { data, ui, screen, screens, href, wizardHref, wizardState, nav, mode } = props;
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const paletteId = useId();
  const Body = BODIES[screen];
  const sh = ui.shell;
  const head = data.pages[screen];
  const index = screens.findIndex((s) => s.id === screen) + 1;
  const hits = nav.commands.filter((c) =>
    c.label.toLowerCase().includes(query.toLowerCase()),
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
      } else if (e.key === 'Escape') {
        setPalette(false);
        setMenu(false);
      } else if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLSelectElement)
      ) {
        const el = document.querySelector<HTMLInputElement>(
          '.c08 main input[type="search"]',
        );
        if (el) {
          e.preventDefault();
          el.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (palette) search.current?.focus();
    else setQuery('');
  }, [palette]);
  useEffect(() => {
    setMenu(false);
    setPalette(false);
  }, [screen]);

  return (
    <div className="c08" data-mode={mode}>
      <div className="c08-sheet">
        <div className="c08-edge c08-edge--l" aria-hidden="true" />
        <div className="c08-edge c08-edge--r" aria-hidden="true" />
        <div className="c08-page">
          <header className="c08-mast">
            <Rule kind="eq" />
            <div className="c08-mast__row">
              <span className="c08-mast__product">{nav.header.product}</span>
              <span className="c08-mast__tools">
                <button
                  type="button"
                  className="c08-btn"
                  aria-expanded={palette}
                  aria-controls={paletteId}
                  onClick={() => setPalette((o) => !o)}
                >
                  {sh.commands} <kbd>{sh.paletteHint}</kbd>
                </button>
                <button type="button" className="c08-btn">
                  {nav.header.login}
                </button>
              </span>
            </div>
            <div className="c08-mast__status">
              <St tone="ok">{nav.header.status}</St>
              <span className="c08-live">
                <Head /> {nav.header.live}
              </span>
              <span className="c08-mast__asof">
                {ui.asOfLabel} {data.asOf}
              </span>
            </div>
            <Rule kind="eq" />
          </header>

          {palette ? (
            <div
              id={paletteId}
              className="c08-palette"
              role="dialog"
              aria-label={sh.commandsTitle}
            >
              <label className="c08-field">
                <span>
                  <span aria-hidden="true">$ </span>
                  {sh.commandsSearch}
                </span>
                <input
                  ref={search}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              {hits.length === 0 ? (
                <p>{sh.commandsEmpty}</p>
              ) : (
                <ul>
                  {hits.map((c) => (
                    <li key={c.id}>
                      {c.href ? (
                        <Link className="c08-link" to={c.href}>
                          {c.label}
                        </Link>
                      ) : (
                        <span aria-disabled="true">{c.label}</span>
                      )}
                      <span className="c08-palette__hint">{c.hint}</span>
                      <code>{c.realPath}</code>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          <div className="c08-menu">
            <button
              type="button"
              className="c08-btn c08-menu__toggle"
              aria-expanded={menu}
              aria-controls="c08-areas"
              onClick={() => setMenu((o) => !o)}
            >
              {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
            </button>
            <div
              id="c08-areas"
              className="c08-menu__panel"
              data-open={menu ? 'true' : 'false'}
            >
              <nav className="c08-nav" aria-label={sh.areas}>
                <ul>
                  {nav.areas.map((a, i) => (
                    <li key={a.id}>
                      <span className="c08-nav__n" aria-hidden="true">
                        {i + 1}
                      </span>
                      <NavEntry item={a} />
                    </li>
                  ))}
                </ul>
              </nav>
              {nav.sub.length > 0 ? (
                <nav className="c08-nav c08-nav--sub" aria-label={nav.subLabel}>
                  <ul>
                    {nav.sub.map((x) => (
                      <li key={x.id}>
                        <NavEntry item={x} />
                        {x.cli ? <Cmd cli={x.cli} /> : null}
                      </li>
                    ))}
                  </ul>
                </nav>
              ) : null}
            </div>
          </div>

          <main id="screen" tabIndex={-1} className="c08-main">
            {nav.trail.length > 0 ? (
              <nav aria-label={sh.youAreHere} className="c08-trail">
                <ol>
                  {nav.trail.map((c, i) => (
                    <li key={`${c.label}-${i}`}>
                      {c.href ? (
                        <Link className="c08-link" to={c.href}>
                          {c.label}
                        </Link>
                      ) : (
                        <span
                          aria-current={i === nav.trail.length - 1 ? 'page' : undefined}
                        >
                          {c.label}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}
            <div className="c08-title">
              <div className="c08-title__text">
                <h1>{head.title}</h1>
                {head.lead ? <p className="c08-title__lead">{head.lead}</p> : null}
                <Cmd cli={head.cli} />
              </div>
              <div className="c08-title__slip" aria-hidden="true">
                <span className="c08-title__no">
                  {String(index).padStart(2, '0')}/
                  {String(screens.length).padStart(2, '0')}
                </span>
                <span>{nav.place.words}</span>
                <code>{nav.place.realPath}</code>
              </div>
            </div>
            <Body
              data={data}
              ui={ui}
              href={href}
              wizardHref={wizardHref}
              wizardState={wizardState}
            />
          </main>

          <footer className="c08-foot">
            <Rule kind="eq" />
            <ul className="c08-keys" aria-label={sh.keys}>
              {nav.keys.map((k) => (
                <li key={k.key}>
                  <kbd>{k.key}</kbd> {k.label}
                </li>
              ))}
            </ul>
          </footer>
        </div>
      </div>
    </div>
  );
}
