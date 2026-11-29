// Concept 04 "Multiplexer" (round two, free): tmux for the pool. The page is tiled panes with their titles in the
// border, one pane active; the areas are windows in a status line at the bottom, the sub-pages a second status
// line under it. Every word comes from ConceptProps (data.ts); this file holds glyphs, numbers and layout only.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
} from '../../data.ts';
import type { ConceptProps, NavAreaItem, NavSubItem } from '../../screens.ts';

const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

// ---------------------------------------------------------------------------------------------- pane context

interface PaneCtx {
  active: number;
  select: (n: number) => void;
}
const Panes = createContext<PaneCtx>({ active: 0, select: () => undefined });

type P = Pick<ConceptProps, 'data' | 'ui' | 'href' | 'wizardHref' | 'wizardState'>;

/** A tmux pane: the title and its number sit in the top border, the command that made it in the bottom one. */
function Pane({
  n,
  id,
  w,
  head,
  title,
  count,
  cli,
  tone,
  sticky,
  children,
}: {
  n: number;
  id: string;
  w: number;
  head?: SectionHead;
  title?: string;
  count?: number | null;
  cli?: string | null;
  tone?: Tone | undefined;
  sticky?: boolean | undefined;
  children: ReactNode;
}) {
  const { active, select } = useContext(Panes);
  const t = head?.title ?? title ?? '';
  const c = head ? head.count : (count ?? null);
  const command = head ? head.cli : (cli ?? null);
  return (
    <section
      className="c04-pane"
      data-w={w}
      data-active={active === n ? 'true' : 'false'}
      data-tone={tone}
      data-sticky={sticky ? 'true' : undefined}
      aria-labelledby={`c04-${id}`}
      onFocusCapture={() => select(n)}
      onMouseDown={() => select(n)}
    >
      <h2 id={`c04-${id}`} className="c04-pane__title">
        <span className="c04-pane__n" aria-hidden="true">
          {n}
        </span>
        {tone ? <span aria-hidden="true">{GLYPH[tone]}</span> : null}
        <span>{t}</span>
        {c === null ? null : <span className="c04-pane__count">{c}</span>}
      </h2>
      {command ? (
        <code className="c04-pane__cmd">
          <span aria-hidden="true">$</span> {command}
        </code>
      ) : null}
      {head?.hint ? <p className="c04-hint">{head.hint}</p> : null}
      <div className="c04-pane__body">{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------- small parts

function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c04-status" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

function Item({ item, href }: { item: PageLink; href: P['href'] }) {
  if (item.screen === null)
    return (
      <span className="c04-btn" data-kind="link" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="c04-btn" data-kind="link" to={href(item.screen)}>
      {item.label} <span aria-hidden="true">›</span>
    </Link>
  );
}

function Bar({ meter }: { meter: Meter }) {
  const n = 12;
  const f = Math.round(((meter.percent ?? 0) / 100) * n);
  const level =
    (meter.percent ?? 0) >= 85 ? 'hot' : (meter.percent ?? 0) >= 65 ? 'warm' : 'cool';
  return (
    <div className="c04-meter" data-level={level}>
      <span className="c04-meter__label">{meter.label}</span>
      <span
        className="c04-meter__bar"
        role="img"
        aria-label={`${meter.label} ${meter.text}`}
      >
        <span aria-hidden="true">{'█'.repeat(f)}</span>
        <span aria-hidden="true" className="c04-meter__rest">
          {'░'.repeat(n - f)}
        </span>
      </span>
      <span className="c04-meter__text">{meter.text}</span>
    </div>
  );
}

function Tiles({ tiles, href }: { tiles: readonly Tile[]; href: P['href'] }) {
  return (
    <dl className="c04-tiles">
      {tiles.map((t) => (
        <div key={t.id} data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="c04-tiles__value">
            <strong>{t.value}</strong>
            {t.unit ? <span> {t.unit}</span> : null}
          </dd>
          {t.note ? <dd className="c04-tiles__note">{t.note}</dd> : null}
          {t.link ? (
            <dd>
              <Item item={t.link} href={href} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div className="c04-chips" role="group" aria-label={label}>
      {chips.map((c) => (
        <span key={c.id} className="c04-chip">
          <button type="button" aria-pressed={c.current}>
            {c.label}
            {c.count === null ? '' : ` ${c.count}`}
          </button>
          {c.cli ? <code>{c.cli}</code> : null}
        </span>
      ))}
    </div>
  );
}

function Tbl({
  caption,
  columns,
  rows,
  rowKey,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
}) {
  return (
    <table className="c04-table">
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
          <tr key={rowKey(i)}>
            {cells.map((cell, j) =>
              j === 0 ? (
                <th key={columns[j]?.id ?? j} scope="row" data-label={columns[j]?.label}>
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
  );
}

function Facts({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="c04-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// ---------------------------------------------------------------------------------------------- chart

const pct = (m: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (m / t.windowMinutes) * 100)).toFixed(2)}%`;

function Span({ s, t }: { s: TimelineSpan; t: Timeline }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  return (
    <span
      className="c04-span"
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

function Chart({ t }: { t: Timeline }) {
  return (
    <>
      <div className="c04-chart" role="img" aria-label={t.label}>
        <div className="c04-chart__axis" aria-hidden="true">
          {t.ticks.map((x) => (
            <span key={x.minute} style={{ '--at': pct(x.minute, t) } as CSSProperties}>
              {x.label}
            </span>
          ))}
          <span
            className="c04-chart__now"
            style={{ '--at': pct(t.nowMinute, t) } as CSSProperties}
          >
            ▼ {t.nowLabel}
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="c04-chart__machine">
            <h3>{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <div key={slot.id} className="c04-chart__row">
                <span className="c04-chart__label">{slot.label}</span>
                <span className="c04-chart__track">
                  <span
                    className="c04-chart__nowline"
                    style={{ '--at': pct(t.nowMinute, t) } as CSSProperties}
                  />
                  {slot.spans.map((s) => (
                    <Span key={s.id} s={s} t={t} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="c04-legend">
        <span>{t.legendTitle}</span>
        {t.legend.map((l) => (
          <span key={l.state} data-state={l.state}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
      <p className="c04-hint">{t.hint}</p>
      <details className="c04-fold">
        <summary>{t.showAsTable}</summary>
        <Tbl
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- needs you

function NeedsYou({ p, n, w }: { p: P; n: number; w: number }) {
  const { data, ui, href } = p;
  return (
    <Pane
      n={n}
      id="needs"
      w={w}
      title={ui.shell.needsYou}
      count={data.needsYou.length}
      tone="warn"
    >
      <ul className="c04-need">
        {data.needsYou.map((i) => (
          <li key={i.id}>
            <Status tone="warn">{ui.severity['needs-you']}</Status>
            <span>{i.text}</span>
            <Link className="c04-btn" to={href(i.screen)}>
              {i.action} <span aria-hidden="true">›</span>
            </Link>
          </li>
        ))}
      </ul>
    </Pane>
  );
}

function Doctor({ p, n, w }: { p: P; n: number; w: number }) {
  const { data, ui } = p;
  return (
    <Pane
      n={n}
      id="doctor"
      w={w}
      title={ui.sections.doctor}
      count={data.findings.length}
      cli="crsp doctor"
    >
      <ul className="c04-need">
        {data.findings.map((f) => {
          const tone: Tone =
            f.severity === 'problem'
              ? 'problem'
              : f.severity === 'note'
                ? 'info'
                : 'warn';
          return (
            <li key={f.id} data-tone={tone}>
              <Status tone={tone}>{ui.severity[f.severity]}</Status>
              <span>
                <strong>{f.title}</strong>
                <br />
                <span className="c04-dim">{f.text}</span>
              </span>
              <span className="c04-btn" data-kind="tag">
                {f.fix}
              </span>
            </li>
          );
        })}
      </ul>
    </Pane>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function Overview(p: P) {
  const o = p.data.overview;
  const { ui } = p;
  return (
    <>
      <NeedsYou p={p} n={0} w={7} />
      <Pane n={1} id="counts" w={5} title={ui.sections.pool}>
        <Tiles tiles={o.countTiles} href={p.href} />
      </Pane>
      <Pane n={2} id="machines" w={7} head={o.machines}>
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <Item item={o.machines.addLink} href={p.href} />
          </p>
        ) : (
          <ul className="c04-cards">
            {o.machines.cards.map((c) => (
              <li key={c.machineId} data-flag={c.status ? 'true' : undefined}>
                <h3>{c.title}</h3>
                {c.status ? (
                  <p className="c04-card__state">
                    <Status tone="warn">{c.status}</Status>
                  </p>
                ) : null}
                <Bar meter={c.cpu} />
                <Bar meter={c.memory} />
                <p className="c04-dim">{c.running}</p>
                <Item item={c.link} href={p.href} />
              </li>
            ))}
          </ul>
        )}
      </Pane>
      <Pane n={3} id="best" w={5} head={o.bestNext}>
        <p className="c04-lead">{o.bestNext.line}</p>
        <p className="c04-dim">{o.bestNext.saves}</p>
        <Item item={o.bestNext.link} href={p.href} />
        <Tiles tiles={o.savingsTiles} href={p.href} />
      </Pane>
      <Doctor p={p} n={4} w={4} />
      <Pane n={5} id="next" w={4} head={o.nextToStart}>
        {o.nextToStart.rows.length === 0 ? (
          <p>{o.nextToStart.empty}</p>
        ) : (
          <ul className="c04-rows">
            {o.nextToStart.rows.map((r) => (
              <li key={r.id}>
                <code>{r.job}</code>
                <Status tone={r.tone}>{r.status}</Status>
                <span className="c04-dim">{r.when}</span>
              </li>
            ))}
          </ul>
        )}
        <Item item={o.nextToStart.link} href={p.href} />
      </Pane>
      <Pane n={6} id="routing" w={4} head={o.routing}>
        {o.routing.labels.length === 0 ? (
          <p>{o.routing.empty}</p>
        ) : (
          <ul className="c04-tags">
            {o.routing.labels.map((l) => (
              <li key={l}>
                <code>{l}</code>
              </li>
            ))}
          </ul>
        )}
        <Item item={o.routing.link} href={p.href} />
      </Pane>
      <Pane n={7} id="chart" w={12} head={o.timeline.section}>
        <Chart t={o.timeline} />
      </Pane>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- machines

function Machines(p: P) {
  const m = p.data.machinesList;
  return (
    <>
      <Pane n={0} id="list" w={8} head={m.section}>
        <label className="c04-field">
          <span>{m.search}</span> <input type="search" />
        </label>
        <Chips label={m.chips.label} chips={m.chips.chips} />
        <p className="c04-dim">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Tbl
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rows={m.rows.map((r) => [
              <Link key="l" to={p.href('machine')}>
                {r.name}
              </Link>,
              r.system,
              r.pool,
              r.budget,
              r.state,
            ])}
          />
        )}
      </Pane>
      <Pane n={1} id="size" w={4} title={p.ui.sections.machines}>
        <ul className="c04-cards" data-one="true">
          {m.poolCards.map((c) => (
            <li key={c.machineId}>
              <h3>{c.title}</h3>
              <Bar meter={c.cpu} />
              <Bar meter={c.memory} />
              <Item item={c.link} href={p.href} />
            </li>
          ))}
        </ul>
      </Pane>
      <div className="c04-act">
        <Link
          className="c04-btn"
          data-kind="primary"
          to={m.primary.screen ? p.href(m.primary.screen) : '#'}
        >
          {m.primary.label}
        </Link>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return <Facts rows={b.rows} />;
    case 'text':
      return <p className={b.muted ? 'c04-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="c04-tiles">
          {b.tiles.map((t) => (
            <div key={t.id} data-tone={t.tone}>
              <dt>{t.label}</dt>
              <dd className="c04-tiles__value">
                <strong>{t.value}</strong>
                {t.unit ? <span> {t.unit}</span> : null}
              </dd>
              {t.note ? <dd className="c04-tiles__note">{t.note}</dd> : null}
            </div>
          ))}
        </dl>
      );
    case 'table':
      return b.rows.length > 12 ? (
        <details className="c04-fold">
          <summary>
            {b.caption} <span className="c04-pane__count">{b.rows.length}</span>
          </summary>
          <Tbl
            caption={b.caption}
            columns={b.columns}
            rowKey={(i) => `${b.caption}-${i}`}
            rows={b.rows.map((r) => [...r])}
          />
        </details>
      ) : (
        <Tbl
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
    case 'choice':
      return (
        <fieldset className="c04-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label}>
              <input type="radio" name={b.label} defaultChecked={o.selected} /> {o.label}
              {o.help ? <small className="c04-dim"> {o.help}</small> : null}
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <p>
          <label className="c04-field">
            <span>{b.label}</span> <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? <span> {b.unit}</span> : null}
          </label>
          {b.help ? <small className="c04-dim"> {b.help}</small> : null}
        </p>
      );
    case 'switch':
      return (
        <p>
          <label className="c04-check">
            <input type="checkbox" defaultChecked={b.on} /> {b.label}
          </label>{' '}
          <span className="c04-dim">{b.text}</span>
        </p>
      );
    case 'check':
      return (
        <p>
          <label className="c04-check">
            <input type="checkbox" defaultChecked={b.checked} /> {b.label}
          </label>
          {b.help ? <small className="c04-dim"> {b.help}</small> : null}
        </p>
      );
    case 'button':
      return (
        <p>
          <button
            type="button"
            className="c04-btn"
            data-kind={b.danger ? 'danger' : undefined}
          >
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
      <Pane n={0} id="index" w={12} title={p.data.machineDetail.machine.name}>
        <ol className="c04-index">
          {m.sections.map((s, i) => (
            <li key={s.id}>
              <a href={`#c04-${s.id}`}>
                <span aria-hidden="true">{i + 1}</span> {s.title}
              </a>
            </li>
          ))}
        </ol>
        <p className="c04-act c04-act--inline">
          <button type="button" className="c04-btn">
            {m.stop}
          </button>
          <span className="c04-dim">{m.hint}</span>
        </p>
      </Pane>
      {m.sections.map((s, i) => (
        <Pane
          key={s.id}
          n={i + 1}
          id={s.id}
          w={s.blocks.some((b) => b.kind === 'table') ? 12 : 6}
          title={s.title}
          tone={s.id.includes('remove') ? 'problem' : undefined}
        >
          {s.blocks.map((b, j) => (
            <BlockView key={`${s.id}-${j}`} b={b} />
          ))}
        </Pane>
      ))}
      <div className="c04-save">
        <span>{m.saveBar.unsaved}</span>
        <button type="button" className="c04-btn" disabled>
          {m.saveBar.cancel}
        </button>
        <button type="button" className="c04-btn" data-kind="primary" disabled>
          {m.saveBar.save}
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool

function PoolScreen(p: P) {
  const o = p.data.pool;
  return (
    <>
      <NeedsYou p={p} n={0} w={7} />
      <Pane n={1} id="counts" w={5} title={p.ui.sections.pool}>
        <Tiles tiles={o.tiles} href={p.href} />
      </Pane>
      <Pane n={2} id="queue" w={12} head={o.queuePlan}>
        <Item item={o.queuePlan.link} href={p.href} />
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Tbl
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rows={o.queuePlan.rows.map((r) => [
              r.position,
              <>
                <code>{r.job}</code>
                <br />
                <small className="c04-dim">
                  {r.repository} {r.runId}
                </small>
              </>,
              <>
                {r.why} {r.needsYou ? <Status tone="warn">{r.needsYou}</Status> : null}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Pane>
      <Pane n={3} id="running" w={6} head={o.running}>
        {o.running.rows.length === 0 ? (
          <p>{o.running.empty}</p>
        ) : (
          <Tbl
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
      </Pane>
      <Pane n={4} id="labels" w={6} head={o.routing}>
        {o.routing.rows.length === 0 ? (
          <p>{o.routing.empty}</p>
        ) : (
          <Tbl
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
      </Pane>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- jobs

function JobsScreen(p: P) {
  const j = p.data.jobsList;
  return (
    <>
      <Pane n={0} id="filters" w={3} title={j.filters.toggle} sticky>
        <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
        <div className="c04-chips" role="group" aria-label={j.view.label}>
          {j.view.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <label className="c04-field">
          <span>{j.search.label}</span>
          <input type="search" placeholder={j.search.placeholder} />
        </label>
        <p className="c04-dim">{j.filters.summary.join(' · ')}</p>
        {j.filters.fields.map((f) => (
          <label key={f.id} className="c04-field">
            <span>{f.label}</span>
            <select defaultValue={f.value}>
              {f.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ))}
        <button type="button" className="c04-btn">
          {j.export}
        </button>
      </Pane>
      <Pane n={1} id="jobs" w={9} head={j.section}>
        <p className="c04-dim">{j.countText}</p>
        {j.rows.length === 0 ? (
          <p>{p.ui.empty.jobs}</p>
        ) : (
          <Tbl
            caption={j.caption}
            columns={[...j.columns, { id: 'why', label: j.why }]}
            rowKey={(i) => j.rows[i]!.id}
            rows={j.rows.map((r) => [
              <>
                <code>{r.name}</code>
                <br />
                <small className="c04-dim">
                  {r.repository} {r.runId}
                </small>
              </>,
              <Status key="s" tone={r.tone}>
                {r.status}
              </Status>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c04-fold">
                  <summary>{j.why}</summary>
                  {r.why}
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p className="c04-dim">{j.footer}</p>
      </Pane>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- pool setup

function RepositoriesScreen(p: P) {
  const r = p.data.repoSetup;
  const groups = r.groups.filter((g) => !(g.rows.length === 0 && g.id === 'needs-you'));
  return (
    <>
      <Pane n={0} id="tiles" w={12} title={p.ui.sections.pool}>
        <Tiles tiles={r.tiles} href={p.href} />
        <p className="c04-note">
          <span>{r.note.text}</span>
          <button type="button" className="c04-btn">
            {r.note.action}
          </button>
        </p>
      </Pane>
      {groups.map((g, i) => (
        <Pane
          key={g.id}
          n={i + 1}
          id={g.id}
          w={groups.length > 2 ? 4 : 6}
          head={g.section}
          tone={g.id === 'needs-you' ? 'warn' : undefined}
        >
          {g.action ? (
            <button
              type="button"
              className="c04-btn"
              disabled
              title={g.action.locked ?? undefined}
            >
              {g.action.label}
            </button>
          ) : null}
          {g.rows.length === 0 ? (
            <p>{g.empty}</p>
          ) : (
            <ul className="c04-ticks">
              {g.rows.map((row) => (
                <li key={row.id}>
                  <label className="c04-check">
                    <input type="checkbox" disabled={row.locked !== null} /> {row.name}
                  </label>
                  {row.aside ? <small className="c04-dim">{row.aside}</small> : null}
                  {row.locked ? <small className="c04-dim">{row.locked}</small> : null}
                </li>
              ))}
            </ul>
          )}
        </Pane>
      ))}
      <Pane n={groups.length + 1} id="app" w={6} head={r.githubApp}>
        <Facts rows={r.githubApp.facts} />
      </Pane>
      <Pane n={groups.length + 2} id="switch" w={6} head={r.switchPane}>
        <p>{r.switchPane.text}</p>
        <button type="button" className="c04-btn">
          {r.switchPane.button}
        </button>
      </Pane>
      <div className="c04-save">
        <span>{r.actionBar.selected}</span>
        <button type="button" className="c04-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c04-btn"
          data-kind="primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- suggestions

function SuggestionsScreen(p: P) {
  const s = p.data.suggestions;
  return (
    <>
      <Pane n={0} id="views" w={3} title={s.views.label} sticky>
        <div className="c04-chips" role="group" aria-label={s.views.label}>
          {s.views.options.map((o) => (
            <button key={o.id} type="button" aria-pressed={o.current}>
              {o.label}
            </button>
          ))}
        </div>
        <Chips label={s.projects.label} chips={s.projects.chips} />
        <button type="button" className="c04-btn" data-kind="primary">
          {s.primary}
        </button>
      </Pane>
      <Pane n={1} id="list" w={9} head={s.section}>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Tbl
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              r.rank,
              <>
                <strong>{r.title}</strong>
                <br />
                <small className="c04-dim">
                  {r.fixLabel} {r.fix}
                </small>
              </>,
              r.sure,
              r.saves,
              r.who,
            ])}
          />
        )}
      </Pane>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- add a machine

const STEP_GLYPH = { done: '✓', active: '▶', later: '○', failed: '✕' } as const;

function AddMachine({ data, wizardState, wizardHref, ui }: P) {
  const w = data.wizard;
  const st = w.states[wizardState];
  const w2 = ui.wizardWords;
  const busy = st.id === 'running';
  const showForm = st.current <= 1 || st.current === 3;
  return (
    <>
      <Pane n={0} id="steps" w={12} title={w2.steps}>
        <ol className="c04-steps">
          {w.steps.map((s, i) => (
            <li
              key={s.id}
              data-step={i < st.current ? 'past' : i === st.current ? 'now' : 'later'}
              aria-current={i === st.current ? 'step' : undefined}
            >
              <span className="c04-steps__n" aria-hidden="true">
                {i + 1}
              </span>
              <strong>{s.name}</strong>
              <span className="c04-dim">{s.line}</span>
            </li>
          ))}
        </ol>
        <nav aria-label={w2.stateLabel} className="c04-chips">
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
      </Pane>
      {showForm ? (
        <Pane n={1} id="form" w={7} title={w2.command}>
          <fieldset className="c04-choice" disabled={busy}>
            <legend>{w2.system}</legend>
            {w.systems.map((s, i) => (
              <label key={s.id}>
                <input type="radio" name="c04-system" defaultChecked={i === 0} />{' '}
                {s.label}
              </label>
            ))}
          </fieldset>
          <fieldset className="c04-choice" disabled={busy}>
            <legend>{w2.how}</legend>
            {w.methods.map((m, i) => (
              <label key={m.id}>
                <input type="radio" name="c04-how" defaultChecked={i === 0} /> {m.label}
              </label>
            ))}
          </fieldset>
          <pre className="c04-pre">
            <span aria-hidden="true">$ </span>
            {w.joinCommand.linux}
          </pre>
          <p>
            <span className="c04-dim">{w2.oneTimeCode}:</span>{' '}
            <code>{w.oneTimeCode}</code>
          </p>
          <p className="c04-dim">{w.codeLine}</p>
        </Pane>
      ) : null}
      <Pane
        n={showForm ? 2 : 1}
        id="live"
        w={showForm ? 5 : 12}
        title={w2.live}
        tone={st.id === 'failed' ? 'problem' : st.id === 'done' ? 'ok' : undefined}
      >
        <p className="c04-lead" role="status">
          {st.line}
        </p>
        <ol className="c04-progress">
          {st.progress.map((q) => (
            <li key={q.name} data-status={q.status}>
              <span aria-hidden="true">{STEP_GLYPH[q.status]}</span>
              <span>{q.name}</span>
              <span className="c04-dim">{q.status}</span>
            </li>
          ))}
        </ol>
        <div className="c04-act c04-act--inline">
          <button
            type="button"
            className="c04-btn"
            data-kind="primary"
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? <span aria-hidden="true">◐ </span> : null}
            {st.primary}
          </button>
          {st.stop ? (
            <button type="button" className="c04-btn" data-kind="danger">
              {st.stop}
            </button>
          ) : null}
        </div>
      </Pane>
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

// ---------------------------------------------------------------------------------------------- the frame

function Entry({ item, num }: { item: NavAreaItem | NavSubItem; num?: number }) {
  const body = (
    <>
      {num === undefined ? null : <span className="c04-win__n">{num}:</span>}
      {item.label}
      {item.current ? <span aria-hidden="true">*</span> : null}
    </>
  );
  if (item.href === null)
    return (
      <span className="c04-win" aria-disabled="true">
        {body}
      </span>
    );
  return (
    <Link
      className="c04-win"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
    >
      {body}
    </Link>
  );
}

const typing = (e: KeyboardEvent) => {
  const t = e.target;
  return (
    t instanceof HTMLElement &&
    (t.tagName === 'INPUT' ||
      t.tagName === 'TEXTAREA' ||
      t.tagName === 'SELECT' ||
      t.isContentEditable)
  );
};

export default function C04(props: ConceptProps) {
  const { data, ui, screen, href, nav, wizardState } = props;
  const sh = ui.shell;
  const head = data.pages[screen];
  const Body = BODIES[screen];
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [prefix, setPrefix] = useState(false);
  const wm = useRef<HTMLElement>(null);
  const prefixRef = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    setActive(0);
    setOpen(false);
    setPalette(false);
  }, [screen, wizardState]);

  const areaLinks = useMemo(() => nav.areas.map((a) => a.href), [nav.areas]);

  useEffect(() => {
    const paneEls = () =>
      Array.from(wm.current?.querySelectorAll<HTMLElement>('.c04-pane') ?? []);
    const setPre = (v: boolean) => {
      prefixRef.current = v;
      setPrefix(v);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPalette(false);
        setOpen(false);
        setPre(false);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setPre(true);
        return;
      }
      if (prefixRef.current) {
        e.preventDefault();
        e.stopImmediatePropagation();
        setPre(false);
        const i = Number(e.key);
        const target = Number.isInteger(i) ? areaLinks[i] : undefined;
        if (target) navigate(target);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      const els = paneEls();
      if (e.key === ':') {
        e.preventDefault();
        setPalette(true);
      } else if (e.key === 'j' || e.key === 'k') {
        setActive((a) => {
          const next = Math.max(
            0,
            Math.min(els.length - 1, a + (e.key === 'j' ? 1 : -1)),
          );
          els[next]?.scrollIntoView({ block: 'nearest' });
          return next;
        });
      } else if (
        e.key === 'Enter' &&
        !(e.target instanceof HTMLButtonElement) &&
        !(e.target instanceof HTMLAnchorElement)
      ) {
        els[active]
          ?.querySelector<HTMLElement>('a[href], button:not(:disabled)')
          ?.focus();
      } else if (e.key === '/') {
        e.preventDefault();
        wm.current?.querySelector<HTMLElement>('input[type="search"]')?.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [areaLinks, active, navigate]);

  const shown = nav.commands.filter((c) =>
    c.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const ctx = useMemo(() => ({ active, select: setActive }), [active]);

  return (
    <Panes.Provider value={ctx}>
      <div className="c04" data-screen={screen} data-prefix={prefix ? 'true' : undefined}>
        <header className="c04-title">
          <span className="c04-title__sess">
            <span aria-hidden="true">▌</span>
            {ui.product}
          </span>
          <span className="c04-title__name">{nav.header.product}</span>
          {nav.trail.length > 0 ? (
            <nav aria-label={sh.youAreHere} className="c04-trail">
              <ol>
                {nav.trail.map((c, i) => (
                  <li key={`${c.label}-${i}`}>
                    {c.href ? (
                      <Link to={c.href}>{c.label}</Link>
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
          <button
            type="button"
            className="c04-title__cmd"
            aria-expanded={palette}
            aria-controls="c04-palette"
            onClick={() => setPalette((o) => !o)}
          >
            {sh.commands} <kbd>{sh.paletteHint}</kbd>
          </button>
          <span className="c04-title__user">{nav.header.login}</span>
        </header>

        {palette ? (
          <div
            id="c04-palette"
            className="c04-palette"
            role="dialog"
            aria-label={sh.commandsTitle}
          >
            <label>
              <span aria-hidden="true">:</span>
              <input
                type="search"
                autoFocus
                aria-label={sh.commandsSearch}
                placeholder={sh.commandsSearch}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const first = shown.find((c) => c.href);
                    if (first?.href) navigate(first.href);
                  }
                }}
              />
            </label>
            {shown.length === 0 ? (
              <p>{sh.commandsEmpty}</p>
            ) : (
              <ul>
                {shown.map((c) => (
                  <li key={c.id}>
                    {c.href ? (
                      <Link to={c.href}>{c.label}</Link>
                    ) : (
                      <span aria-disabled="true">{c.label}</span>
                    )}
                    <small>{c.hint}</small>
                    <code>{c.realPath}</code>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        <main id="screen" tabIndex={-1} ref={wm} className="c04-wm">
          <div className="c04-head">
            <h1>
              <span aria-hidden="true">❯</span> {head.title}
              <span className="c04-caret" aria-hidden="true" />
            </h1>
            {head.lead ? <p className="c04-head__lead">{head.lead}</p> : null}
            {head.cli ? (
              <code className="c04-head__cli">
                <span aria-hidden="true">$</span> {head.cli}
              </code>
            ) : null}
          </div>
          <div className="c04-tiles-grid">
            <Body
              data={data}
              ui={ui}
              href={href}
              wizardHref={props.wizardHref}
              wizardState={wizardState}
            />
          </div>
        </main>

        <div className="c04-dock">
          <button
            type="button"
            className="c04-dock__menu"
            aria-expanded={open}
            aria-controls="c04-menu"
            onClick={() => setOpen((o) => !o)}
          >
            <span aria-hidden="true">{open ? '✕' : '☰'}</span>{' '}
            {open ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
          </button>
          <div className="c04-menu" id="c04-menu" data-open={open ? 'true' : 'false'}>
            <nav aria-label={sh.areas} className="c04-windows">
              <ul>
                {nav.areas.map((a, i) => (
                  <li key={a.id}>
                    <Entry item={a} num={i} />
                  </li>
                ))}
              </ul>
            </nav>
            {nav.sub.length > 0 ? (
              <nav aria-label={nav.subLabel} className="c04-subs">
                <ul>
                  {nav.sub.map((x) => (
                    <li key={x.id}>
                      <Entry item={x} />
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
          </div>
          <div className="c04-dock__right">
            <span>{nav.header.status}</span>
            <span>{nav.header.live}</span>
            <time>{data.asOf}</time>
          </div>
          <ul className="c04-keys" aria-label={sh.keys}>
            {nav.keys.map((k) => (
              <li key={k.key}>
                <kbd>{k.key}</kbd> {k.label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Panes.Provider>
  );
}
