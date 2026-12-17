// LOOK99: "Jobs over time" in the Pixel frame: a three-hour window with a `now` marker, a block per machine, a thin
// row per slot and a `waiting` row, bars placed by their start and end, the States line, the arrows hint and the same
// data as a table. The window moves by an hour with the two plates; the data and the clock come from the console.
import { useState, type CSSProperties } from 'react';
import type { OverviewTimeline, OverviewTimelineBar } from '../../registry';
import { OVERVIEW_WORDS } from '../../bulletin/overview/words';
import {
  clock,
  dayClock,
  endOf,
  ticks,
  STATE_GLYPH,
} from '../../bulletin/overview/model';
import { Panel } from './parts';

const W = OVERVIEW_WORDS.timeline;
const HOUR = 3_600_000;
const VIEW = 3 * HOUR;
const ROLE: Record<string, string> = {
  running: 'ok',
  waiting_runner: 'waiting',
  waiting_room: 'waiting',
  reserved: 'waiting',
  forecast: 'info',
  no_runner_fits: 'problem',
  timer_ran_out: 'problem',
  done: 'muted',
  failed: 'problem',
};
const vars = (v: Record<string, string | number>) => v as CSSProperties;

export function PixelTimeline({ t }: { t: OverviewTimeline }) {
  const lo = t.fromMs;
  const hi = Math.max(t.toMs, t.nowMs + HOUR);
  const [from, setFrom] = useState(() => Math.max(lo, t.nowMs - HOUR - HOUR / 2));
  const [table, setTable] = useState(false);
  const end = from + VIEW;
  const at = (ms: number) => `${(((ms - from) / VIEW) * 100).toFixed(3)}%`;
  const len = (a: number, b: number) =>
    `${((Math.max(b - a, 120_000) / VIEW) * 100).toFixed(3)}%`;
  const w = { startMs: from, endMs: end };
  const machines: { name: string; rows: OverviewTimeline['rows'][number][] }[] = [];
  for (const r of t.rows) {
    let m = machines.find((x) => x.name === r.machine);
    if (!m) machines.push((m = { name: r.machine, rows: [] }));
    m.rows.push(r);
  }
  for (const m of machines) m.rows.sort((a, b) => Number(a.waiting) - Number(b.waiting));
  const inWindow = (b: OverviewTimelineBar) =>
    endOf(b, t.nowMs, { startMs: lo, endMs: hi }) >= from && b.startMs <= end;
  const tableRows = [...t.bars]
    .filter(inWindow)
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
    <Panel
      id="px-timeline"
      title={W.title}
      actions={
        <>
          <button
            type="button"
            className="px-plate px-cut"
            data-small="true"
            aria-label="Scroll left"
            disabled={from <= lo}
            onClick={() => setFrom((f) => Math.max(lo, f - HOUR))}
          >
            <span aria-hidden="true">◂</span>
          </button>
          <button
            type="button"
            className="px-plate px-cut"
            data-small="true"
            aria-label="Scroll right"
            disabled={end >= hi}
            onClick={() => setFrom((f) => Math.min(hi - VIEW, f + HOUR))}
          >
            <span aria-hidden="true">▸</span>
          </button>
          <button
            type="button"
            className="px-plate px-cut"
            data-small="true"
            aria-pressed={table}
            aria-controls="px-timeline-table"
            onClick={() => setTable((o) => !o)}
          >
            {W.showAsTable}
          </button>
        </>
      }
    >
      <div className="px-tl" role="img" aria-label={W.label}>
        <div className="px-tl__axis">
          <span className="px-tl__label" />
          <span className="px-tl__track px-tl__track--axis">
            {ticks(w).map((x) => (
              <span key={x.ms} style={vars({ '--at': at(x.ms) })}>
                {x.label}
              </span>
            ))}
            {t.nowMs >= from && t.nowMs <= end ? (
              <span className="px-tl__now" style={vars({ '--at': at(t.nowMs) })}>
                {W.now(clock(t.nowMs))}
              </span>
            ) : null}
          </span>
        </div>
        {machines.map((m) => (
          <div key={m.name} className="px-tl__machine">
            <span className="px-tl__name">{m.name}</span>
            {m.rows.map((row) => (
              <div key={row.key} className="px-tl__row">
                <span className="px-tl__label">
                  {row.waiting ? W.waiting : row.label}
                </span>
                <span className="px-tl__track">
                  {t.bars
                    .filter((b) => b.rowKey === row.key && inWindow(b))
                    .map((b) => {
                      const e = endOf(b, t.nowMs, { startMs: lo, endMs: hi });
                      return (
                        <i
                          key={b.id}
                          className="px-tl__bar"
                          data-role={ROLE[b.state] ?? 'muted'}
                          data-kind={
                            b.state === 'waiting_runner' || b.state === 'waiting_room'
                              ? 'waiting'
                              : undefined
                          }
                          title={`${STATE_GLYPH[b.state] ?? ''} ${b.label}`}
                          style={vars({
                            '--at': at(b.startMs),
                            '--len': len(b.startMs, e),
                          })}
                        />
                      );
                    })}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <p className="px-legend">
        <span className="px-muted">{W.legendTitle}</span>
        {W.legend.map(([state, glyph, word]) => (
          <span key={state} className="px-legend__item" data-role={ROLE[state]}>
            <i aria-hidden="true" />
            <span aria-hidden="true">{glyph}</span> {word}
          </span>
        ))}
      </p>
      <p className="px-hint">{W.keys}</p>
      {table ? (
        <div id="px-timeline-table">
          <table className="px-table">
            <caption className="px-sr">{W.label}</caption>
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
      ) : null}
    </Panel>
  );
}
