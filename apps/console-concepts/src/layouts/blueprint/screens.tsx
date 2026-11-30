// Blueprint: the screens. Each is a set of details on a sheet. Setup screens show no live job data, Pool screens
// watch, nothing is drawn twice. Every word comes from `data` and `ui`.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type {
  Block,
  DemoData,
  Machine,
  NavScreen,
  OverviewCard,
  Severity,
  Timeline,
  TimelineSpan,
  Tone,
} from '../../data.ts';
import type { LayoutProps } from '../../screens.ts';
import { PartsLive, PoolTree, StepBoard } from '../../parts/index.ts';
import {
  Callouts,
  Chips,
  Detail,
  Dim,
  Go,
  Meas,
  Seg,
  St,
  Table,
  machineTone,
} from './parts.tsx';

type P = LayoutProps;

const cliOf = (p: P) => p.ui.shell.cli;

/** `try` around storage: the choice still applies for this visit when storage is blocked. */
function remembered(key: string, fallback: string): string {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function remember(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Not saved; the choice stays for this page.
  }
}

const runKey = (runId: string): string => `r-${runId.replace(/\D/g, '')}`;

// ---------------------------------------------------------------------------------------------- revisions

interface Rev {
  id: string;
  severity: Severity;
  title: string | null;
  text: string;
  action: string;
  screen: NavScreen;
}

const SEV_ORDER: Record<Severity, number> = { problem: 0, 'needs-you': 1, note: 2 };
const SEV_TONE: Record<Severity, Tone> = {
  problem: 'problem',
  'needs-you': 'warn',
  note: 'info',
};
const SEV_GLYPH: Record<Severity, string> = { problem: '✕', 'needs-you': '◷', note: '●' };

/** The needs-you items and the doctor findings as one list, the worst first. An item a finding already says is kept once. */
export function revisionsOf(data: DemoData): Rev[] {
  const idents = (s: string) => s.match(/[\w.]+(?:[-/][\w.]+)+/g) ?? [];
  const covered = (text: string) =>
    data.findings.some(
      (f) => f.severity === 'needs-you' && idents(f.title).some((t) => text.includes(t)),
    );
  const screenOf = (scope: string | null): NavScreen =>
    scope?.startsWith('m-')
      ? 'machine'
      : scope?.startsWith('r-')
        ? 'repositories'
        : 'pool';
  const rows: Rev[] = [
    ...data.findings.map((f) => ({
      id: f.id,
      severity: f.severity,
      title: f.title,
      text: f.text,
      action: f.fix,
      screen: screenOf(f.scope),
    })),
    ...data.needsYou
      .filter((n) => !covered(n.text))
      .map((n) => ({
        id: n.id,
        severity: 'needs-you' as Severity,
        title: null,
        text: n.text,
        action: n.action,
        screen: n.screen,
      })),
  ];
  return rows.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]);
}

/** How many revisions need the person (problems and needs-you). */
export const needsCount = (data: DemoData): number =>
  revisionsOf(data).filter((r) => r.severity !== 'note').length;

