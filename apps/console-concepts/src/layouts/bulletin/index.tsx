// Concept 05 (round two): Bulletin Board. A 1990s BBS with today's usability: ANSI colour, double-line boxes,
// a block-letter header, a numbered menu (1 to 7 also work as keys), shaded blocks for meters and dividers,
// a sysop status row and a Norton-style key bar. Every word comes from data.ts; the rest is glyphs and numbers.
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { TEXT_SIZE_STEPS } from '@crsp/ui';
import './style.css';
import type {
  Block,
  Chip,
  Column,
  Machine,
  Meter,
  PageLink,
  SectionHead,
  Tile,
  Timeline,
  TimelineSpan,
  Tone,
  WizardState,
} from '../../data.ts';
import type {
  AppScreenId,
  LayoutProps,
  NavAreaItem,
  NavSubItem,
  ScreenId,
} from '../../screens.ts';
import { DEFAULT_THEME, usePrefs } from '../../kit/theme.tsx';
import { PartsLive, PoolTree, StepBoard, type PartEnv } from '../../parts/index.ts';
import { layoutPath } from '../../routes.ts';
import { THEMES, type ThemeVars } from '../../themes.ts';
import { layoutBySlug } from '../registry.ts';

type P = LayoutProps;
type BoxTone = 'cyan' | 'yellow' | 'red' | 'green' | 'magenta' | 'grey';

const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

// ----------------------------------------------------------------------------------------- block letters

const FONT: Record<string, readonly string[]> = {
  C: [' █████', '██    ', '██    ', '██    ', ' █████'],
  R: ['██████', '██  ██', '██████', '██ ██ ', '██  ██'],
  S: [' █████', '██    ', ' ████ ', '    ██', '█████ '],
  P: ['██████', '██  ██', '██████', '██    ', '██    '],
};

/** The initials of the product name, drawn as block letters (CRSP). */
function bannerRows(product: string): string[] {
  const letters = product
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .filter((l) => FONT[l]);
  return [0, 1, 2, 3, 4].map((r) => letters.map((l) => FONT[l]![r]).join('  '));
}

/** A meter in shaded blocks: ▓ filled, ▒ the edge, ░ empty. */
function blocks(percent: number | null, cells = 16): string {
  const p = Math.max(0, Math.min(100, percent ?? 0));
  const exact = (p / 100) * cells;
  const full = Math.floor(exact);
  const edge = exact - full >= 0.5 ? 1 : 0;
  return '▓'.repeat(full) + '▒'.repeat(edge) + '░'.repeat(cells - full - edge);
}

const letterOf = (i: number) => String.fromCharCode(97 + i);
const SHADE = '░▒▓█▓▒░'.repeat(40);

// ----------------------------------------------------------------------------------------- small parts

function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c05-tag" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

function Shade() {
  return (
    <div className="c05-shade" aria-hidden="true">
      {SHADE}
    </div>
  );
}

function LinkItem({ item, p, cls }: { item: PageLink; p: P; cls?: string }) {
  if (item.screen === null)
    return (
      <span className={`c05-btn ${cls ?? ''}`} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={`c05-btn ${cls ?? ''}`} to={p.href(item.screen)}>
      {item.label} <span aria-hidden="true">►</span>
    </Link>
  );
}

function Cli({ cli, label }: { cli: string | null; label: string }) {
  if (!cli) return null;
  return (
    <p className="c05-cli" title={label}>
      <span aria-hidden="true">❯</span> <code>{cli}</code>
    </p>
  );
}

/** A double-line box with its title set into the top line. The colour says what the box is about. */
function Box({
  head,
  id,
  tone = 'cyan',
  p,
  wide,
  children,
}: {
  head: SectionHead;
  id: string;
  tone?: BoxTone;
  p: P;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="c05-box" data-tone={tone} data-wide={wide} aria-labelledby={id}>
      <h2 id={id}>
        <span aria-hidden="true">╡ </span>
        {head.title}
        {head.count === null ? null : <span className="c05-count"> {head.count}</span>}
        <span aria-hidden="true"> ╞</span>
      </h2>
      {head.hint ? <p className="c05-hint">{head.hint}</p> : null}
      <Cli cli={head.cli} label={p.ui.shell.cli} />
      {children}
    </section>
  );
}

function Meter16({ m, over }: { m: Meter; over?: string | null }) {
  const lvl =
    m.percent === null
      ? 'none'
      : m.percent >= 90
        ? 'hot'
        : m.percent >= 75
          ? 'warm'
          : 'cool';
  return (
    <div className="c05-meter" data-level={lvl} role="group" aria-label={m.label}>
      <span className="c05-meter__label">{m.label}</span>
      <span className="c05-meter__blocks" aria-hidden="true">
        {blocks(m.percent)}
      </span>
      <span className="c05-meter__text">
        {m.text}
        {over ? (
          <>
            {' '}
            <Tag tone="problem">{over}</Tag>
          </>
        ) : null}
      </span>
    </div>
  );
}

