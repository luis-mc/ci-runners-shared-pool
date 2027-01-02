// LOOK105: the Overview of the Sheet layout, in the approved prototype's arrangement: the title, the Needs you band, the
// six totals, the Machines table, Where the jobs are, Next to start beside Best next change, Routing labels and Jobs over
// time, every block a numbered row of the worksheet. The page draws what the console hands it (`data.view`); while it
// is not there the console's own page is shown. The words are the Overview words of the console (`OVERVIEW_WORDS`).
import { useState, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type {
  OverviewCardData,
  OverviewScreenData,
  OverviewTemplateProps,
  OverviewTimeline,
  OverviewTimelineBar,
  ScreenMachine,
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
  type ChartWindow,
} from '../../bulletin/overview/model';
import { OVERVIEW_WORDS as W } from '../../bulletin/overview/words';
import { useTracks } from '../grid';
import {
  Blank,
  Cell,
  Row,
  allocate,
  parts,
  tableRows,
  type Col,
  type RowProps,
} from '../rows';
import { boardRows, type BoardData, type View } from './SheetBoard';

type R = ReactElement<RowProps>;
const GLYPH = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};
const TONE = {
  ok: 'ok',
  info: 'ok',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'note',
  money: 'ok',
} as const;
const LABELS_PER_ROW = 6;

/** `█` filled, `░` free, as a string of `width` characters. */
function blocks(percent: number, width = 8): string {
  const k = Math.max(0, Math.min(width, Math.round((percent / 100) * width)));
  return '█'.repeat(k) + '░'.repeat(width - k);
}

const one = (x: number): string => String(Math.round(x * 10) / 10);

/** The CPU and memory of a machine in the size of its pool (the share of what the pool may use), as the prototype counts
 * them; a machine with no pool size keeps the console's own words. */
function poolMeter(
  m: OverviewCardData['cpu'],
  size: number | undefined,
  unit: string,
): OverviewCardData['cpu'] {
  if (m.percent === null || !size) return m;
  return {
    percent: m.percent,
    text: `${one((m.percent / 100) * size)} of ${one(size)}${unit}`,
  };
}

function MeterText({ m }: { m: OverviewCardData['cpu'] }) {
  if (m.percent === null)
    return (
      <span data-tone="waiting">
        <span aria-hidden="true">◷</span> {m.text}
      </span>
    );
  return (
    <>
      <span className="sh-blocks" aria-hidden="true">
        {blocks(m.percent)}
      </span>{' '}
      {m.text}
    </>
  );
}

/** The state word of a machine as the Machines table says it (Busy runs jobs, Taking jobs runs none). */
function machineState(
  m: ScreenMachine | undefined,
  c: OverviewCardData,
): { glyph: string; word: string; tone: 'ok' | 'waiting' | 'problem' | 'off' } {
  if (m && !m.online) return { glyph: '○', word: 'Offline', tone: 'off' };
  if (m?.state === 'drained')
    return { glyph: '◷', word: 'Not taking jobs', tone: 'waiting' };
  if (c.over || (m?.slots_used ?? 0) > 0) return { glyph: '●', word: 'Busy', tone: 'ok' };
  return { glyph: '✓', word: 'Taking jobs', tone: 'ok' };
}

function LinkText({
  to,
  children,
  quiet,
}: {
  to: string;
  children: ReactNode;
  quiet?: boolean;
}) {
  return (
    <Link className={quiet ? 'sh-link sh-link--quiet' : 'sh-link'} to={to} tabIndex={-1}>
      {children}
    </Link>
  );
}

const vars = (v: Record<string, string | number>) => v as CSSProperties;

function Span({
  b,
  w,
  nowMs,
}: {
  b: OverviewTimelineBar;
  w: ChartWindow;
  nowMs: number;
}) {
  const end = endOf(b, nowMs, w);
  const range = w.endMs - w.startMs;
  const from = Math.max(0, Math.min(100, ((b.startMs - w.startMs) / range) * 100));
  const len = Math.min(100, (Math.max(end - b.startMs, 180_000) / range) * 100);
  const glyph = STATE_GLYPH[b.state] ?? '';
  return (
    <span
      className="sh-span"
      data-kind={kindOf(b, nowMs)}
      data-state={b.state}
      title={`${glyph} ${b.label}`}
      style={vars({ '--from': `${from.toFixed(2)}%`, '--len': `${len.toFixed(2)}%` })}
    >
      <span aria-hidden="true">{glyph}</span>
    </span>
  );
}