function Revisions({ p }: { p: P }) {
  const { data, ui, href } = p;
  const rows = revisionsOf(data);
  const worst = rows[0]?.severity ?? null;
  return (
    <Detail
      id="bp-revisions"
      title={ui.sections.needsYou}
      count={rows.length}
      cliLabel={cliOf(p)}
      state={
        worst && worst !== 'note'
          ? {
              tone: SEV_TONE[worst],
              glyph: worst === 'problem' ? '✕' : '△',
              word: ui.severity[worst],
            }
          : null
      }
    >
      {rows.length === 0 ? (
        <p className="bp-empty">{ui.empty.needsYou}</p>
      ) : (
        <ul className="bp-revs">
          {rows.map((r, i) => (
            <li key={r.id} className="bp-rev" data-sev={r.severity}>
              <span className="bp-rev__mark" aria-hidden="true">
                △{i + 1}
              </span>
              <St tone={SEV_TONE[r.severity]} glyph={SEV_GLYPH[r.severity]}>
                {ui.severity[r.severity]}
              </St>
              <span className="bp-rev__text">
                {r.title ? <strong>{r.title}</strong> : null}
                {r.title ? <span className="bp-rev__sub">{r.text}</span> : r.text}
              </span>
              <Link className="bp-btn" to={href(r.screen)}>
                {r.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Detail>
  );
}

// ---------------------------------------------------------------------------------------------- elevations

/** Slot cells: hatched held, empty free, dashed when the machine takes no job. A decoration; the words carry it. */
export function SlotCells({
  used,
  total,
  dashed,
}: {
  used: number;
  total: number;
  dashed: boolean;
}) {
  return (
    <span
      className="bp-slots"
      aria-hidden="true"
      data-dashed={dashed ? 'true' : undefined}
    >
      {Array.from({ length: total }, (_, i) => (
        <i key={i} data-held={i < used ? 'true' : undefined} />
      ))}
    </span>
  );
}

function Elevation({ card, m, p }: { card: OverviewCard; m: Machine | undefined; p: P }) {
  const { ui, href } = p;
  const name = m?.name ?? card.title;
  const spec = card.title.startsWith(name) ? card.title.slice(name.length).trim() : '';
  const offline = m?.state === 'offline';
  const taking = m?.state === 'drained';
  const over = m?.overBudget ?? false;
  const budgetText = (n: number | undefined) =>
    n === undefined ? undefined : `${ui.columns.loadBudget} ${n}%`;
  return (
    <li
      className="bp-elev"
      data-offline={offline ? 'true' : undefined}
      data-over={over ? 'true' : undefined}
    >
      <div className="bp-elev__head">
        <h3 className="bp-elev__name">{name}</h3>
        {spec ? <span className="bp-elev__spec">{spec}</span> : null}
        {offline ? (
          <St tone="off">{card.status ?? ui.machineState.offline}</St>
        ) : taking ? (
          <St tone="warn" glyph="⊘">
            {card.status ?? ui.machineState.drained}
          </St>
        ) : over ? (
          <St tone="problem">{ui.overBudget}</St>
        ) : null}
      </div>
      <Meas
        meter={card.cpu}
        budget={m?.loadBudget ?? null}
        over={over}
        budgetText={budgetText(m?.loadBudget)}
      />
      <Meas
        meter={card.memory}
        budget={m?.memoryBudget ?? null}
        over={over}
        budgetText={budgetText(m?.memoryBudget)}
      />
      {m ? (
        <div className="bp-meas">
          <span className="bp-meas__l">{ui.columns.slots}</span>
          <SlotCells used={m.slotsUsed} total={m.slotsTotal} dashed={offline || taking} />
          <span className="bp-meas__n">
            {m.slotsUsed} {ui.shell.of} {m.slotsTotal}
          </span>
        </div>
      ) : null}
      <div className="bp-elev__foot">
        <span className="bp-elev__jobs">{card.running}</span>
        <Go item={card.link} href={href} />
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------------------------- schedule

const clamp = (n: number) => Math.max(0, Math.min(100, n));

function Schedule({ t, p }: { t: Timeline; p: P }) {
  const { ui } = p;
  const [shift, setShift] = useState(0);
  const [asTable, setAsTable] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 600,
  );
  const at = (minute: number) =>
    `${clamp(((minute - shift) / t.windowMinutes) * 100).toFixed(2)}%`;
  const span = (s: TimelineSpan) => {
    const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
    const from = clamp(((s.start - shift) / t.windowMinutes) * 100);
    const to = clamp(((end - shift) / t.windowMinutes) * 100);
    return { from, len: Math.max(to - from, 1.2), shown: to > 0 && from < 100 };
  };
  return (
    <Detail
      id="bp-schedule"
      title={t.section.title}
      count={null}
      cli={t.section.cli}
      cliLabel={cliOf(p)}
      aside={
        <span className="bp-scroll">
          <button
            type="button"
            className="bp-btn bp-btn--sq"
            aria-label={t.scroll.left}
            onClick={() => setShift((s) => Math.max(-120, s - 60))}
          >
            ◄
          </button>
          <button
            type="button"
            className="bp-btn bp-btn--sq"
            aria-label={t.scroll.right}
            onClick={() => setShift((s) => Math.min(120, s + 60))}
          >
            ►
          </button>
          <button
            type="button"
            className="bp-btn bp-btn--sq"
            aria-label={t.scroll.auto}
            title={t.scroll.auto}
            aria-pressed={shift === 0}
            onClick={() => setShift(0)}
          >
            ┆
          </button>
        </span>
      }
    >
      <div
        className="bp-chart"
        role="img"
        aria-label={t.label}
        data-hidden={asTable ? 'true' : undefined}
      >
        <div className="bp-chart__axis" aria-hidden="true">
          {t.ticks.map((x) => (
            <span key={x.minute} style={{ '--at': at(x.minute) } as React.CSSProperties}>
              {x.label}
            </span>
          ))}
        </div>
        {t.machines.map((m) => (
          <div key={m.machineId} className="bp-chart__machine">
            <h3 className="bp-chart__mname">{m.name}</h3>
            {[...m.slots, m.waiting].map((slot) => (
              <div
                key={slot.id}
                className="bp-chart__row"
                data-waiting={slot.id === m.waiting.id ? 'true' : undefined}
              >
                <span className="bp-chart__label">{slot.label}</span>
                <span className="bp-chart__track">
                  {slot.spans.map((s) => {
                    const g = span(s);
                    if (!g.shown) return null;
                    return (
                      <span
                        key={s.id}
                        className="bp-span"
                        data-kind={s.kind}
                        data-state={s.state}
                        title={`${s.glyph} ${s.label}`}
                        style={
                          {
                            '--from': `${g.from}%`,
                            '--len': `${g.len}%`,
                          } as React.CSSProperties
                        }
                      >
                        <span aria-hidden="true">{s.glyph}</span> {s.label}
                      </span>
                    );
                  })}
                </span>
              </div>
            ))}
          </div>
        ))}
        <span className="bp-chart__plot" aria-hidden="true">
          <span
            className="bp-chart__now"
            style={{ '--at': at(t.nowMinute) } as React.CSSProperties}
          >
            <b>{t.nowLabel}</b>
          </span>
        </span>
      </div>
      <p className="bp-legend-row">
        <span>{t.legendTitle}</span>
        {t.legend.map((l) => (
          <span key={l.state} className="bp-legend-item">
            <i className="bp-key" data-state={l.state} aria-hidden="true" /> {l.glyph}{' '}
            {l.word}
          </span>
        ))}
      </p>
      <details
        className="bp-fold"
        open={asTable}
        onToggle={(e) => setAsTable((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary>{t.showAsTable}</summary>
        <Table
          caption={t.label}
          columns={t.columns}
          rowKey={(i) => t.rows[i]!.id}
          rows={t.rows.map((r) => [r.slot, r.job, r.state, r.start, r.end])}
        />
      </details>
      <span className="bp-sr">{ui.shell.live}</span>
    </Detail>
  );
}

// ---------------------------------------------------------------------------------------------- overview

function Overview(p: P) {
  const { data, ui, href } = p;
  const o = data.overview;
  const cli = cliOf(p);
  return (
    <div className="bp-ov">
      <div className="bp-ov__rev">
        <Revisions p={p} />
      </div>
      <div className="bp-ov__strip">
        <Callouts tiles={[...o.countTiles, ...o.savingsTiles]} href={href} />
      </div>
      <div className="bp-ov__board">
        <StepBoard env={p} scope="overview" id="bp-board-overview" />
      </div>
      <div className="bp-ov__mach">
        <Detail
          id="bp-machines"
          title={o.machines.title}
          count={o.machines.count}
          cli={o.machines.cli}
          cliLabel={cli}
        >
          {o.machines.cards.length === 0 ? (
            <p className="bp-empty">
              {o.machines.empty} <Go item={o.machines.addLink} href={href} />
            </p>
          ) : (
            <ul className="bp-elevs">
              {o.machines.cards.map((c) => (
                <Elevation
                  key={c.machineId}
                  card={c}
                  m={data.machines.find((x) => x.id === c.machineId)}
                  p={p}
                />
              ))}
            </ul>
          )}
        </Detail>
      </div>
      <div className="bp-ov__rail">
        <Detail
          id="bp-best"
          title={o.bestNext.title}
          count={o.bestNext.count}
          cli={o.bestNext.cli}
          cliLabel={cli}
        >
          <p className="bp-note">
            <span className="bp-hex" aria-hidden="true">
              ⬡
            </span>
            <span>
              <strong>{o.bestNext.line}</strong>
              <br />
              {o.bestNext.saves}
              <br />
              <Go item={o.bestNext.link} href={href} />
            </span>
          </p>
        </Detail>
        <Detail
          id="bp-next"
          title={o.nextToStart.title}
          count={o.nextToStart.count}
          cli={o.nextToStart.cli}
          cliLabel={cli}
        >
          {o.nextToStart.rows.length === 0 ? (
            <p className="bp-empty">{o.nextToStart.empty}</p>
          ) : (
            <ul className="bp-next">
              {o.nextToStart.rows.map((r) => (
                <li key={r.id}>
                  <St tone={r.tone}>
                    <code>{r.job}</code>
                  </St>
                  <span>{r.status}</span>
                  <span className="bp-dimtext">{r.when}</span>
                </li>
              ))}
            </ul>
          )}
          <p>
            <Go item={o.nextToStart.link} href={href} />
          </p>
        </Detail>
        <Detail
          id="bp-routing"
          title={o.routing.title}
          count={o.routing.count}
          cli={o.routing.cli}
          cliLabel={cli}
        >
          {o.routing.labels.length === 0 ? (
            <p className="bp-empty">{o.routing.empty}</p>
          ) : (
            <ul className="bp-tags">
              {o.routing.labels.map((l) => (
                <li key={l}>
                  <code>{l}</code>
                </li>
              ))}
            </ul>
          )}
          <p>
            <Go item={o.routing.link} href={href} />
          </p>
        </Detail>
      </div>
      <div className="bp-ov__time">
        <Schedule t={o.timeline} p={p} />
      </div>
      <span className="bp-sr">{ui.shell.live}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- setup > machines

const machineGlyph = (m: Machine | undefined): { tone: Tone; glyph: string } => {
  if (!m) return { tone: 'ok', glyph: '✓' };
  if (m.state === 'offline') return { tone: 'off', glyph: '○' };
  if (m.overBudget) return { tone: 'problem', glyph: '✕' };
  if (m.state === 'drained') return { tone: 'warn', glyph: '⊘' };
  return { tone: machineTone(m.state), glyph: '✓' };
};

function Machines(p: P) {
  const { data, href } = p;
  const m = data.machinesList;
  const [q, setQ] = useState('');
  const [on, setOn] = useState<readonly string[]>([]);
  const rows = m.rows.filter((r) =>
    r.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const primary = <Go item={m.primary} href={href} className="bp-btn bp-btn--primary" />;
  return (
    <>
      <Detail
        id="bp-machines"
        title={m.section.title}
        count={m.section.count}
        cli={m.section.cli}
        cliLabel={cliOf(p)}
        aside={<span className="bp-only-wide">{primary}</span>}
      >
        <div className="bp-toolbar">
          <label className="bp-field">
            <span aria-hidden="true">/</span>
            <input
              type="search"
              className="bp-input"
              placeholder={m.search}
              aria-label={m.search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <div role="group" aria-label={m.chips.label} className="bp-chips">
            {m.chips.chips.map((c) => (
              <button
                key={c.id}
                type="button"
                className="bp-chip"
                aria-pressed={on.includes(c.id)}
                title={c.cli ?? undefined}
                onClick={() =>
                  setOn((s) =>
                    s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id],
                  )
                }
              >
                {c.label}
                {c.count === null ? '' : ` ${c.count}`}
              </button>
            ))}
          </div>
          <span className="bp-dimtext">{m.countText}</span>
        </div>
        {rows.length === 0 ? (
          <p className="bp-empty">{m.empty}</p>
        ) : (
          <Table
            className="bp-parts"
            itemMarks
            caption={m.caption}
            columns={[...m.columns, { id: '~act', label: m.rows[0]?.action.label ?? '' }]}
            labelled={['budget']}
            rowKey={(i) => rows[i]!.id}
            rows={rows.map((r) => {
              const mm = data.machines.find((x) => x.id === r.id);
              const g = machineGlyph(mm);
              return [
                <Link key="l" className="bp-link" to={href('machine')}>
                  {r.name}
                </Link>,
                r.system,
                <div key="p" className="bp-poolsize">
                  <Meas meter={r.poolCpu} />
                  <Meas meter={r.poolMemory} />
                  <span className="bp-dimtext">{r.pool}</span>
                </div>,
                r.budget,
                <St key="s" tone={g.tone} glyph={g.glyph}>
                  {r.state}
                </St>,
                <Go key="a" item={r.action} href={href} />,
              ];
            })}
          />
        )}
        <p className="bp-after-list bp-only-narrow">{primary}</p>
      </Detail>
    </>
  );
}

// ---------------------------------------------------------------------------------------------- one machine

function Facts({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="bp-facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function BlockView({
  b,
  bid,
  dirty,
  markDirty,
  values,
  setValue,
  max,
  p,
}: {
  b: Block;
  bid: string;
  dirty: boolean;
  markDirty: (id: string, differs: boolean) => void;
  values: Record<string, string>;
  setValue: (id: string, v: string) => void;
  max: { cpus: number; mem: number; cpuBudget: number | null; memBudget: number | null };
  p: P;
}) {
  void dirty;
  const { ui } = p;
  switch (b.kind) {
    case 'facts':
      return <Facts rows={b.rows} />;
    case 'text':
      return <p className={`bp-text${b.muted ? ' bp-text--muted' : ''}`}>{b.text}</p>;
    case 'tiles':
      return <Callouts tiles={b.tiles} href={p.href} />;
    case 'table': {
      const head = b.rows.slice(0, 10);
      const rest = b.rows.slice(10);
      return (
        <div className="bp-smallprint">
          <Table
            caption={b.caption}
            columns={b.columns}
            rowKey={(i) => `${bid}-${i}`}
            rows={head.map((r) => [...r])}
          />
          {rest.length > 0 ? (
            <details className="bp-fold">
              <summary aria-label={b.caption}>+{rest.length}</summary>
              <Table
                caption={b.caption}
                columns={b.columns}
                rowKey={(i) => `${bid}-r${i}`}
                rows={rest.map((r) => [...r])}
              />
            </details>
          ) : null}
        </div>
      );
    }
    case 'choice':
      return (
        <fieldset className="bp-choice">
          <legend>{b.label}</legend>
          {b.options.map((o) => {
            const id = `${bid}-${o.label}`;
            const cur = values[bid] ?? b.options.find((x) => x.selected)?.label ?? '';
            return (
              <label key={o.label} className="bp-opt">
                <input
                  type="radio"
                  name={bid}
                  checked={cur === o.label}
                  onChange={() => {
                    setValue(bid, o.label);
                    markDirty(bid, o.label !== b.options.find((x) => x.selected)?.label);
                  }}
                  id={id}
                />
                <span>
                  {o.label}
                  {o.help ? <small className="bp-help">{o.help}</small> : null}
                </span>
              </label>
            );
          })}
        </fieldset>
      );
    case 'field': {
      const v = values[bid] ?? b.value;
      const n = Number.parseFloat(v);
      const poolCpu = b.label === 'Pool CPUs' || bid.endsWith('cpus');
      void poolCpu;
      return (
        <div className="bp-fieldrow">
          <label className="bp-flabel" htmlFor={bid}>
            {b.label}
          </label>
          <span className="bp-fcontrol">
            <input
              id={bid}
              className="bp-input bp-input--num"
              inputMode="decimal"
              value={v}
              onChange={(e) => {
                setValue(bid, e.target.value);
                markDirty(bid, e.target.value !== b.value);
              }}
            />
            {b.unit ? <span className="bp-unit">{b.unit}</span> : null}
          </span>
          {bid.includes('pool-cpus') || bid.includes('pool-memory') ? (
            <span className="bp-fdim">
              <Dim
                percent={
                  Number.isFinite(n)
                    ? (n / (bid.includes('pool-cpus') ? max.cpus : max.mem)) * 100
                    : 0
                }
                budget={bid.includes('pool-cpus') ? max.cpuBudget : max.memBudget}
                label={b.label}
                text={`${Number.isFinite(n) ? n : 0}`}
              />
              <span className="bp-dimtext">
                {ui.shell.of} {bid.includes('pool-cpus') ? max.cpus : max.mem}
              </span>
            </span>
          ) : null}
          {b.help ? <small className="bp-help">{b.help}</small> : null}
        </div>
      );
    }
    case 'switch': {
      const on = (values[bid] ?? (b.on ? '1' : '0')) === '1';
      return (
        <div className="bp-switchrow">
          <span className="bp-flabel" id={`${bid}-l`}>
            {b.label}
          </span>
          <span className="bp-toggle" role="group" aria-labelledby={`${bid}-l`}>
            {[
              { v: '1', w: ui.poolOn },
              { v: '0', w: ui.poolOff },
            ].map((o) => (
              <button
                key={o.v}
                type="button"
                className="bp-toggle__b"
                aria-pressed={on === (o.v === '1')}
                onClick={() => {
                  setValue(bid, o.v);
                  markDirty(bid, (o.v === '1') !== b.on);
                }}
              >
                {o.w}
              </button>
            ))}
          </span>
          <span className="bp-text bp-text--muted">{b.text}</span>
        </div>
      );
    }
    case 'check': {
      const on = (values[bid] ?? (b.checked ? '1' : '0')) === '1';
      return (
        <label className="bp-opt bp-opt--check">
          <input
            type="checkbox"
            checked={on}
            onChange={(e) => {
              setValue(bid, e.target.checked ? '1' : '0');
              markDirty(bid, e.target.checked !== b.checked);
            }}
          />
          <span>
            {b.label}
            {b.help ? <small className="bp-help">{b.help}</small> : null}
          </span>
        </label>
      );
    }
    case 'button':
      return (
        <p className={b.danger ? 'bp-danger-row' : undefined}>
          <button type="button" className={`bp-btn${b.danger ? ' bp-btn--danger' : ''}`}>
            {b.label}
          </button>
        </p>
      );
  }
}

function MachineScreen(p: P) {
  const { data, ui } = p;
  const m = data.machinePage;
  const mm = data.machines.find((x) => x.id === m.machineId);
  const [values, setValues] = useState<Record<string, string>>({});
  const [differs, setDiffers] = useState<readonly string[]>([]);
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState(m.sections[0]?.id ?? '');
  const refs = useRef<Record<string, HTMLElement | null>>({});
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.sid ?? '';
          if (e.isIntersecting) seen.add(id);
          else seen.delete(id);
        }
        const first = m.sections.find((s) => seen.has(s.id));
        if (first) setCurrent(first.id);
      },
      { rootMargin: '0px 0px -60% 0px' },
    );
    for (const el of Object.values(refs.current)) if (el) io.observe(el);
    return () => io.disconnect();
  }, [m.sections]);

  const markDirty = (id: string, d: boolean) =>
    setDiffers((s) =>
      d ? (s.includes(id) ? s : [...s, id]) : s.filter((x) => x !== id),
    );
  const setValue = (id: string, v: string) => setValues((s) => ({ ...s, [id]: v }));
  const reset = () => {
    setValues({});
    setDiffers([]);
  };
  const save = () => {
    setSaving(true);
    timer.current = window.setTimeout(() => {
      setSaving(false);
      setDiffers([]);
    }, 900);
  };
  const max = {
    cpus: mm?.pool ? Math.max(mm.cores, mm.pool.cpus) : (mm?.cores ?? 1),
    mem: mm?.pool ? Math.max(mm.memoryGb, mm.pool.memoryGib) : (mm?.memoryGb ?? 1),
    cpuBudget: mm?.loadBudget ?? null,
    memBudget: mm?.memoryBudget ?? null,
  };
  const [wideView, setWideView] = useState(
    () =>
      typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches,
  );
  useEffect(() => {
    const q = window.matchMedia('(min-width: 768px)');
    const on = () => setWideView(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  const jump = (id: string) => {
    refs.current[id]?.scrollIntoView({ block: 'start' });
    setCurrent(id);
  };
  const cur = m.sections.find((s) => s.id === current) ?? m.sections[0];
  const curNo =
    Math.max(
      0,
      m.sections.findIndex((s) => s.id === current),
    ) + 1;
  const circled = (n: number) => String.fromCodePoint(0x245f + n);
  return (
    <div className="bp-mach">
      <nav className="bp-index" aria-label={ui.blueprint.index}>
        <details className="bp-index__fold" open={wideView ? true : undefined}>
          <summary>
            <span aria-hidden="true">{circled(curNo)}</span> {cur?.title}
          </summary>
          <ol>
            {m.sections.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#bp-m-${s.id}`}
                  aria-current={s.id === current ? 'true' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    jump(s.id);
                  }}
                >
                  <span aria-hidden="true">{s.id === current ? '▸' : ' '}</span>
                  <span aria-hidden="true">{circled(i + 1)}</span> {s.title}
                </a>
              </li>
            ))}
          </ol>
        </details>
      </nav>
      <div className="bp-mach__body">
        <p className="bp-mach__stop">
          <button type="button" className="bp-btn">
            {m.stop}
          </button>
          <span className="bp-text bp-text--muted">{m.hint}</span>
        </p>
        {m.sections.map((s) => (
          <div
            key={s.id}
            ref={(el) => {
              refs.current[s.id] = el;
            }}
            data-sid={s.id}
            className="bp-msec"
            data-kind={s.id === 'remove' ? 'remove' : undefined}
          >
            <Detail
              id={`bp-m-${s.id}`}
              title={s.title}
              cliLabel={cliOf(p)}
              className={s.id === 'remove' ? 'bp-cloud' : undefined}
            >
              {s.blocks.map((b, i) => (
                <BlockView
                  key={`${s.id}-${i}`}
                  b={b}
                  bid={`bp-${s.id}-${b.kind === 'field' ? b.label.toLowerCase().replace(/\s+/g, '-') : i}`}
                  dirty={differs.length > 0}
                  markDirty={markDirty}
                  values={values}
                  setValue={setValue}
                  max={max}
                  p={p}
                />
              ))}
            </Detail>
          </div>
        ))}
        {differs.length > 0 ? (
          <div className="bp-savebar" role="region" aria-label={m.saveBar.unsaved}>
            <span className="bp-savebar__t">{m.saveBar.unsaved}</span>
            <button type="button" className="bp-btn" onClick={reset} disabled={saving}>
              {m.saveBar.cancel}
            </button>
            <button
              type="button"
              className="bp-btn bp-btn--primary"
              disabled={saving}
              aria-busy={saving}
              onClick={save}
            >
              {saving ? ui.blueprint.saving : m.saveBar.save}
              {saving ? (
                <span className="bp-caret" aria-hidden="true">
                  ▌
                </span>
              ) : null}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool > overview

type PoolView = 'board' | 'tree';

function PoolScreen(p: P) {
  const { data, ui, href } = p;
  const o = data.pool;
  const cli = cliOf(p);
  const [view, setView] = useState<PoolView>(() =>
    remembered('crsp.blueprint.poolview', 'board') === 'tree' ? 'tree' : 'board',
  );
  const choose = (v: PoolView) => {
    setView(v);
    remember('crsp.blueprint.poolview', v);
  };
  return (
    <div className="bp-pool">
      <Callouts tiles={o.tiles} href={href} />
      <Detail
        id="bp-thepool"
        title={ui.sections.pool}
        cliLabel={cli}
        aside={
          <Seg
            label={ui.steps.view.label}
            options={[
              { id: 'board', label: ui.steps.title, current: view === 'board' },
              { id: 'tree', label: ui.graph.title, current: view === 'tree' },
            ]}
            onPick={(id) => choose(id === 'tree' ? 'tree' : 'board')}
          />
        }
      >
        <PartsLive env={p}>
          {view === 'board' ? (
            <StepBoard env={p} scope="overview" bare id="bp-board-pool" />
          ) : (
            <PoolTree env={p} id="bp-tree" />
          )}
        </PartsLive>
      </Detail>
      <div className="bp-pool__a">
        <Detail
          id="bp-pm"
          title={o.machines.title}
          count={o.machines.count}
          cli={o.machines.cli}
          cliLabel={cli}
        >
          {o.machines.rows.length === 0 ? (
            <p className="bp-empty">{o.machines.empty}</p>
          ) : (
            <Table
              caption={o.machines.caption}
              columns={o.machines.columns}
              rowKey={(i) => o.machines.rows[i]!.id}
              rows={o.machines.rows.map((r) => {
                const mm = data.machines.find((x) => x.id === r.id);
                const g = machineGlyph(mm);
                return [
                  <>
                    <Link className="bp-link" to={href('machine')}>
                      {r.name}
                    </Link>
                    {r.why ? <span className="bp-sub">{r.why}</span> : null}
                  </>,
                  <St key="s" tone={g.tone} glyph={g.glyph}>
                    {r.state}
                  </St>,
                  <span key="sl" className="bp-slotline">
                    {mm ? (
                      <SlotCells
                        used={mm.slotsUsed}
                        total={mm.slotsTotal}
                        dashed={mm.state === 'offline' || mm.state === 'drained'}
                      />
                    ) : null}
                    <span>{r.slots}</span>
                  </span>,
                  r.now,
                ];
              })}
            />
          )}
        </Detail>
        <Detail
          id="bp-queue"
          title={o.queuePlan.title}
          count={o.queuePlan.count}
          cli={o.queuePlan.cli}
          cliLabel={cli}
          aside={<Go item={o.queuePlan.link} href={href} />}
        >
          {o.queuePlan.rows.length === 0 ? (
            <p className="bp-empty">{o.queuePlan.empty}</p>
          ) : (
            <Table
              caption={o.queuePlan.caption}
              columns={o.queuePlan.columns}
              rowKey={(i) => o.queuePlan.rows[i]!.id}
              rowProps={(i) => ({
                'data-tone': o.queuePlan.rows[i]!.needsYou ? 'waiting' : undefined,
              })}
              rows={o.queuePlan.rows.map((r) => [
                r.position,
                <>
                  <Link className="bp-link" to={`${href('run')}?run=${runKey(r.runId)}`}>
                    <code>{r.job}</code>
                  </Link>
                  <span className="bp-sub">
                    {r.repository} {r.runId}
                  </span>
                </>,
                <>
                  {r.needsYou ? (
                    <St tone="warn" glyph="△">
                      {r.needsYou}
                    </St>
                  ) : null}{' '}
                  {r.why}
                </>,
                r.start,
                r.place,
              ])}
            />
          )}
        </Detail>
      </div>
      <div className="bp-pool__b">
        <Detail
          id="bp-running"
          title={o.running.title}
          count={o.running.count}
          cli={o.running.cli}
          cliLabel={cli}
        >
          {o.running.rows.length === 0 ? (
            <p className="bp-empty">{o.running.empty}</p>
          ) : (
            <Table
              caption={o.running.caption}
              columns={o.running.columns}
              rowKey={(i) => o.running.rows[i]!.id}
              rows={o.running.rows.map((r) => [
                <Link key="l" className="bp-link" to={href('jobs')}>
                  <code>{r.job}</code>
                </Link>,
                r.place,
                <St key="s" tone={r.tone}>
                  {r.state}
                </St>,
                r.timer,
              ])}
            />
          )}
        </Detail>
        <Detail
          id="bp-labels"
          title={o.routing.title}
          count={o.routing.count}
          cli={o.routing.cli}
          cliLabel={cli}
        >
          {o.routing.rows.length === 0 ? (
            <p className="bp-empty">{o.routing.empty}</p>
          ) : (
            <Table
              caption={o.routing.caption}
              columns={o.routing.columns}
              rowKey={(i) => o.routing.rows[i]!.label}
              rows={o.routing.rows.map((r) => {
                const none = /^0\b/.test(r.runners);
                return [
                  <code key="c">{r.label}</code>,
                  r.jobs,
                  none ? (
                    <St key="r" tone="problem" glyph="⊘">
                      {r.runners}
                    </St>
                  ) : (
                    r.runners
                  ),
                ];
              })}
            />
          )}
        </Detail>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- pool > jobs

function JobsScreen(p: P) {
  const { data, ui, href } = p;
  const j = data.jobsList;
  const [q, setQ] = useState('');
  const [view, setView] = useState(j.view.options.find((o) => o.current)?.id ?? '');
  const [filters, setFilters] = useState(false);
  const [open, setOpen] = useState<readonly string[]>([]);
  const rows = j.rows.filter((r) =>
    `${r.name} ${r.repository} ${r.runId}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <Detail
      id="bp-jobs"
      title={j.section.title}
      count={j.section.count}
      cli={j.section.cli}
      cliLabel={cliOf(p)}
      className="bp-jobs"
    >
      <Chips label={j.stateChips.label} chips={j.stateChips.chips} />
      <div className="bp-toolbar">
        <Seg
          label={j.view.label}
          options={j.view.options.map((o) => ({ ...o, current: o.id === view }))}
          onPick={setView}
        />
        <label className="bp-field">
          <span aria-hidden="true">/</span>
          <input
            type="search"
            className="bp-input"
            placeholder={j.search.placeholder}
            aria-label={j.search.label}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="bp-btn bp-filters-toggle"
          aria-expanded={filters}
          aria-controls="bp-filters"
          onClick={() => setFilters((f) => !f)}
        >
          {j.filters.toggle} <span aria-hidden="true">{filters ? '▴' : '▾'}</span>
        </button>
        {filters ? null : (
          <ul className="bp-tags bp-filters-sum">
            {j.filters.summary.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="bp-jobs__cols">
        <div className="bp-jobs__main">
          <p className="bp-dimtext">{j.countText}</p>
          {rows.length === 0 ? (
            <p className="bp-empty">{ui.empty.jobs}</p>
          ) : (
            <Table
              caption={j.caption}
              columns={[...j.columns, { id: 'why', label: j.why }]}
              rowKey={(i) => rows[i]!.id}
              rows={rows.flatMap((r) => [
                [
                  <>
                    <Link
                      className="bp-link"
                      to={`${href('run')}?run=${runKey(r.runId)}`}
                    >
                      <code>{r.name}</code>
                    </Link>
                    <span className="bp-sub">
                      {r.repository} {r.runId}
                    </span>
                  </>,
                  <St key="s" tone={r.tone}>
                    {r.status}
                  </St>,
                  r.machine,
                  r.start,
                  r.why ? (
                    <button
                      key="w"
                      type="button"
                      className="bp-btn bp-btn--sq"
                      aria-expanded={open.includes(r.id)}
                      aria-label={`${j.why}: ${r.name}`}
                      title={j.why}
                      onClick={() =>
                        setOpen((s) =>
                          s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id],
                        )
                      }
                    >
                      ?
                    </button>
                  ) : (
                    '—'
                  ),
                ],
              ])}
              rowProps={(i) => ({ 'data-tone': rows[i]!.tone })}
            />
          )}
          {rows
            .filter((r) => r.why && open.includes(r.id))
            .map((r) => (
              <p key={r.id} className="bp-whynote" role="note">
                <span aria-hidden="true">└─</span> <code>{r.name}</code> {r.why}
              </p>
            ))}
          <p className="bp-after-list">
            <span className="bp-dimtext">{j.footer}</span>{' '}
            <button type="button" className="bp-btn">
              {j.export}
            </button>
          </p>
        </div>
        <div
          className="bp-filters"
          id="bp-filters"
          data-open={filters ? 'true' : undefined}
        >
          {j.filters.fields.map((f) => (
            <label key={f.id} className="bp-select">
              <span>{f.label}</span>
              <select className="bp-input" defaultValue={f.value}>
                {f.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>
    </Detail>
  );
}

// ---------------------------------------------------------------------------------------------- setup > pool setup

function RepositoriesScreen(p: P) {
  const { data, href } = p;
  const r = data.repoSetup;
  const cli = cliOf(p);
  const [picked, setPicked] = useState<readonly string[]>([]);
  const toggle = (id: string) =>
    setPicked((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const group = (g: (typeof r.groups)[number]) => (
    <Detail
      key={g.id}
      id={`bp-${g.id}`}
      title={g.section.title}
      count={g.section.count}
      cli={g.section.cli}
      cliLabel={cli}
      state={
        g.id === 'needs-you'
          ? { tone: 'warn', glyph: '△', word: p.ui.severity['needs-you'] }
          : null
      }
      className={`bp-group bp-group--${g.id}`}
      aside={
        g.action ? (
          <button
            type="button"
            className="bp-btn"
            disabled={g.action.locked !== null}
            aria-disabled={g.action.locked !== null}
            title={g.action.locked ?? undefined}
          >
            {g.action.label}
          </button>
        ) : null
      }
    >
      {g.rows.length === 0 ? (
        <p className="bp-empty">{g.empty}</p>
      ) : (
        <ul className="bp-ticks">
          {g.rows.map((row) => (
            <li key={row.id}>
              <label
                className="bp-opt bp-opt--check"
                data-locked={row.locked ? 'true' : undefined}
              >
                <input
                  type="checkbox"
                  disabled={row.locked !== null}
                  checked={picked.includes(row.id)}
                  onChange={() => toggle(row.id)}
                />
                <span>
                  {row.name}
                  {row.aside ? <small className="bp-help">{row.aside}</small> : null}
                </span>
              </label>
              {row.locked ? <span className="bp-dimtext">{row.locked}</span> : null}
            </li>
          ))}
        </ul>
      )}
    </Detail>
  );
  const needs = r.groups.find((g) => g.id === 'needs-you');
  const using = r.groups.find((g) => g.id === 'using');
  const not = r.groups.find((g) => g.id === 'not-using');
  return (
    <div className="bp-repos">
      <Callouts tiles={r.tiles} href={href} />
      <p className="bp-note">
        <span className="bp-hex" aria-hidden="true">
          ⬡
        </span>
        <span>
          {r.note.text}{' '}
          <button type="button" className="bp-btn">
            {r.note.action}
          </button>
        </span>
      </p>
      {needs && needs.rows.length > 0 ? group(needs) : null}
      <div className="bp-repos__two">
        {using ? group(using) : null}
        {not ? group(not) : null}
      </div>
      <div className="bp-repos__two">
        <Detail
          id="bp-app"
          title={r.githubApp.title}
          count={r.githubApp.count}
          cli={r.githubApp.cli}
          cliLabel={cli}
        >
          <Facts rows={r.githubApp.facts} />
        </Detail>
        <Detail
          id="bp-switch"
          title={r.switchPane.title}
          count={r.switchPane.count}
          cli={r.switchPane.cli}
          cliLabel={cli}
        >
          <p className="bp-text">{r.switchPane.text}</p>
          <p>
            <button type="button" className="bp-btn">
              {r.switchPane.button}
            </button>
          </p>
        </Detail>
      </div>
      <div className="bp-actionbar" role="region" aria-label={r.actionBar.selected}>
        <span className="bp-actionbar__t">{r.actionBar.selected}</span>
        <button type="button" className="bp-btn">
          {r.actionBar.add}
        </button>
        <button
          type="button"
          className="bp-btn bp-btn--primary"
          disabled
          aria-disabled="true"
          title={r.actionBar.locked}
        >
          {r.actionBar.primary}
        </button>
        <span className="bp-dimtext bp-actionbar__lock">{r.actionBar.locked}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- analytics > suggestions

const SURE_GLYPH = ['●', '◐', '○'] as const;

function SuggestionsScreen(p: P) {
  const { data, ui } = p;
  const s = data.suggestions;
  const [view, setView] = useState(s.views.options.find((o) => o.current)?.id ?? '');
  const [repo, setRepo] = useState<string | null>(null);
  const rows = s.rows.filter((r) => repo === null || r.repository === repo);
  const most = Math.max(1, ...s.rows.map((r) => r.minutes));
  const sureOf = (w: string): string =>
    w === 'sure' ? SURE_GLYPH[0] : w === 'likely' ? SURE_GLYPH[1] : SURE_GLYPH[2];
  void ui;
  return (
    <div className="bp-sugg">
      <div className="bp-toolbar">
        <Seg
          label={s.views.label}
          options={s.views.options.map((o) => ({ ...o, current: o.id === view }))}
          onPick={setView}
        />
        <div role="group" aria-label={s.projects.label} className="bp-chips">
          {s.projects.chips.map((c) => (
            <button
              key={c.id}
              type="button"
              className="bp-chip"
              aria-pressed={repo === c.id}
              onClick={() => setRepo((r) => (r === c.id ? null : c.id))}
            >
              {c.label}
              {c.count === null ? '' : ` ${c.count}`}
            </button>
          ))}
        </div>
      </div>
      <Detail
        id="bp-sugg"
        title={s.section.title}
        count={rows.length}
        cli={s.section.cli}
        cliLabel={cliOf(p)}
      >
        {rows.length === 0 ? (
          <p className="bp-emptybox">
            <span className="bp-hex bp-hex--big" aria-hidden="true">
              ⬡
            </span>
            {s.empty}
          </p>
        ) : (
          <Table
            className="bp-changes"
            caption={s.caption}
            columns={s.columns}
            rowKey={(i) => rows[i]!.id}
            rowProps={(i) => ({ 'data-tone': i === 0 ? 'lead' : undefined })}
            rows={rows.map((r, i) => [
              <span key="r" className="bp-rank">
                <span aria-hidden="true">⬡</span>
                {r.rank}
              </span>,
              <>
                <strong className="bp-change">{r.title}</strong>
                <span className="bp-sub">
                  {r.fixLabel} {r.fix}
                </span>
              </>,
              <span key="s">
                <span aria-hidden="true">{sureOf(r.sure)}</span> {r.sure}
              </span>,
              <span key="v" className="bp-saves">
                <span>{r.saves}</span>
                <Dim percent={(r.minutes / most) * 100} label={r.saves} text={r.saves} />
              </span>,
              <span key="w" className="bp-who">
                <span>{r.who}</span>
                {i === 0 ? (
                  <button type="button" className="bp-btn bp-btn--primary">
                    {s.primary}
                  </button>
                ) : null}
              </span>,
            ])}
          />
        )}
      </Detail>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- run, runner

function RunScreen(p: P) {
  const [q] = useSearchParams();
  return (
    <div className="bp-board">
      <StepBoard
        env={p}
        scope="run"
        subject={q.get('run') ?? undefined}
        id="bp-board-run"
        headingLevel={2}
      />
    </div>
  );
}

function RunnerScreen(p: P) {
  const [q] = useSearchParams();
  const runner = q.get('runner') ?? undefined;
  const machine = runner?.replace(/-r\d+$/, '') ?? 'm-linux-1';
  return (
    <div className="bp-board">
      <PartsLive env={p}>
        <StepBoard
          env={p}
          scope="runner"
          subject={runner}
          id="bp-board-runner"
          headingLevel={2}
        />
        <StepBoard
          env={p}
          scope="machine"
          subject={machine}
          id="bp-board-machine"
          headingLevel={2}
        />
      </PartsLive>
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
  run: RunScreen,
  runner: RunnerScreen,
} as const satisfies Record<string, (p: P) => ReactNode>;
