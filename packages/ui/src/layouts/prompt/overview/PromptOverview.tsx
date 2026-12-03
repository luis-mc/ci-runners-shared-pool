// LOOK101: the Prompt Overview body in the approved prototype's arrangement (LOOK76 prompt, screen `overview`): every
// block is the output of a command (a dim `crsp ...` line, the title with its exit status, the count), the main column
// holds the pool tiles, Best next change, the machines and Jobs over time, the side column Needs you, Doctor, the
// savings, Next to start and Routing labels. It draws what the console hands it (`data.view`, the view the Bulletin
// Overview reads); while that is not there the console's own page is shown. Notices and the timer alert stay.
import { useId, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useKeyHints, type KeyHint } from '../../../components/KeyHints';
import { Page, PageHeader } from '../../../components/layout';
import type {
  OverviewAlert,
  OverviewCardData,
  OverviewTemplateProps,
  OverviewTimeline,
  OverviewTimelineBar,
  OverviewTone,
} from '../../registry';
import {
  STATE_GLYPH,
  chartWindow,
  clock,
  dayClock,
  endOf,
  kindOf,
  pct,
  ticks,
} from '../../bulletin/overview/model';
import { GLYPH, OVERVIEW_WORDS as W, PROMPT_OVERVIEW_WORDS as P } from './words';

const SEVERITY_TONE = { problem: 'problem', 'needs-you': 'warn', note: 'info' } as const;
const LABELS_SHOWN = 5;
/** The lists take j and k (the console's ArrowNavigation), so the key strip names them (UX-57). */
const MOVE_KEYS: readonly KeyHint[] = [{ keys: 'j / k', does: 'Move' }];
const NO_KEYS: readonly KeyHint[] = [];
const vars = (v: Record<string, string | number>) => v as CSSProperties;