function timelineRows(t: OverviewTimeline, n: number, asTable: boolean): R[] {
  const w = chartWindow(t);
  const T = W.timeline;
  const inWindow = t.bars.filter(
    (b) => endOf(b, t.nowMs, w) >= w.startMs && b.startMs <= w.endMs,
  );
  if (asTable) {
    const rows = [...inWindow]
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
    const wts = [2, 3, 2, 1, 1];
    const keys = ['slot', 'job', 'state', 'start', 'end'] as const;
    const cols: Col<(typeof rows)[number]>[] = T.columns.map((label, i) => ({
      id: keys[i]!,
      label,
      w: wts[i] ?? 1,
      rank: i + 1,
      right: i >= 3,
      cell: (r) => <>{r[keys[i]!]}</>,
    }));
    return tableRows({
      n,
      cols,
      rows,
      printOf: (r) => r.id,
      prefix: 'tl',
      limits: [5, 3],
    });
  }
  const label = 2;
  const out: R[] = [
    <Row key="ticks">
      {n > 2 ? <Cell c={0} s={label} /> : null}
      <Cell c={n === 2 ? 0 : label} s={n === 2 ? 2 : n - label} className="sh-ticks">
        <div className="sh-track" aria-hidden="true">
          {ticks(w).map((x) => (
            <span key={x.ms} className="sh-tick" style={vars({ '--from': pct(x.ms, w) })}>
              {x.label}
            </span>
          ))}
          <span
            className="sh-tick sh-tick--now"
            style={vars({ '--from': pct(t.nowMs, w) })}
          >
            {T.now(clock(t.nowMs))}
          </span>
        </div>
      </Cell>
    </Row>,
  ];
  const machines: { name: string; rows: OverviewTimeline['rows'][number][] }[] = [];
  for (const r of t.rows) {
    let m = machines.find((x) => x.name === r.machine);
    if (!m) machines.push((m = { name: r.machine, rows: [] }));
    m.rows.push(r);
  }
  for (const m of machines) m.rows.sort((a, b) => Number(a.waiting) - Number(b.waiting));
  for (const m of machines)
    for (const row of m.rows) {
      const name = `${m.name} ${row.waiting ? T.waiting : row.label}`;
      const track = (
        <div className="sh-track">
          {inWindow
            .filter((b) => b.rowKey === row.key)
            .map((b) => (
              <Span key={b.id} b={b} w={w} nowMs={t.nowMs} />
            ))}
        </div>
      );
      out.push(
        n === 2 ? (
          <Row key={`tr-${row.key}`}>
            <Cell c={0} s={2} strong>
              {name}
            </Cell>
          </Row>
        ) : (
          <Row key={`tr-${row.key}`}>
            <Cell c={0} s={label} strong>
              {name}
            </Cell>
            <Cell c={label} s={n - label} className="sh-trackcell">
              {track}
            </Cell>
          </Row>
        ),
      );
      if (n === 2)
        out.push(
          <Row key={`tr-${row.key}-t`}>
            <Cell c={0} s={2} className="sh-trackcell">
              {track}
            </Cell>
          </Row>,
        );
    }
  return out;
}

/** A head band: the title and count, then what sits at the right of it. */
function bandRow(
  n: number,
  key: string,
  title: string,
  count: number | undefined,
  o: { right?: ReactNode; tint?: RowProps['tint']; glyph?: string; cli?: string } = {},
): R {
  return (
    <Row key={key} band tint={o.tint}>
      <Cell c={0} s={n} className="sh-bandcell" fill={o.tint ? undefined : 'bg2'}>
        <span className="sh-band__t">
          {o.glyph ? `${o.glyph} ` : ''}
          {title}
          {count === undefined ? '' : ` ${count}`}
        </span>
        {o.right ? (
          <span className="sh-band__r">{o.right}</span>
        ) : o.cli ? (
          <span className="sh-band__cli">= {o.cli}</span>
        ) : null}
      </Cell>
    </Row>
  );
}

