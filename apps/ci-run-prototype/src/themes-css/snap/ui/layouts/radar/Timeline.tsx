// "Jobs over time" on the Radar Overview (CRSP508 wave 3, D162: the review prototype's chart, ported): a thin track for
// each slot of each machine and one `waiting` track, the jobs as small bars placed by their start and end, the hours
// over the tracks with a `now` mark, the States legend, the keys line and the same jobs as a table behind one line.
// The window, the rows and the bars are the controller's timeline (`/api/v1/timeline`); nothing here is fixed.
import type { CSSProperties } from 'react';
import { Disclosure } from '../../components/Rows';
import { Table, type Column } from '../../components/Table';
import type { ScreenTimeline, ScreenTimelineBar, ScreenTimelineRow } from '../registry';
import { RadarSection } from './RadarSection';
import { WORDS } from './overviewWords';

export type BarState =
  | 'running'
  | 'waiting_runner'
  | 'waiting_room'
  | 'reserved'
  | 'forecast'
  | 'no_runner_fits'
  | 'timer_ran_out'
  | 'done'
  | 'failed';

export const BAR_STATES: readonly BarState[] = [
  'running',
  'waiting_runner',
  'waiting_room',
  'reserved',
  'forecast',
  'no_runner_fits',
  'timer_ran_out',
  'done',
  'failed',
];

export const BAR_GLYPH: Readonly<Record<BarState, string>> = {
  running: '▶',
  waiting_runner: '◷',
  waiting_room: '▤',
  reserved: '◆',
  forecast: '≈',
  no_runner_fits: '⊘',
  timer_ran_out: '◔',
  done: '✓',
  failed: '✕',
};

const isState = (s: string): s is BarState =>
  (BAR_STATES as readonly string[]).includes(s);