function Tag({ tone, children }: { tone: OverviewTone | 'money'; children: ReactNode }) {
  return (
    <span className="pov-tag" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

function Lnk({
  to,
  primary,
  arrow = true,
  dim,
  children,
}: {
  to: string;
  primary?: boolean;
  arrow?: boolean;
  dim?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      className={
        primary ? 'pov-btn pov-btn--primary' : dim ? 'pov-link pov-link--dim' : 'pov-link'
      }
      to={to}
    >
      {primary || !arrow ? null : <span aria-hidden="true">↳ </span>}
      {children}
    </Link>
  );
}

/** One block: the command that made it (dim), its title with the exit status, then the output. */
function Out({
  title,
  count,
  cli,
  bad = false,
  tone,
  className = '',
  children,
}: {
  title: string;
  count?: number | null;
  cli?: string | null;
  bad?: boolean;
  tone?: OverviewTone;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      className={`pov-out ${className}`}
      aria-labelledby={id}
      data-bad={bad ? 'true' : 'false'}
      data-tone={tone}
    >
      <div className="pov-out__head">
        {cli ? (
          <p className="pov-echo">
            <span aria-hidden="true">❯</span> <code>{cli}</code>
          </p>
        ) : null}
        <h2 id={id}>
          <span className="pov-exit" data-bad={bad ? 'true' : 'false'} aria-hidden="true">
            {bad ? P.exitBad : P.exitOk}
          </span>
          <span>{title}</span>
          {count === undefined || count === null ? null : (
            <span className="pov-count">{count}</span>
          )}
        </h2>
      </div>
      <div className="pov-out__body">{children}</div>
    </section>
  );
}

interface TileSpec {
  id: string;
  tone: OverviewTone | 'money';
  label: string;
  value: string;
  unit?: string;
  note?: string;
  link: { label: string; to: string };
}

function Tiles({ tiles, big }: { tiles: readonly TileSpec[]; big?: boolean }) {
  return (
    <dl className="pov-tiles" data-big={big ? 'true' : 'false'}>
      {tiles.map((t) => (
        <div key={t.id} className="pov-tile" data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="pov-tile__v">
            <strong>{t.value}</strong>
            {t.unit ? <span>{t.unit}</span> : null}
          </dd>
          {t.note ? <dd className="pov-tile__n">{t.note}</dd> : null}
          <dd className="pov-tile__l">
            <Lnk to={t.link.to}>{t.link.label}</Lnk>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Meter({
  label,
  m,
  over,
}: {
  label: string;
  m: { text: string; percent: number | null };
  over?: boolean;
}) {
  const p = Math.max(0, Math.min(100, m.percent ?? 0));
  const level = over || (m.percent ?? 0) >= 100 ? 'problem' : p >= 85 ? 'warn' : 'ok';
  return (
    <div className="pov-meter" data-level={m.percent === null ? 'none' : level}>
      <span className="pov-meter__label">{label}</span>
      <span
        className="pov-meter__bar"
        role="img"
        aria-label={`${label}: ${m.text}`}
        style={vars({ '--p': `${p}%` })}
      >
        <span className="pov-meter__on" aria-hidden="true">
          {'█'.repeat(90)}
        </span>
        <span className="pov-meter__off" aria-hidden="true">
          {'░'.repeat(90)}
        </span>
      </span>
      <span className="pov-meter__text">{m.text}</span>
    </div>
  );
}

function MachineCard({ c }: { c: OverviewCardData }) {
  const tone = c.tone === 'ok' || c.tone === 'info' ? undefined : c.tone;
  return (
    <li className="pov-card" data-tone={tone}>
      <h3>
        <span className="pov-card__t">{c.title}</span>
        {c.status && tone ? <Tag tone={tone}>{c.status}</Tag> : null}
      </h3>
      <Meter label="CPU" m={c.cpu} over={c.over} />
      <Meter label="Memory" m={c.memory} />
      <p className="pov-card__run">{c.running}</p>
      <Lnk to={c.to} arrow={false} dim>
        {W.openInMachines}
      </Lnk>
    </li>
  );
}

function Span({
  b,
  w,
  nowMs,
  lane,
}: {
  b: OverviewTimelineBar;
  w: ReturnType<typeof chartWindow>;
  nowMs: number;
  lane: number;
}) {
  const end = endOf(b, nowMs, w);
  const len = (Math.max(end - b.startMs, 180_000) / (w.endMs - w.startMs)) * 100;
  const from = (b.startMs - w.startMs) / (w.endMs - w.startMs);
  const glyph = STATE_GLYPH[b.state] ?? '';
  return (
    <span
      className="pov-span"
      data-kind={kindOf(b, nowMs)}
      data-state={b.state}
      title={`${glyph} ${b.label}`}
      style={vars({
        '--from': `${Math.max(0, Math.min(100, from * 100)).toFixed(2)}%`,
        '--len': `${Math.min(len, 100).toFixed(2)}%`,
        '--lane': lane,
      })}
    >
      <span aria-hidden="true">{glyph}</span>
      <span className="pov-span__t"> {b.label}</span>
    </span>
  );
}

function Timeline({ t }: { t: OverviewTimeline }) {
  const T = W.timeline;
  const w = chartWindow(t);
  const inWindow = t.bars.filter(
    (b) => endOf(b, t.nowMs, w) >= w.startMs && b.startMs <= w.endMs,
  );
  const machines: { name: string; rows: OverviewTimeline['rows'][number][] }[] = [];
  for (const r of t.rows) {
    let m = machines.find((x) => x.name === r.machine);
    if (!m) machines.push((m = { name: r.machine, rows: [] }));
    m.rows.push(r);
  }
  for (const m of machines) m.rows.sort((a, b) => Number(a.waiting) - Number(b.waiting));
  const tableRows = [...inWindow]
    .sort((a, b) => a.startMs - b.startMs)
    .map((b) => {
      const row = t.rows.find((r) => r.key === b.rowKey);
      return {
        id: b.id,
        slot: row ? `${row.machine} ${row.waiting ? T.waiting : row.label}` : '',
        job: b.label,
        state: b.state.replaceAll('_', ' '),
        start: dayClock(b.startMs),
        end: b.endMs === undefined ? '' : dayClock(b.endMs),
      };
    });
  return (
    <Out title={T.title} className="pov-out--chart">
      <p className="pov-hint">{T.hint}</p>
      <div className="pov-chart" role="img" aria-label={T.label}>
        <div className="pov-chart__axis" aria-hidden="true">
          {ticks(w).map((x) => (
            <span key={x.ms} style={vars({ '--at': pct(x.ms, w) })}>
              {x.label}
            </span>
          ))}
          <span className="pov-chart__now" style={vars({ '--at': pct(t.nowMs, w) })}>
            {T.now(clock(t.nowMs))}
          </span>
        </div>
        {machines.map((m) => (
          <div key={m.name} className="pov-chart__m">
            <h3>{m.name}</h3>
            {m.rows.map((row) => {
              const mine = inWindow
                .filter((b) => b.rowKey === row.key)
                .sort((a, b) => a.startMs - b.startMs);
              return (
                <div key={row.key} className="pov-chart__row">
                  <span className="pov-chart__label">
                    {row.waiting ? T.waiting : row.label}
                  </span>
                  <span className="pov-chart__track">
                    <span
                      className="pov-chart__line"
                      style={vars({ '--at': pct(t.nowMs, w) })}
                    />
                    {mine.map((b) => (
                      <Span key={b.id} b={b} w={w} nowMs={t.nowMs} lane={0} />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="pov-legend">
        <span>{T.legendTitle}:</span>{' '}
        {T.legend.map(([state, glyph, word]) => (
          <span key={state} data-state={state}>
            {glyph} {word}
          </span>
        ))}
      </p>
      <p className="pov-hint">{T.keys}</p>
      <details className="pov-details">
        <summary>{T.showAsTable}</summary>
        <table className="pov-table">
          <caption className="pov-sr">{T.label}</caption>
          <thead>
            <tr>
              {T.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableRows.map((r) => (
              <tr key={r.id}>
                <th scope="row" data-label={T.columns[0]}>
                  {r.slot}
                </th>
                <td data-label={T.columns[1]}>{r.job}</td>
                <td data-label={T.columns[2]}>{r.state}</td>
                <td data-label={T.columns[3]}>{r.start}</td>
                <td data-label={T.columns[4]}>{r.end}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Out>
  );
}

function Needs({ items }: { items: readonly OverviewAlert[] }) {
  return (
    <ul className="pov-need">
      {items.map((a) => (
        <li key={a.id}>
          <Tag tone="warn">{W.needsYou}</Tag>
          <span className="pov-need__t">{a.text}</span>
          <Link className="pov-btn" to={a.to}>
            {a.action}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Finds({ items }: { items: readonly OverviewAlert[] }) {
  return (
    <ul className="pov-finds">
      {items.map((f) => (
        <li key={f.id}>
          <Tag tone={SEVERITY_TONE[f.severity]}>{W.severity[f.severity]}</Tag>
          <strong>{f.title}</strong>
          <span className="pov-finds__t">{f.text}</span>
          <span className="pov-finds__fix">
            <Lnk to={f.to}>{f.action}</Lnk>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PromptOverview({
  title,
  lead,
  data,
  slots,
  children,
}: OverviewTemplateProps) {
  const v = data?.view;
  useKeyHints(
    (v?.needsYou?.length ?? 0) + (v?.findings?.length ?? 0) > 0 ? MOVE_KEYS : NO_KEYS,
  );
  if (!data || !v) return <>{children}</>;
  const labels = v.labels ?? [];
  const tiles: TileSpec[] = v.counts
    ? [
        {
          id: 'running',
          tone: 'ok',
          label: 'Running',
          value: String(v.counts.running),
          link: { label: W.tiles.running, to: '/pool/jobs?state=running' },
        },
        {
          id: 'starting',
          tone: 'info',
          label: 'Starting',
          value: String(v.counts.starting),
          link: { label: W.tiles.starting, to: '/pool/jobs?state=running' },
        },
        {
          id: 'queued',
          tone: 'warn',
          label: 'Queued',
          value: String(v.counts.queued),
          link: { label: W.tiles.queued, to: '/pool/queue' },
        },
        {
          id: 'no-runner',
          tone: 'problem',
          label: 'No runner fits',
          value: String(v.counts.noRunner),
          link: { label: W.tiles.noRunner, to: '/pool/queue' },
        },
      ]
    : [];
  const savings: TileSpec[] = v.savings
    ? [
        {
          id: 'minutes',
          tone: 'time',
          label: W.minutesSaved,
          value: v.savings.minutes,
          unit: W.minutesUnit,
          link: { label: W.tiles.savings, to: '/analytics/savings' },
        },
        {
          id: 'money',
          tone: 'money',
          label: W.moneySaved,
          value: v.savings.money,
          unit: W.estimate,
          ...(v.savings.copiedOn ? { note: W.ratesCopied(v.savings.copiedOn) } : {}),
          link: { label: W.tiles.savings, to: '/analytics/savings' },
        },
      ]
    : [];
  const needs = v.needsYou ?? [];
  const finds = v.findings ?? [];
  const cards = v.machineCards ?? [];
  return (
    <Page>
      <PageHeader title={title} lead={lead} />
      <div className="pov">
        {slots.notices}
        {slots.alert}
        <div className="pov-cols">
          <div className="pov-col pov-col--main">
            <Out title={P.pool} className="pov-out--tiles">
              <Tiles tiles={tiles} big />
            </Out>
            {v.bestNext ? (
              <Out
                title={W.bestNextTitle}
                count={v.bestNext.count}
                className="pov-out--best"
              >
                <p className="pov-best__line">{v.bestNext.line}</p>
                <p className="pov-best__saves">{v.bestNext.saves}</p>
                <Lnk to={v.bestNext.to} primary>
                  {W.bestNextLink}
                </Lnk>
              </Out>
            ) : null}
            {v.machineCards ? (
              <Out
                title={W.machines}
                count={cards.length}
                cli={W.machineListCli}
                bad={cards.some((c) => c.over || c.tone === 'problem')}
              >
                {cards.length === 0 ? (
                  <p>
                    {W.noMachine} <Lnk to="/setup/machines/add">{W.addMachine}</Lnk>
                  </p>
                ) : (
                  <ul className="pov-cards">
                    {cards.map((c) => (
                      <MachineCard key={c.id} c={c} />
                    ))}
                  </ul>
                )}
              </Out>
            ) : null}
            {v.timeline ? <Timeline t={v.timeline} /> : null}
          </div>
          <div className="pov-col pov-col--side">
            <Out
              title={W.needsYou}
              count={needs.length}
              bad={needs.length > 0}
              tone="warn"
              className="pov-out--need"
            >
              {needs.length > 0 ? <Needs items={needs} /> : <p>{W.nothingNeedsYou}</p>}
            </Out>
            <Out
              title={W.doctor}
              count={finds.length}
              cli={P.doctorCli}
              bad={finds.some((f) => f.severity === 'problem')}
            >
              {finds.length > 0 ? <Finds items={finds} /> : <p>{W.nothingWrong}</p>}
            </Out>
            {savings.length > 0 ? (
              <Out title={P.saved} className="pov-out--save">
                <Tiles tiles={savings} />
              </Out>
            ) : null}
            <Out title={W.nextTitle} count={data.queuedCount} cli={W.nextToStartCli}>
              {!v.nextRows || v.nextRows.length === 0 ? (
                <p>{W.noJobWaiting}</p>
              ) : (
                <ul className="pov-next">
                  {v.nextRows.map((r) => (
                    <li key={r.id}>
                      <code>{r.job}</code>
                      <Tag tone={r.tone}>{r.status}</Tag>
                      <span className="pov-next__w">{r.when}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Lnk to="/pool/queue" arrow={false} dim>
                {W.planLink(data.queuedCount)}
              </Lnk>
            </Out>
            <Out title={W.routingTitle}>
              {labels.length === 0 ? (
                <p>{W.noLabels}</p>
              ) : (
                <ul className="pov-labels">
                  {labels.slice(0, LABELS_SHOWN).map((l) => (
                    <li key={l}>
                      <code>{l}</code>
                    </li>
                  ))}
                </ul>
              )}
              <Lnk to="/pool">{W.labelsLink(labels.length)}</Lnk>
            </Out>
          </div>
        </div>
      </div>
    </Page>
  );
}