function Tiles({ tiles, p, big }: { tiles: readonly Tile[]; p: P; big?: boolean }) {
  return (
    <dl className="c05-tiles" data-big={big}>
      {tiles.map((t) => (
        <div key={t.id} data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="c05-tiles__value">
            <strong>{t.value}</strong>
            {t.unit ? <span> {t.unit}</span> : null}
          </dd>
          <dd className="c05-tiles__bar" aria-hidden="true">
            ░▒▓
          </dd>
          {t.note ? <dd className="c05-tiles__note">{t.note}</dd> : null}
          {t.link ? (
            <dd>
              <LinkItem item={t.link} p={p} cls="c05-btn--quiet" />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

function Chips({ label, chips, p }: { label: string; chips: readonly Chip[]; p: P }) {
  return (
    <div role="group" aria-label={label} className="c05-chips">
      {chips.map((c) => (
        <span key={c.id} className="c05-chip">
          <button
            type="button"
            aria-pressed={c.current}
            className="c05-btn c05-btn--chip"
          >
            {c.label}
            {c.count === null ? '' : ` ${c.count}`}
          </button>
          {c.cli ? (
            <code title={p.ui.shell.cli} className="c05-chip__cli">
              {c.cli}
            </code>
          ) : null}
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
  dense,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  dense?: boolean;
}) {
  return (
    <div className="c05-table" data-dense={dense}>
      <table>
        <caption className="kit-sr">{caption}</caption>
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

const machineTone = (m: Machine | undefined): Tone =>
  !m
    ? 'off'
    : m.overBudget || m.state === 'offline'
      ? 'problem'
      : m.state === 'drained'
        ? 'warn'
        : m.state === 'busy'
          ? 'info'
          : 'ok';

// ----------------------------------------------------------------------------------------- timeline

/** Spans that overlap in time share a row: each takes the first lane that is free, so no label prints over another. */
function lanesOf(
  spans: readonly TimelineSpan[],
  t: Timeline,
): { lanes: number; at: number[] } {
  const ends: number[] = [];
  const at = spans.map((s) => {
    const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
    const to = s.start + Math.max(end - s.start, 3);
    let lane = ends.findIndex((e) => e <= s.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = to;
    return lane;
  });
  return { lanes: Math.max(1, ends.length), at };
}

const pct = (minute: number, t: Timeline) =>
  `${Math.max(0, Math.min(100, (minute / t.windowMinutes) * 100)).toFixed(2)}%`;

function Span({ s, t, lane }: { s: TimelineSpan; t: Timeline; lane: number }) {
  const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
  const wait = s.waitFrom;
  return (
    <>
      {wait !== null ? (
        <span
          className="c05-span c05-span--wait"
          aria-hidden="true"
          style={
            {
              '--from': pct(wait, t),
              '--len': pct(Math.max(s.start - wait, 1), t),
              '--lane': lane,
            } as React.CSSProperties
          }
        />
      ) : null}
      <span
        className="c05-span"
        data-kind={s.kind}
        data-state={s.state}
        title={`${s.glyph} ${s.label}`}
        style={
          {
            '--from': pct(s.start, t),
            '--len': pct(Math.max(end - s.start, 3), t),
            '--lane': lane,
          } as React.CSSProperties
        }
      >
        <span aria-hidden="true">{s.glyph}</span> {s.label}
      </span>
    </>
  );
}

function TimelineBox({ t, p }: { t: Timeline; p: P }) {
  return (
    <Box head={t.section} id="c05-timeline" tone="magenta" p={p} wide>
      <div className="c05-chart" role="img" aria-label={t.label}>
        <div className="c05-chart__axis" aria-hidden="true">
          {t.ticks.map((x) => (
            <span
              key={x.minute}
              style={{ '--at': pct(x.minute, t) } as React.CSSProperties}
            >
              {x.label}
            </span>
          ))}
          <span
            className="c05-chart__now"
            style={{ '--at': pct(t.nowMinute, t) } as React.CSSProperties}
          >
            {t.nowLabel}
          </span>
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="c05-chart__machine">
            <h3>
              <span aria-hidden="true">▌</span> {m.name}
            </h3>
            {[...m.slots, m.waiting].map((slot) => {
              const { lanes, at } = lanesOf(slot.spans, t);
              return (
                <div key={slot.id} className="c05-chart__row">
                  <span className="c05-chart__label">{slot.label}</span>
                  <span
                    className="c05-chart__track"
                    style={
                      {
                        '--now': pct(t.nowMinute, t),
                        '--lanes': lanes,
                      } as React.CSSProperties
                    }
                  >
                    {slot.spans.map((s, i) => (
                      <Span key={s.id} s={s} t={t} lane={at[i]!} />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="c05-legend">
        <strong>{t.legendTitle}</strong>{' '}
        {t.legend.map((l) => (
          <span key={l.state} data-state={l.state}>
            <span aria-hidden="true">{l.glyph}</span> {l.word}
          </span>
        ))}
      </p>
      <p className="c05-hint">{t.hint}</p>
      <details className="c05-fold">
        <summary>
          <span aria-hidden="true">▸ </span>
          {t.showAsTable}
        </summary>
        <Tbl
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
          dense
        />
      </details>
    </Box>
  );
}

// ----------------------------------------------------------------------------------------- screens

function Overview(p: P) {
  const { data, ui } = p;
  const o = data.overview;
  const sevTone = { problem: 'problem', 'needs-you': 'warn', note: 'info' } as const;
  const target = (scope: string | null): ScreenId | null =>
    !scope
      ? null
      : scope === data.machinePage.machineId
        ? 'machine'
        : scope.startsWith('m-')
          ? 'machines'
          : scope.startsWith('r-')
            ? 'repositories'
            : null;
  const bulletin: SectionHead = {
    id: 'bulletin',
    title: ui.sections.needsYou,
    count: data.needsYou.length,
    hint: null,
    cli: null,
  };
  const doctor: SectionHead = {
    id: 'doctor',
    title: ui.sections.doctor,
    count: data.findings.length,
    hint: null,
    cli: null,
  };
  return (
    <>
      <div className="c05-grid c05-grid--top">
        <Box head={bulletin} id="c05-bulletin" tone="yellow" p={p}>
          {data.needsYou.length === 0 ? (
            <p>{ui.empty.needsYou}</p>
          ) : (
            <ul className="c05-bulletin">
              {data.needsYou.map((n, i) => (
                <li key={n.id}>
                  <span className="c05-bulletin__no" aria-hidden="true">
                    [{i + 1}]
                  </span>
                  <span>
                    <Tag tone="warn">{ui.shell.needsYou}</Tag> {n.text}
                  </span>
                  <Link className="c05-btn c05-btn--hot" to={p.href(n.screen)}>
                    {n.action} <span aria-hidden="true">►</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Box>
        <Box head={doctor} id="c05-doctor" tone="red" p={p}>
          {data.findings.length === 0 ? (
            <p>{ui.empty.findings}</p>
          ) : (
            <ul className="c05-bulletin">
              {data.findings.map((f) => {
                const to = target(f.scope);
                return (
                  <li key={f.id}>
                    <Tag tone={sevTone[f.severity]}>{ui.severity[f.severity]}</Tag>
                    <span>
                      <strong>{f.title}</strong> {f.text}
                    </span>
                    {to ? (
                      <Link className="c05-btn c05-btn--quiet" to={p.href(to)}>
                        {f.fix}
                      </Link>
                    ) : (
                      <span className="c05-btn c05-btn--quiet" aria-disabled="true">
                        {f.fix}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Box>
      </div>
      <div className="c05-tilerow">
        <Tiles tiles={o.countTiles} p={p} big />
        <Tiles tiles={o.savingsTiles} p={p} big />
      </div>
      <PartFrame tone="cyan">
        <StepBoard env={envOf(p)} scope="overview" id="c05-board-overview" />
      </PartFrame>
      <div className="c05-grid">
        <Box head={o.bestNext} id="c05-best" tone="green" p={p}>
          <p className="c05-best">{o.bestNext.line}</p>
          <p>{o.bestNext.saves}</p>
          <p>
            <LinkItem item={o.bestNext.link} p={p} cls="c05-btn--primary" />
          </p>
        </Box>
        <Box head={o.nextToStart} id="c05-next" tone="yellow" p={p}>
          {o.nextToStart.rows.length === 0 ? (
            <p>{o.nextToStart.empty}</p>
          ) : (
            <ul className="c05-list">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <code>{r.job}</code>
                  <Tag tone={r.tone}>{r.status}</Tag>
                  <span className="c05-dim">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <p>
            <LinkItem item={o.nextToStart.link} p={p} cls="c05-btn--quiet" />
          </p>
        </Box>
        <Box head={o.routing} id="c05-routing" tone="cyan" p={p}>
          {o.routing.labels.length === 0 ? (
            <p>{o.routing.empty}</p>
          ) : (
            <ul className="c05-labels">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <p>
            <LinkItem item={o.routing.link} p={p} cls="c05-btn--quiet" />
          </p>
        </Box>
      </div>
      <Box head={o.machines} id="c05-machines" tone="cyan" p={p} wide>
        {o.machines.cards.length === 0 ? (
          <p>
            {o.machines.empty} <LinkItem item={o.machines.addLink} p={p} />
          </p>
        ) : (
          <ul className="c05-cards">
            {o.machines.cards.map((c) => {
              const m = data.machines.find((x) => x.id === c.machineId);
              return (
                <li key={c.machineId} data-tone={machineTone(m)}>
                  <h3>
                    <span aria-hidden="true">{GLYPH[machineTone(m)]}</span> {c.title}
                  </h3>
                  {c.status ? (
                    <p>
                      <Tag tone={machineTone(m)}>{c.status}</Tag>
                    </p>
                  ) : null}
                  <Meter16 m={c.cpu} over={m?.overBudget ? ui.overBudget : null} />
                  <Meter16 m={c.memory} />
                  <p className="c05-dim">{c.running}</p>
                  <p>
                    <LinkItem item={c.link} p={p} cls="c05-btn--quiet" />
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </Box>
      <TimelineBox t={o.timeline} p={p} />
    </>
  );
}

function Machines(p: P) {
  const { data } = p;
  const m = data.machinesList;
  return (
    <>
      <Box head={m.section} id="c05-machines" tone="cyan" p={p} wide>
        <div className="c05-tools">
          <label className="c05-field">
            <span>{m.search}</span> <input type="search" data-search />
          </label>
          <Chips label={m.chips.label} chips={m.chips.chips} p={p} />
        </div>
        <p className="c05-dim">{m.countText}</p>
        {m.rows.length === 0 ? (
          <p>{m.empty}</p>
        ) : (
          <Tbl
            caption={m.caption}
            columns={m.columns}
            rowKey={(i) => m.rows[i]!.id}
            rows={m.rows.map((r) => {
              const mach = data.machines.find((x) => x.id === r.id);
              const tone = machineTone(mach);
              return [
                <Link key="l" to={p.href('machine')}>
                  {r.name}
                </Link>,
                r.system,
                r.pool,
                r.budget,
                <Tag key="s" tone={tone}>
                  {r.state}
                  {mach?.overBudget ? ` · ${p.ui.overBudget}` : ''}
                </Tag>,
                <LinkItem key="a" item={r.action} p={p} cls="c05-btn--quiet" />,
              ];
            })}
          />
        )}
      </Box>
      <p className="c05-actions">
        <LinkItem item={m.primary} p={p} cls="c05-btn--primary" />
      </p>
    </>
  );
}

function BlockView({ b, p }: { b: Block; p: P }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c05-facts">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c05-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return <Tiles tiles={b.tiles} p={p} />;
    case 'table': {
      const cut = 8;
      const head = b.rows.slice(0, cut);
      const rest = b.rows.slice(cut);
      return (
        <>
          <Tbl
            caption={b.caption}
            columns={b.columns}
            rowKey={(i) => `${b.caption}-${i}`}
            rows={head.map((r) => [...r])}
            dense
          />
          {rest.length > 0 ? (
            <details className="c05-fold">
              <summary>
                <span aria-hidden="true">▸ </span>
                {p.ui.actions.seeAll} {b.rows.length}
              </summary>
              <Tbl
                caption={b.caption}
                columns={b.columns}
                rowKey={(i) => `${b.caption}-r${i}`}
                rows={rest.map((r) => [...r])}
                dense
              />
            </details>
          ) : null}
        </>
      );
    }
    case 'choice':
      return (
        <fieldset className="c05-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label}>
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small className="c05-dim"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <p>
          <label className="c05-field">
            <span>{b.label}</span> <input type="text" defaultValue={b.value} size={8} />
            {b.unit ? <span>{b.unit}</span> : null}
          </label>
          {b.help ? <small className="c05-dim"> {b.help}</small> : null}
        </p>
      );
    case 'switch':
      return (
        <p>
          <label className="c05-check">
            <input type="checkbox" role="switch" defaultChecked={b.on} />
            <span>{b.label}</span>
          </label>{' '}
          <span className="c05-dim">{b.text}</span>
        </p>
      );
    case 'check':
      return (
        <p>
          <label className="c05-check">
            <input type="checkbox" defaultChecked={b.checked} />
            <span>{b.label}</span>
          </label>
          {b.help ? <small className="c05-dim"> {b.help}</small> : null}
        </p>
      );
    case 'button':
      return (
        <p>
          <button type="button" className="c05-btn" data-danger={b.danger}>
            {b.label}
          </button>
        </p>
      );
  }
}

function MachineScreen(p: P) {
  const m = p.data.machinePage;
  const tones: BoxTone[] = [
    'cyan',
    'green',
    'magenta',
    'yellow',
    'cyan',
    'green',
    'magenta',
    'yellow',
    'red',
  ];
  return (
    <>
      <nav className="c05-jump" aria-label={p.ui.shell.setupSections}>
        {m.sections.map((s, i) => (
          <a key={s.id} href={`#c05-${s.id}`}>
            <span aria-hidden="true">[{letterOf(i)}]</span> {s.title}
          </a>
        ))}
      </nav>
      <p className="c05-actions c05-actions--start">
        <button type="button" className="c05-btn c05-btn--hot">
          {m.stop}
        </button>
        <span className="c05-dim">{m.hint}</span>
      </p>
      <div className="c05-grid c05-grid--machine">
        {m.sections.map((s, i) => (
          <Box
            key={s.id}
            head={{ id: s.id, title: s.title, count: null, hint: null, cli: null }}
            id={`c05-${s.id}`}
            tone={
              s.id === 'remove' || i === m.sections.length - 1
                ? 'red'
                : (tones[i % tones.length] ?? 'cyan')
            }
            p={p}
            wide={s.blocks.some((b) => b.kind === 'table' || b.kind === 'tiles')}
          >
            {s.blocks.map((b, j) => (
              <BlockView key={`${s.id}-${j}`} b={b} p={p} />
            ))}
          </Box>
        ))}
      </div>
      <div className="c05-savebar">
        <span>
          <span aria-hidden="true">◷ </span>
          {m.saveBar.unsaved}
        </span>
        <button type="button" className="c05-btn" disabled>
          {m.saveBar.cancel}
        </button>
        <button type="button" className="c05-btn c05-btn--primary" disabled>
          {m.saveBar.save}
        </button>
      </div>
    </>
  );
}

function PoolScreen(p: P) {
  const o = p.data.pool;
  return (
    <>
      <Tiles tiles={o.tiles} p={p} big />
      <PartFrame tone="magenta">
        <PoolTree env={envOf(p)} id="c05-tree" />
      </PartFrame>
      <Box head={o.queuePlan} id="c05-queue" tone="yellow" p={p} wide>
        <p>
          <LinkItem item={o.queuePlan.link} p={p} cls="c05-btn--quiet" />
        </p>
        {o.queuePlan.rows.length === 0 ? (
          <p>{o.queuePlan.empty}</p>
        ) : (
          <Tbl
            caption={o.queuePlan.caption}
            columns={o.queuePlan.columns}
            rowKey={(i) => o.queuePlan.rows[i]!.id}
            rows={o.queuePlan.rows.map((r) => [
              <span key="n" className="c05-no">
                {r.position}
              </span>,
              <>
                <code>{r.job}</code>
                <br />
                <small className="c05-dim">
                  {r.repository} {r.runId}
                </small>
              </>,
              <>
                {r.why}{' '}
                {r.needsYou ? (
                  <Tag tone="warn">
                    <strong className="c05-hot">{r.needsYou}</strong>
                  </Tag>
                ) : null}
              </>,
              r.start,
              r.place,
            ])}
          />
        )}
      </Box>
      <div className="c05-grid">
        <Box head={o.running} id="c05-running" tone="green" p={p} wide>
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
                <Tag key="s" tone={r.tone}>
                  {r.state}
                </Tag>,
                r.timer,
              ])}
            />
          )}
        </Box>
        <Box head={o.routing} id="c05-labels" tone="cyan" p={p} wide>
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
        </Box>
      </div>
    </>
  );
}

function JobsScreen(p: P) {
  const j = p.data.jobsList;
  return (
    <>
      <Box head={j.section} id="c05-jobs" tone="cyan" p={p} wide>
        <Chips label={j.stateChips.label} chips={j.stateChips.chips} p={p} />
        <div className="c05-tools">
          <div role="group" aria-label={j.view.label} className="c05-chips">
            {j.view.options.map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={o.current}
                className="c05-btn c05-btn--chip"
              >
                {o.label}
              </button>
            ))}
          </div>
          <label className="c05-field c05-field--grow">
            <span>{j.search.label}</span>
            <input type="search" data-search placeholder={j.search.placeholder} />
          </label>
        </div>
        <details className="c05-fold" open>
          <summary>
            <span aria-hidden="true">▸ </span>
            {j.filters.toggle}: {j.filters.summary.join(' · ')}
          </summary>
          <div className="c05-tools">
            {j.filters.fields.map((f) => (
              <label key={f.id} className="c05-field">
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
        <p className="c05-dim">{j.countText}</p>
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
                <small className="c05-dim">
                  {r.repository} {r.runId}
                </small>
              </>,
              <Tag key="s" tone={r.tone}>
                {r.status}
              </Tag>,
              r.machine,
              r.start,
              r.why ? (
                <details key="w" className="c05-why">
                  <summary>{j.why}</summary>
                  {r.why}
                </details>
              ) : (
                '—'
              ),
            ])}
          />
        )}
        <p className="c05-dim">{j.footer}</p>
      </Box>
      <p className="c05-actions">
        <button type="button" className="c05-btn">
          {j.export}
        </button>
      </p>
    </>
  );
}

function RepositoriesScreen(p: P) {
  const r = p.data.repoSetup;
  const tone = { 'needs-you': 'yellow', using: 'green', 'not-using': 'grey' } as const;
  return (
    <>
      <Tiles tiles={r.tiles} p={p} big />
      <p className="c05-note">
        <span>{r.note.text}</span>{' '}
        <button type="button" className="c05-btn">
          {r.note.action}
        </button>
      </p>
      <div className="c05-grid">
        {r.groups.map((g) =>
          g.rows.length === 0 && g.id === 'needs-you' ? null : (
            <Box key={g.id} head={g.section} id={`c05-${g.id}`} tone={tone[g.id]} p={p}>
              {g.action ? (
                <p>
                  <button
                    type="button"
                    className="c05-btn"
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
                <ul className="c05-ticks">
                  {g.rows.map((row) => (
                    <li key={row.id}>
                      <label className="c05-check">
                        <input type="checkbox" disabled={row.locked !== null} />
                        <span>{row.name}</span>
                      </label>
                      {row.aside ? <small className="c05-dim">{row.aside}</small> : null}
                    </li>
                  ))}
                </ul>
              )}
            </Box>
          ),
        )}
      </div>
      <div className="c05-savebar">
        <span>{r.actionBar.selected}</span>
        <button type="button" className="c05-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="c05-btn c05-btn--primary"
          disabled
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
      </div>
      <div className="c05-grid">
        <Box head={r.githubApp} id="c05-app" tone="magenta" p={p}>
          <dl className="c05-facts">
            {r.githubApp.facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Box>
        <Box head={r.switchPane} id="c05-switch" tone="cyan" p={p}>
          <p>{r.switchPane.text}</p>
          <p>
            <button type="button" className="c05-btn">
              {r.switchPane.button}
            </button>
          </p>
        </Box>
      </div>
    </>
  );
}

function SuggestionsScreen(p: P) {
  const s = p.data.suggestions;
  const sure = (w: string) => {
    const i = ['sure', 'likely'].indexOf(w);
    return i === 0 ? '▓▓▓' : i === 1 ? '▓▓░' : '▓░░';
  };
  return (
    <>
      <div className="c05-tools">
        <div role="group" aria-label={s.views.label} className="c05-chips">
          {s.views.options.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={o.current}
              className="c05-btn c05-btn--chip"
            >
              {o.label}
            </button>
          ))}
        </div>
        <Chips label={s.projects.label} chips={s.projects.chips} p={p} />
      </div>
      <Box head={s.section} id="c05-suggestions" tone="green" p={p} wide>
        {s.rows.length === 0 ? (
          <p>{s.empty}</p>
        ) : (
          <Tbl
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => s.rows[i]!.id}
            rows={s.rows.map((r) => [
              <span key="n" className="c05-no">
                {r.rank}
              </span>,
              <>
                <strong>{r.title}</strong>
                <br />
                <small className="c05-dim">
                  {r.fixLabel} {r.fix}
                </small>
              </>,
              <span key="s">
                <span aria-hidden="true" className="c05-sure">
                  {sure(r.sure)}
                </span>{' '}
                {r.sure}
              </span>,
              r.saves,
              r.who,
            ])}
          />
        )}
      </Box>
      <p className="c05-actions">
        <button type="button" className="c05-btn c05-btn--primary">
          {s.primary} <span aria-hidden="true">►</span>
        </button>
      </p>
    </>
  );
}

const PROGRESS: Record<string, string> = {
  done: '▓▓▓▓',
  active: '▒▒░░',
  later: '░░░░',
  failed: '▓▓░░',
};
const PROGRESS_TONE: Record<string, Tone> = {
  done: 'ok',
  active: 'info',
  later: 'off',
  failed: 'problem',
};

function AddMachine(p: P) {
  const { data, wizardState, wizardHref, ui } = p;
  const w = data.wizard;
  const st: WizardState = w.states[wizardState];
  const w2 = ui.wizardWords;
  const running = st.id === 'running';
  const states = Object.keys(w.states) as (keyof typeof w.states)[];
  const head = (id: string, title: string): SectionHead => ({
    id,
    title,
    count: null,
    hint: null,
    cli: null,
  });
  return (
    <>
      <nav aria-label={w2.stateLabel} className="c05-states">
        <ul>
          {states.map((k) => (
            <li key={k}>
              <Link
                className="c05-btn c05-btn--chip"
                to={wizardHref(k)}
                aria-current={k === wizardState ? 'true' : undefined}
              >
                {w.states[k].label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="c05-grid c05-grid--wizard">
        <Box head={head('steps', w2.steps)} id="c05-steps" tone="cyan" p={p}>
          <ol className="c05-steps">
            {w.steps.map((s, i) => (
              <li
                key={s.id}
                aria-current={i === st.current ? 'step' : undefined}
                data-state={i < st.current ? 'done' : i === st.current ? 'now' : 'later'}
              >
                <span className="c05-steps__no" aria-hidden="true">
                  [{i + 1}]
                </span>
                <span>
                  <strong>{s.name}</strong>
                  <br />
                  <small className="c05-dim">{s.line}</small>
                </span>
                <span aria-hidden="true" className="c05-steps__mark">
                  {i < st.current ? '✓' : i === st.current ? '►' : '○'}
                </span>
              </li>
            ))}
          </ol>
        </Box>
        <Box
          head={head('live', w2.live)}
          id="c05-live"
          tone={
            wizardState === 'failed' ? 'red' : wizardState === 'done' ? 'green' : 'yellow'
          }
          p={p}
        >
          <p className="c05-best">{st.line}</p>
          <ul className="c05-progress" data-busy={running}>
            {st.progress.map((q) => (
              <li key={q.name}>
                <span>{q.name}</span>
                <span
                  className="c05-progress__bar"
                  aria-hidden="true"
                  data-state={q.status}
                >
                  {PROGRESS[q.status] ?? ''}
                </span>
                <Tag tone={PROGRESS_TONE[q.status] ?? 'off'}>{q.status}</Tag>
              </li>
            ))}
          </ul>
          <p className="c05-actions c05-actions--start">
            <button
              type="button"
              className="c05-btn c05-btn--primary"
              disabled={running}
              aria-busy={running}
            >
              {st.primary}
            </button>
            {st.stop ? (
              <button type="button" className="c05-btn c05-btn--hot">
                {st.stop}
              </button>
            ) : null}
            {running ? (
              <span className="c05-dim c05-blink">{ui.busy.joining} ▌</span>
            ) : null}
          </p>
        </Box>
        {st.current <= 1 || st.current === 3 ? (
          <Box
            head={head('command', w2.command)}
            id="c05-command"
            tone="magenta"
            p={p}
            wide
          >
            <div className="c05-forms">
              <fieldset className="c05-choice">
                <legend>{w2.system}</legend>
                {w.systems.map((s, i) => (
                  <label key={s.id}>
                    <input type="radio" name="c05-system" defaultChecked={i === 0} />
                    <span>{s.label}</span>
                  </label>
                ))}
              </fieldset>
              <fieldset className="c05-choice">
                <legend>{w2.how}</legend>
                {w.methods.map((m, i) => (
                  <label key={m.id}>
                    <input type="radio" name="c05-how" defaultChecked={i === 0} />
                    <span>{m.label}</span>
                  </label>
                ))}
              </fieldset>
            </div>
            <pre className="c05-pre">{w.joinCommand.linux}</pre>
            <p>
              {w2.oneTimeCode}: <code className="c05-hot">{w.oneTimeCode}</code>{' '}
              <span className="c05-dim">{w.codeLine}</span>
            </p>
          </Box>
        ) : null}
      </div>
    </>
  );
}

// ----------------------------------------------------------------------------------------- shared parts

/** The props a shared part needs, from the layout's own props. */
const envOf = (p: P): PartEnv => ({
  data: p.data,
  ui: p.ui,
  graph: p.graph,
  useGraphClock: p.useGraphClock,
  href: p.href,
});

/** A double-line frame around a shared part; the part draws its own title, set here like a box title. */
function PartFrame({ tone, children }: { tone: BoxTone; children: ReactNode }) {
  return (
    <div className="c05-box c05-part" data-tone={tone}>
      {children}
    </div>
  );
}

function RunScreen(p: P) {
  const [q] = useSearchParams();
  return (
    <PartFrame tone="green">
      <StepBoard
        env={envOf(p)}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="c05-board-run"
      />
    </PartFrame>
  );
}

/** A runner: its board, and the board of its machine (one lane per runner of the machine). */
function RunnerScreen(p: P) {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <PartsLive env={envOf(p)}>
      <PartFrame tone="green">
        <StepBoard env={envOf(p)} scope="runner" subject={runner} id="c05-board-runner" />
      </PartFrame>
      <PartFrame tone="cyan">
        <StepBoard
          env={envOf(p)}
          scope="machine"
          subject={machine}
          id="c05-board-machine"
        />
      </PartFrame>
    </PartsLive>
  );
}

// ----------------------------------------------------------------------------------------- settings > UX

/** The colours of a swatch: CSS variables that carry data values (the theme's own colours). */
const swatchVars = (v: ThemeVars): React.CSSProperties =>
  ({
    '--sw-0': v['bg-0'],
    '--sw-1': v['bg-1'],
    '--sw-2': v.accent,
    '--sw-3': v.ok,
    '--sw-4': v.waiting,
    '--sw-5': v.problem,
  }) as React.CSSProperties;

function Swatch({ v, word }: { v: ThemeVars; word: string }) {
  return (
    <span className="c05-sw" style={swatchVars(v)}>
      <span className="c05-sw__word">{word}</span>
      <span className="c05-sw__chips" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}

/** A small live preview of a layout in the theme in force: a bar, a menu, three lit tiles and two rows, in blocks. */
function Preview() {
  return (
    <span className="c05-pv" aria-hidden="true">
      <span className="c05-pv__bar">▓▓▓▓▓▓▒▒░░</span>
      <span className="c05-pv__menu">
        <i>▀▀▀</i>
        <i>▀▀▀</i>
        <i>▀▀▀</i>
      </span>
      <span className="c05-pv__tiles">
        <i data-tone="ok">██</i>
        <i data-tone="waiting">██</i>
        <i data-tone="problem">██</i>
      </span>
      <span className="c05-pv__rows">▒▒▒▒▒▒▒▒▒▒▒▒</span>
      <span className="c05-pv__rows">░░░░░░░░░░░░</span>
    </span>
  );
}

function UxScreen(p: P) {
  const { data, ui } = p;
  const u = data.ux;
  const prefs = usePrefs();
  const go = useNavigate();
  const own = layoutBySlug(prefs.layout);
  const themes = [
    {
      id: DEFAULT_THEME,
      name: `${own?.name ?? ''} ${ui.review.themeDefaultSuffix}`,
      set: own!.theme,
    },
    ...THEMES,
  ];
  return (
    <>
      <Box head={u.layout} id="c05-ux-layout" tone="cyan" p={p} wide>
        <p>{u.layout.help}</p>
        <ul className="c05-uxlayouts">
          {data.layouts.map((l, i) => {
            const current = l.slug === prefs.layout;
            return (
              <li key={l.slug}>
                <button
                  type="button"
                  className="c05-uxcard"
                  aria-pressed={current}
                  onClick={() => {
                    prefs.setLayout(l.slug);
                    go(layoutPath(l.slug, 'ux'));
                  }}
                >
                  <Preview />
                  <span className="c05-uxcard__name">
                    <span className="c05-no" aria-hidden="true">
                      {i + 1}
                    </span>{' '}
                    {current ? '✓ ' : ''}
                    {l.name}
                    {current ? ` (${u.current})` : ''}
                  </span>
                  <span className="c05-dim">{l.description}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Box>
      <Box head={u.theme} id="c05-ux-theme" tone="magenta" p={p} wide>
        <fieldset className="c05-uxfield">
          <legend className="c05-sr">{u.theme.title}</legend>
          <p>{u.theme.help}</p>
          <ul className="c05-uxthemes">
            {themes.map((t) => (
              <li key={t.id}>
                <label className="c05-uxtheme">
                  <input
                    type="radio"
                    name="ux-theme"
                    value={t.id}
                    checked={prefs.theme === t.id}
                    onChange={() => prefs.setTheme(t.id)}
                  />
                  <span className="c05-uxtheme__name">{t.name}</span>
                  <Swatch v={t.set.dark} word={u.sides.dark} />
                  <Swatch v={t.set.light} word={u.sides.light} />
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      </Box>
      <div className="c05-grid c05-uxrow">
        <section className="c05-box" data-tone="yellow" aria-labelledby="c05-ux-graphs">
          <h2 id="c05-ux-graphs">
            <span aria-hidden="true">╡ </span>
            {u.graphs.label}
            <span aria-hidden="true"> ╞</span>
          </h2>
          <fieldset className="c05-uxfield">
            <legend className="c05-sr">{u.graphs.label}</legend>
            <p>{u.graphs.help}</p>
            {u.graphs.choices.map((c) => (
              <label key={c.value} className="c05-uxopt">
                <input
                  type="radio"
                  name="ux-graphs"
                  value={c.value}
                  checked={prefs.graphs === c.value}
                  onChange={() =>
                    prefs.setGraphs(c.value === 'dotted' ? 'dotted' : 'blocks')
                  }
                />
                {c.label}
              </label>
            ))}
          </fieldset>
        </section>
        <section className="c05-box" data-tone="green" aria-labelledby="c05-ux-text">
          <h2 id="c05-ux-text">
            <span aria-hidden="true">╡ </span>
            {u.textSize.label}
            <span aria-hidden="true"> ╞</span>
          </h2>
          <fieldset className="c05-uxfield">
            <legend className="c05-sr">{u.textSize.label}</legend>
            <p>{u.textSize.help}</p>
            {TEXT_SIZE_STEPS.map((n) => (
              <label key={n} className="c05-uxopt">
                <input
                  type="radio"
                  name="ux-text"
                  value={n}
                  checked={prefs.textSize === n}
                  onChange={() => prefs.setTextSize(n)}
                />
                {n}%
              </label>
            ))}
          </fieldset>
        </section>
        <section className="c05-box" data-tone="red" aria-labelledby="c05-ux-mode">
          <h2 id="c05-ux-mode">
            <span aria-hidden="true">╡ </span>
            {u.mode.label}
            <span aria-hidden="true"> ╞</span>
          </h2>
          <fieldset className="c05-uxfield">
            <legend className="c05-sr">{u.mode.label}</legend>
            <p>{u.mode.help}</p>
            {u.mode.choices.map((c) => (
              <label key={c.value} className="c05-uxopt">
                <input
                  type="radio"
                  name="ux-mode"
                  value={c.value}
                  checked={prefs.modeChoice === c.value}
                  onChange={() =>
                    prefs.setModeChoice(
                      c.value === 'light'
                        ? 'light'
                        : c.value === 'system'
                          ? 'system'
                          : 'dark',
                    )
                  }
                />
                {c.label}
              </label>
            ))}
          </fieldset>
        </section>
      </div>
    </>
  );
}

const BODIES = {
  ux: UxScreen,
  run: RunScreen,
  runner: RunnerScreen,
  overview: Overview,
  machines: Machines,
  machine: MachineScreen,
  pool: PoolScreen,
  jobs: JobsScreen,
  repositories: RepositoriesScreen,
  suggestions: SuggestionsScreen,
  'add-machine': AddMachine,
} as const;

// ----------------------------------------------------------------------------------------- frame

function NavEntry({
  item,
  n,
  onGo,
}: {
  item: NavAreaItem | NavSubItem;
  n?: number;
  onGo?: () => void;
}) {
  const inner = (
    <>
      {n !== undefined ? (
        <span aria-hidden="true">[{n}]</span>
      ) : (
        <span aria-hidden="true">▸</span>
      )}{' '}
      {item.label}
    </>
  );
  if (item.href === null)
    return (
      <span className="c05-menu__item" aria-disabled="true">
        {inner}
      </span>
    );
  return (
    <Link
      className="c05-menu__item"
      to={item.href}
      aria-current={item.current ? 'page' : undefined}
      onClick={onGo}
    >
      {inner}
    </Link>
  );
}

function Palette({ p, onClose }: { p: P; onClose: () => void }) {
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  useEffect(() => ref.current?.focus(), []);
  const list = useMemo(
    () =>
      p.nav.commands.filter((c) =>
        c.label.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [p.nav.commands, q],
  );
  return (
    <div
      className="c05-palette"
      role="dialog"
      aria-modal="true"
      aria-label={p.ui.shell.commandsTitle}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <div className="c05-palette__box">
        <label htmlFor={id} className="c05-dim">
          {p.ui.shell.commandsSearch}
        </label>
        <div className="c05-palette__input">
          <span aria-hidden="true">❯</span>
          <input
            id={id}
            ref={ref}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              const first = list.find((c) => c.href);
              if (e.key === 'Enter' && first?.href) {
                nav(first.href);
                onClose();
              }
            }}
          />
        </div>
        {list.length === 0 ? (
          <p>{p.ui.shell.commandsEmpty}</p>
        ) : (
          <ul>
            {list.map((c, i) => (
              <li key={c.id}>
                <span aria-hidden="true">[{i + 1}]</span>
                {c.href ? (
                  <Link to={c.href} onClick={onClose}>
                    {c.label}
                  </Link>
                ) : (
                  <span aria-disabled="true">{c.label}</span>
                )}
                <small className="c05-dim">{c.hint}</small>
                <code className="c05-dim">{c.realPath}</code>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="c05-btn" onClick={onClose}>
          {p.ui.shell.menuClose}
        </button>
      </div>
    </div>
  );
}

export default function BulletinBoard(p: P) {
  const { data, ui, nav, screen } = p;
  const sh = ui.shell;
  const h = nav.header;
  const head = data.pages[screen];
  const go = useNavigate();
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const paletteBtn = useRef<HTMLButtonElement>(null);
  const Body = BODIES[screen];
  const banner = useMemo(() => bannerRows(h.product), [h.product]);
  const allOnline = data.summary.machinesOnline === data.summary.machinesTotal;

  useEffect(() => setMenu(false), [screen]);

  // Keys: 1 to 7 open the numbered areas, / searches, j and k move, Ctrl+K opens the commands.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      return (
        !!t &&
        (t.tagName === 'INPUT' ||
          t.tagName === 'TEXTAREA' ||
          t.tagName === 'SELECT' ||
          t.isContentEditable)
      );
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((o) => !o);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= nav.areas.length) {
        e.preventDefault();
        e.stopPropagation();
        const a = nav.areas[n - 1]!;
        if (a.href) go(a.href);
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        const s = document.querySelector<HTMLInputElement>('.c05 [data-search]');
        if (s) s.focus();
        else setPalette(true);
      } else if (e.key === 'j' || e.key === 'k') {
        const all = Array.from(
          document.querySelectorAll<HTMLElement>(
            '.c05 main a[href], .c05 main button:not([disabled]), .c05 main summary',
          ),
        );
        const at = all.indexOf(document.activeElement as HTMLElement);
        const next = e.key === 'j' ? at + 1 : at - 1;
        all[Math.max(0, Math.min(all.length - 1, next))]?.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [go, nav.areas]);

  const closePalette = () => {
    setPalette(false);
    paletteBtn.current?.focus();
  };

  return (
    <div className="c05-frame">
      <div className="c05-ansi" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <header className="c05-header">
        <pre className="c05-banner" aria-hidden="true">
          {banner.map((r, i) => (
            <span key={i} data-row={i}>
              {r}
              {'\n'}
            </span>
          ))}
        </pre>
        <div className="c05-sysop">
          <p className="c05-sysop__product">{h.product}</p>
          <p className="c05-sysop__line">
            <Tag tone={allOnline ? 'ok' : 'warn'}>{h.status}</Tag>
            <Tag tone="ok">{h.live}</Tag>
            <span className="c05-dim">
              {ui.asOfLabel} {data.asOf}
            </span>
          </p>
          <p className="c05-sysop__line">
            <span>
              <span aria-hidden="true">☻ </span>
              {h.login} <span className="c05-dim">{h.role}</span>
            </span>
            <button
              type="button"
              ref={paletteBtn}
              className="c05-btn c05-btn--quiet"
              aria-haspopup="dialog"
              aria-expanded={palette}
              onClick={() => setPalette((o) => !o)}
            >
              {sh.commands} <kbd>{sh.paletteHint}</kbd>
            </button>
          </p>
        </div>
      </header>
      <Shade />
      {palette ? <Palette p={p} onClose={closePalette} /> : null}
      <div className="c05-menu">
        <button
          type="button"
          className="c05-menu__toggle c05-btn"
          aria-expanded={menu}
          aria-controls="c05-areas"
          onClick={() => setMenu((o) => !o)}
        >
          <span aria-hidden="true">{menu ? '▼' : '►'}</span>{' '}
          {menu ? sh.menuClose : `${sh.menuHere}: ${nav.area.label}`}
        </button>
        <div id="c05-areas" className="c05-menu__panel" data-open={menu}>
          <nav aria-label={sh.areas}>
            <ul className="c05-menu__row">
              {nav.areas.map((a, i) => (
                <li key={a.id}>
                  <NavEntry item={a} n={i + 1} />
                </li>
              ))}
            </ul>
          </nav>
          {nav.sub.length > 0 ? (
            <nav aria-label={nav.subLabel} className="c05-menu__sub">
              <ul className="c05-menu__row">
                {nav.sub.map((x) => (
                  <li key={x.id}>
                    <NavEntry item={x} />
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>
      <div className="c05-status" role="status">
        <span aria-hidden="true">▌</span>
        <span>{nav.place.words}</span>
        <code>{nav.place.realPath}</code>
      </div>
      <main id="screen" tabIndex={-1} className="c05-main">
        {nav.trail.length > 0 ? (
          <nav aria-label={sh.youAreHere} className="c05-trail">
            <ol>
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
        <div className="c05-title">
          <h1>{head.title}</h1>
          {head.lead ? <p>{head.lead}</p> : null}
          <Cli cli={head.cli} label={sh.cli} />
        </div>
        <Body {...p} />
      </main>
      <Shade />
      <footer className="c05-keys">
        <ul aria-label={sh.keys}>
          {nav.keys.map((k, i) => (
            <li key={k.key}>
              <span className="c05-keys__no" aria-hidden="true">
                {i + 1}
              </span>
              <kbd>{k.key}</kbd> {k.label}
            </li>
          ))}
          <li>
            <span className="c05-keys__no" aria-hidden="true">
              {nav.keys.length + 1}
            </span>
            <kbd>{sh.paletteHint}</kbd> {sh.commands}
          </li>
        </ul>
      </footer>
    </div>
  );
}
