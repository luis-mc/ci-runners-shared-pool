// CRSP511: "Jobs over time" as the prototype draws it: a window of hours with a `now` marker, a heading per machine,
// one thin row per slot of that machine and a `waiting` row, small bars placed by their start and end, a States line,
// the arrows hint and the same data as a table. The window and the marker come from the data and the clock.
import type { CSSProperties } from 'react';
import type { OverviewTimeline, OverviewTimelineBar } from '../../registry';
import { Box } from './parts';
import {
  STATE_GLYPH,
  chartWindow,
  clock,
  dayClock,
  endOf,
  kindOf,
  lanesOf,
  pct,
  ticks,
  type ChartWindow,
} from './model';
import { OVERVIEW_WORDS } from './words';

const W = OVERVIEW_WORDS.timeline;
const vars = (v: Record<string, string | number>) => v as CSSProperties;

function Span({
  b,
  w,
  nowMs,
  lane,
}: {
  b: OverviewTimelineBar;
  w: ChartWindow;
  nowMs: number;
  lane: number;
}) {
  const end = endOf(b, nowMs, w);
  const len = (Math.max(end - b.startMs, 180_000) / (w.endMs - w.startMs)) * 100;
  const from = (b.startMs - w.startMs) / (w.endMs - w.startMs);
  const wait = b.waitFromMs;
  const glyph = STATE_GLYPH[b.state] ?? '';
  return (
    <>
      {wait !== undefined ? (
        <span
          className="bov-span bov-span--wait"
          aria-hidden="true"
          style={vars({
            '--from': pct(wait, w),
            '--len': `${Math.max(((b.startMs - wait) / (w.endMs - w.startMs)) * 100, 0.3).toFixed(2)}%`,
            '--lane': lane,
          })}
        />
      ) : null}
      <span
        className="bov-span"
        data-kind={kindOf(b, nowMs)}
        data-state={b.state}
        title={`${glyph} ${b.label}`}
        style={vars({
          '--from': `${Math.max(0, Math.min(100, from * 100)).toFixed(2)}%`,
          '--len': `${Math.min(len, 100).toFixed(2)}%`,
          '--lane': lane,
        })}
      >
        <span aria-hidden="true">{glyph}</span> {b.label}
      </span>
    </>
  );
}

export function BulletinTimeline({ t }: { t: OverviewTimeline }) {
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
        slot: row ? `${row.machine} ${row.waiting ? W.waiting : row.label}` : '',
        job: b.label,
        state: b.state.replaceAll('_', ' '),
        start: dayClock(b.startMs),
        end: b.endMs === undefined ? '' : dayClock(b.endMs),
      };
    });
  return (
    <Box id="bov-timeline" title={W.title} tone="magenta" wide>
      <p className="bov-hint">{W.hint}</p>
      <div className="bov-chart" role="img" aria-label={W.label}>
        <div className="bov-chart__axis" aria-hidden="true">
          {ticks(w).map((x) => (
            <span key={x.ms} style={vars({ '--at': pct(x.ms, w) })}>
              {x.label}
            </span>
          ))}
          <span className="bov-chart__now" style={vars({ '--at': pct(t.nowMs, w) })}>
            {W.now(clock(t.nowMs))}
          </span>
        </div>
        {machines.map((m) => (
          <div key={m.name} className="bov-chart__machine">
            <h3>
              <span aria-hidden="true">▌</span> {m.name}
            </h3>
            {m.rows.map((row) => {
              const mine = inWindow
                .filter((b) => b.rowKey === row.key)
                .sort((a, b) => a.startMs - b.startMs);
              const { lanes, at } = lanesOf(mine, t.nowMs, w);
              return (
                <div key={row.key} className="bov-chart__row">
                  <span className="bov-chart__label">
                    {row.waiting ? W.waiting : row.label}
                  </span>
                  <span
                    className="bov-chart__track"
                    style={vars({ '--now': pct(t.nowMs, w), '--lanes': lanes })}
                  >
                    {mine.map((b, i) => (
                      <Span key={b.id} b={b} w={w} nowMs={t.nowMs} lane={at[i] ?? 0} />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <p className="bov-legend">
        <strong>{W.legendTitle}</strong>{' '}
        {W.legend.map(([state, glyph, word]) => (
          <span key={state} data-state={state}>
            <span aria-hidden="true">{glyph}</span> {word}
          </span>
        ))}
      </p>
      <p className="bov-hint">{W.keys}</p>
      <details className="bov-fold">
        <summary>
          <span aria-hidden="true">▸ </span>
          {W.showAsTable}
        </summary>
        <div className="bov-table" data-dense="true">
          <table>
            <caption className="bov-sr">{W.label}</caption>
            <thead>
              <tr>
                {W.columns.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.id}>
                  <th scope="row" data-label={W.columns[0]}>
                    {r.slot}
                  </th>
                  <td data-label={W.columns[1]}>{r.job}</td>
                  <td data-label={W.columns[2]}>{r.state}</td>
                  <td data-label={W.columns[3]}>{r.start}</td>
                  <td data-label={W.columns[4]}>{r.end}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Box>
  );
}