export function SheetOverview({
  title,
  lead,
  data,
  slots,
  children,
}: OverviewTemplateProps) {
  const n = useTracks();
  const [asTable, setAsTable] = useState(false);
  const [view, setView] = useState<View>('board');
  const [held, setHeld] = useState<BoardData | null>(null);
  const v = data?.view;
  if (!data || !v) return <>{children}</>;
  const rows: ReactElement[] = [];
  const titleSpan = n === 2 ? 2 : Math.max(2, Math.round(n / 2));
  rows.push(
    <Row key="title">
      <Cell c={0} s={titleSpan} big="title" className="sh-title">
        <h1>{title}</h1>
      </Cell>
    </Row>,
    <Row key="lead">
      <Cell c={0} s={n} muted>
        {lead}
      </Cell>
    </Row>,
    <Blank k="b0" />,
  );

  // Needs you
  const needs = v.needsYou ?? [];
  rows.push(
    bandRow(n, 'needs', W.needsYou.toUpperCase(), needs.length, {
      tint: 'waiting',
      glyph: '◷',
    }),
  );
  if (needs.length === 0)
    rows.push(
      <Row key="needs-none">
        <Cell c={0} s={n} tone="ok">
          ✓ {W.nothingNeedsYou}
        </Cell>
      </Row>,
    );
  for (const it of needs) {
    const wide = n === 2 ? n : n - 2;
    rows.push(
      <Row key={`n-${it.id}`}>
        <Cell c={0} s={wide}>
          <span className="sh-measure">{it.text}</span>
        </Cell>
        {n > 2 ? (
          <Cell c={n - 2} s={2}>
            <LinkText to={it.to}>{it.action}</LinkText>
          </Cell>
        ) : null}
      </Row>,
    );
    if (n === 2)
      rows.push(
        <Row key={`n2-${it.id}`}>
          <Cell c={0} s={2} align="r">
            <LinkText to={it.to}>{it.action}</LinkText>
          </Cell>
        </Row>,
      );
  }
  rows.push(<Blank k="b1" />);

  // The totals: label row, value row, link row, per group of tiles
  const tiles = [
    ...(v.counts
      ? [
          {
            id: 'running',
            tone: 'ok',
            label: 'Running',
            value: String(v.counts.running),
            to: '/pool/jobs?state=running',
            link: W.tiles.running,
          },
          {
            id: 'starting',
            tone: 'info',
            label: 'Starting',
            value: String(v.counts.starting),
            to: '/pool/jobs?state=running',
            link: W.tiles.starting,
          },
          {
            id: 'queued',
            tone: 'warn',
            label: 'Queued',
            value: String(v.counts.queued),
            to: '/pool/queue',
            link: W.tiles.queued,
          },
          {
            id: 'no-runner',
            tone: 'problem',
            label: 'No runner fits',
            value: String(v.counts.noRunner),
            to: '/pool/queue',
            link: W.tiles.noRunner,
          },
        ]
      : []),
    ...(v.savings
      ? [
          {
            id: 'minutes',
            tone: 'time',
            label: W.minutesSaved,
            value: v.savings.minutes,
            unit: W.minutesUnit,
            to: '/analytics/savings',
            link: W.tiles.savings,
          },
          {
            id: 'money',
            tone: 'money',
            label: W.moneySaved,
            value: v.savings.money,
            unit: W.estimate,
            note: v.savings.copiedOn ? W.ratesCopied(v.savings.copiedOn) : undefined,
            to: '/analytics/savings',
            link: W.tiles.savings,
          },
        ]
      : []),
  ] as {
    id: string;
    tone: keyof typeof GLYPH;
    label: string;
    value: string;
    unit?: string;
    note?: string | undefined;
    to: string;
    link: string;
  }[];
  const per = n === 2 ? 2 : n <= 8 ? 3 : 6;
  for (let g = 0; g < tiles.length; g += per) {
    const group = tiles.slice(g, g + per);
    const slotsOf = parts(n, Math.min(per, group.length));
    const last = g + per >= tiles.length;
    rows.push(
      <Row key={`tot-l${g}`}>
        {group.map((t, i) => (
          <Cell key={t.id} c={slotsOf[i]![0]} s={slotsOf[i]![1]} className="sh-tlabel">
            {t.label}
          </Cell>
        ))}
      </Row>,
      <Row key={`tot-v${g}`}>
        {group.map((t, i) => (
          <Cell
            key={t.id}
            c={slotsOf[i]![0]}
            s={slotsOf[i]![1]}
            align="r"
            tone={TONE[t.tone]}
            big="value"
          >
            <span aria-hidden="true">
              {t.tone === 'time' || t.tone === 'money' ? '' : `${GLYPH[t.tone]} `}
            </span>
            {t.value}
            {t.unit ? <span className="sh-unit"> {t.unit}</span> : null}
          </Cell>
        ))}
      </Row>,
      <Row key={`tot-k${g}`} rule={last}>
        {group.map((t, i) => (
          <Cell key={t.id} c={slotsOf[i]![0]} s={slotsOf[i]![1]} align="r">
            <LinkText to={t.to}>{t.link}</LinkText>
            {t.note ? <span className="sh-sub">{t.note}</span> : null}
          </Cell>
        ))}
      </Row>,
    );
  }
  // The timer alert draws nothing while no timer ran out: an empty block is not a row (the frame skips it).
  rows.push(
    <div key="alert" className="sh-alertrow" data-sh-skip="">
      {slots.alert}
    </div>,
  );
  rows.push(<Blank k="b2" />);

  // Machines
  const cards = v.machineCards ?? [];
  rows.push(
    bandRow(n, 'machines', W.machines.toUpperCase(), cards.length, {
      cli: W.machineListCli,
    }),
  );
  if (cards.length === 0)
    rows.push(
      <Row key="m-empty">
        <Cell c={0} s={n - Math.min(2, n - 1)}>
          {W.noMachine}
        </Cell>
        <Cell c={n - 2} s={2}>
          <LinkText to="/setup/pool/machines/add">{W.addMachine}</LinkText>
        </Cell>
      </Row>,
    );
  else {
    const byId = new Map(data.machines.map((m) => [m.id, m]));
    const cols: Col<OverviewCardData>[] = [
      {
        id: 'machine',
        label: 'Machine',
        w: 2,
        rank: 1,
        grow: true,
        cell: (c) => <>{byId.get(c.id)?.name ?? c.title}</>,
      },
      {
        id: 'state',
        label: 'State',
        w: 2,
        rank: 2,
        state: true,
        cell: (c) => {
          const s = machineState(byId.get(c.id), c);
          return (
            <span data-tone={s.tone}>
              <span aria-hidden="true">{s.glyph}</span> {s.word}
            </span>
          );
        },
      },
      {
        id: 'cpu',
        label: 'CPU',
        w: 3,
        rank: 3,
        cell: (c) => (
          <MeterText m={poolMeter(c.cpu, byId.get(c.id)?.settings.pool_cpus, '')} />
        ),
      },
      {
        id: 'mem',
        label: 'Memory',
        w: 3,
        rank: 4,
        cell: (c) => (
          <MeterText
            m={poolMeter(c.memory, byId.get(c.id)?.settings.pool_memory_gib, ' GiB')}
          />
        ),
      },
      {
        id: 'slots',
        label: 'Slots',
        w: 2,
        rank: 5,
        cell: (c) => {
          const m = byId.get(c.id);
          if (!m) return null;
          const total = m.settings.job_slots;
          const used = Math.min(m.slots_used, total);
          return (
            <>
              <span className="sh-blocks" aria-hidden="true">
                {m.online
                  ? '■'.repeat(used) + '□'.repeat(total - used)
                  : '·'.repeat(total)}
              </span>{' '}
              {used} of {total}
            </>
          );
        },
      },
      {
        id: 'open',
        label: '',
        w: 1,
        rank: 6,
        right: true,
        cell: (c) => (
          <LinkText to={c.to} quiet>
            Open
          </LinkText>
        ),
      },
    ];
    rows.push(
      ...tableRows({
        n,
        cols,
        rows: cards,
        printOf: (c) => c.id,
        prefix: 'mt',
        limits: [5, 3],
        rowClass: (c) => (byId.get(c.id)?.online === false ? 'sh-off' : undefined),
      }),
    );
  }
  rows.push(<Blank k="b3" />);

  // Where the jobs are
  if (v.board)
    rows.push(
      ...boardRows({ board: v.board, n, view, setView, held, onHold: setHeld }),
      <Blank k="b4" />,
    );

  // Next to start beside Best next change
  const sideBySide = n >= 12;
  const lw = sideBySide ? n - 5 : n;
  const rs = n - 4;
  const left: ReactElement[][] = [
    [
      <Cell key="nb" c={0} s={lw} className="sh-bandcell" fill="bg2">
        <span className="sh-band__t">
          {W.nextTitle.toUpperCase()} {data.queuedCount}
        </span>
        <span className="sh-band__r">
          <LinkText to="/pool/queue">
            {W.planLink(data.queuedCount).replace(/ \(\d+\)$/, '')} ({data.queuedCount})
          </LinkText>
        </span>
      </Cell>,
    ],
  ];
  const next = v.nextRows ?? [];
  if (next.length === 0)
    left.push([
      <Cell key="ne" c={0} s={lw}>
        {W.noJobWaiting}
      </Cell>,
    ]);
  next.forEach((r, i) => {
    if (n === 2)
      left.push(
        [
          <Cell key={`a${r.id}`} c={0} s={2} strong>
            {i + 1} {r.job}
          </Cell>,
        ],
        [
          <Cell
            key={`b${r.id}`}
            c={0}
            s={1}
            tone={r.tone === 'warn' ? 'waiting' : r.tone === 'problem' ? 'problem' : 'ok'}
          >
            {r.status}
          </Cell>,
          <Cell key={`c${r.id}`} c={1} s={1} align="r">
            {r.when}
          </Cell>,
        ],
      );
    else {
      const sp = allocate([1, 4, 4, 2], lw);
      const at = [0, sp[0]!, sp[0]! + sp[1]!, sp[0]! + sp[1]! + sp[2]!];
      left.push([
        <Cell key={`a${r.id}`} c={at[0]!} s={sp[0]!} align="r">
          {i + 1}
        </Cell>,
        <Cell key={`b${r.id}`} c={at[1]!} s={sp[1]!} strong>
          {r.job}
        </Cell>,
        <Cell
          key={`c${r.id}`}
          c={at[2]!}
          s={sp[2]!}
          tone={r.tone === 'warn' ? 'waiting' : r.tone === 'problem' ? 'problem' : 'ok'}
        >
          <span aria-hidden="true">{GLYPH[r.tone]} </span>
          {r.status}
        </Cell>,
        <Cell key={`d${r.id}`} c={at[3]!} s={sp[3]!} align="r">
          {r.when}
        </Cell>,
      ]);
    }
  });
  const bn = v.bestNext;
  const bFrom = sideBySide ? rs : 0;
  const bSpan = sideBySide ? 4 : n;
  const right: ReactElement[][] = bn
    ? [
        [
          <Cell key="bb" c={bFrom} s={bSpan} className="sh-bandcell" fill="bg2">
            <span className="sh-band__t">
              {W.bestNextTitle.toUpperCase()} {bn.count}
            </span>
          </Cell>,
        ],
        [
          <Cell key="bl" c={bFrom} s={bSpan} className="sh-lead">
            {bn.line}
          </Cell>,
        ],
        [
          <Cell key="bs" c={bFrom} s={bSpan} tone="ok" strong>
            {bn.saves}
          </Cell>,
        ],
        [
          <Cell key="bk" c={bFrom} s={bSpan}>
            <LinkText to={bn.to}>{W.bestNextLink}</LinkText>
          </Cell>,
        ],
      ]
    : [];
  if (sideBySide) {
    const k = Math.max(left.length, right.length);
    for (let i = 0; i < k; i++)
      rows.push(
        <Row key={`nb-${i}`}>
          {left[i] ?? null}
          {right[i] ?? null}
        </Row>,
      );
  } else
    [...left, ...right].forEach((group, i) =>
      rows.push(<Row key={`nb-${i}`}>{group}</Row>),
    );
  rows.push(<Blank k="b5" />);

  // Routing labels
  const labels = v.labels ?? [];
  rows.push(
    bandRow(n, 'routing', W.routingTitle.toUpperCase(), undefined, {
      right: <LinkText to="/pool">{W.labelsLink(labels.length)}</LinkText>,
    }),
  );
  if (labels.length === 0)
    rows.push(
      <Row key="rt-none">
        <Cell c={0} s={n}>
          {W.noLabels}
        </Cell>
      </Row>,
    );
  else {
    const each = n === 2 ? 1 : 2;
    const perRow = Math.max(1, Math.min(LABELS_PER_ROW, Math.floor(n / each)));
    for (let i = 0; i < labels.length; i += perRow)
      rows.push(
        <Row key={`rt-${i}`}>
          {labels.slice(i, i + perRow).map((l, j) => (
            <Cell key={l} c={j * each} s={each}>
              {l}
            </Cell>
          ))}
        </Row>,
      );
  }
  rows.push(<Blank k="b6" />);

  // Jobs over time
  if (v.timeline) {
    rows.push(
      bandRow(n, 'time', W.timeline.title.toUpperCase(), undefined, {
        right: (
          <>
            <span className="sh-legend">
              {W.timeline.legend.map(([state, glyph, word]) => (
                <span key={state} data-state={state}>
                  {glyph} {word}
                </span>
              ))}
            </span>
            <button
              type="button"
              className="sh-btn"
              aria-pressed={asTable}
              onClick={() => setAsTable((x) => !x)}
            >
              {W.timeline.showAsTable}
            </button>
          </>
        ),
      }),
      ...timelineRows(v.timeline, n, asTable),
    );
    rows.push(
      <Row key="tl-hint">
        <Cell c={0} s={n} muted>
          {W.timeline.hint} {W.timeline.keys}
        </Cell>
      </Row>,
    );
  }
  return (
    <div role="rowgroup" className="sh-rows" data-screen="overview">
      {slots.notices ? (
        <div className="sh-notices" data-sh-skip="">
          {slots.notices}
        </div>
      ) : null}
      {rows}
    </div>
  );
}

export type { OverviewScreenData };