/** How a bar is drawn: a finished job is past, a running one runs to now, a waiting or planned one is a forecast. */
export function barKind(b: ScreenTimelineBar): 'past' | 'running' | 'forecast' {
  if (b.state === 'running') return 'running';
  if (b.state === 'done' || b.state === 'failed') return 'past';
  if (b.state === 'timer_ran_out') return b.end ? 'past' : 'running';
  return 'forecast';
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const clock = (ms: number) => new Date(ms).toISOString().slice(11, 16);
const stamp = (ms: number) => {
  const d = new Date(ms);
  const day = d.getUTCDate();
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  return `${day} ${month} ${clock(ms)}`;
};

export interface ChartModel {
  from: number;
  to: number;
  now: number;
  ticks: readonly { at: number; label: string }[];
  machines: readonly {
    id: string;
    name: string;
    rows: readonly { row: ScreenTimelineRow; bars: readonly ScreenTimelineBar[] }[];
  }[];
}

/** The chart of a timeline: the window from the data, the rows grouped by machine (slots first, then `waiting`). */
export function chartOf(t: ScreenTimeline): ChartModel {
  const from = Date.parse(t.from);
  const now = Date.parse(t.now);
  const to = Math.max(Date.parse(t.to), now + MINUTE);
  const ticks: { at: number; label: string }[] = [];
  for (let h = Math.ceil(from / HOUR) * HOUR; h <= to; h += HOUR)
    ticks.push({ at: h, label: clock(h) });
  const order: string[] = [];
  const byMachine = new Map<string, { name: string; rows: ScreenTimelineRow[] }>();
  for (const r of t.rows) {
    const m = byMachine.get(r.machine_id);
    if (m) m.rows.push(r);
    else {
      order.push(r.machine_id);
      byMachine.set(r.machine_id, { name: r.machine_name, rows: [r] });
    }
  }
  const machines = order.map((id) => {
    const m = byMachine.get(id)!;
    const slots = m.rows.filter((r) => r.slot !== undefined);
    const waiting = m.rows.find((r) => r.slot === undefined) ?? {
      key: `${id}:waiting`,
      machine_id: id,
      machine_name: m.name,
      label: WORDS.timeline.waiting,
    };
    return {
      id,
      name: m.name,
      rows: [...slots, waiting].map((row) => ({
        row,
        bars: t.bars
          .filter((b) => b.row_id === row.key)
          .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
      })),
    };
  });
  return { from, to, now, ticks, machines };
}

const pct = (ms: number, c: ChartModel) =>
  Math.max(0, Math.min(100, ((ms - c.from) / (c.to - c.from)) * 100)).toFixed(2);

function Bar({ b, c }: { b: ScreenTimelineBar; c: ChartModel }) {
  const kind = barKind(b);
  const start = Date.parse(b.start);
  const end = b.end ? Date.parse(b.end) : kind === 'running' ? c.now : c.to;
  const glyph = isState(b.state) ? BAR_GLYPH[b.state] : '';
  const style = {
    '--from': pct(start, c),
    '--len': (Math.max(end - start, 2 * MINUTE) / (c.to - c.from)) * 100,
  } as CSSProperties;
  return (
    <span
      className="rdr-span"
      data-kind={kind}
      data-state={b.state}
      title={`${glyph} ${b.label}`}
      style={style}
    >
      <span aria-hidden="true">{glyph}</span> {b.label}
    </span>
  );
}

interface TableRow {
  id: string;
  slot: string;
  job: string;
  state: string;
  start: string;
  end: string;
}

const COLUMNS: readonly Column<TableRow>[] = [
  { id: 'slot', header: WORDS.timeline.columns.slot, cell: (r) => r.slot },
  { id: 'job', header: WORDS.timeline.columns.job, cell: (r) => r.job },
  { id: 'state', header: WORDS.timeline.columns.state, cell: (r) => r.state },
  { id: 'start', header: WORDS.timeline.columns.start, cell: (r) => r.start },
  { id: 'end', header: WORDS.timeline.columns.end, cell: (r) => r.end },
];

function tableRows(c: ChartModel): TableRow[] {
  return c.machines.flatMap((m) =>
    m.rows.flatMap(({ row, bars }) =>
      bars.map((b) => {
        const word = isState(b.state) ? WORDS.timeline.states[b.state] : b.state;
        const kind = barKind(b);
        return {
          id: b.id,
          slot: `${m.name} ${row.slot !== undefined ? WORDS.timeline.slot(row.slot) : WORDS.timeline.waiting}`,
          job: b.label,
          state: word,
          start: stamp(Date.parse(b.start)),
          end: b.end
            ? kind === 'forecast' && b.end_lo && b.end_hi
              ? WORDS.timeline.about(
                  clock(Date.parse(b.end_lo)),
                  clock(Date.parse(b.end_hi)),
                )
              : stamp(Date.parse(b.end))
            : kind === 'running'
              ? WORDS.timeline.now
              : WORDS.timeline.notKnown,
        };
      }),
    ),
  );
}

export function RadarTimeline({ timeline }: { timeline: ScreenTimeline }) {
  const c = chartOf(timeline);
  const w = WORDS.timeline;
  return (
    <RadarSection title={w.title} hint={w.hint} className="rdr-timeline">
      <div className="rdr-chart" role="img" aria-label={w.label}>
        <div className="rdr-chart__axis" aria-hidden="true">
          {c.ticks.map((x) => (
            <span key={x.at} style={{ '--at': pct(x.at, c) } as CSSProperties}>
              {x.label}
            </span>
          ))}
          <span
            className="rdr-chart__now"
            style={{ '--at': pct(c.now, c) } as CSSProperties}
          >
            {w.nowAt(clock(c.now))}
          </span>
        </div>
        {c.machines.map((m) => (
          <div key={m.id} className="rdr-chart__machine">
            <h3>{m.name}</h3>
            {m.rows.map(({ row, bars }) => (
              <div key={row.key} className="rdr-chart__row">
                <span className="rdr-chart__label">
                  {row.slot !== undefined ? w.slot(row.slot) : w.waiting}
                </span>
                <span className="rdr-chart__track">
                  {bars.map((b) => (
                    <Bar key={b.id} b={b} c={c} />
                  ))}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="rdr-legend">
        <b>{w.legendTitle}</b>{' '}
        {BAR_STATES.map((s) => (
          <span key={s}>
            {BAR_GLYPH[s]} {w.states[s]}
          </span>
        ))}
      </p>
      <p className="rdr-hint">{w.keys}</p>
      <Disclosure summary={w.showAsTable}>
        <Table<TableRow>
          caption={w.label}
          columns={COLUMNS}
          rows={tableRows(c)}
          rowKey={(r) => r.id}
        />
      </Disclosure>
    </RadarSection>
  );
}
