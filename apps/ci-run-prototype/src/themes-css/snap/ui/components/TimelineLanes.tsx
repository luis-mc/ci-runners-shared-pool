// Component 77, form `lanes` (CRSP509, the Mission Control prototype's "Jobs over time"): the whole loaded window fits
// the width, so nothing scrolls (UX-97: no scroller is drawn when the content fits). One block per machine: its name
// and its own time axis with the now marker, then one thin line per slot and a `waiting` line, each carrying its job
// bars placed by start and end. The legend names the nine states with glyph and word (UX-58); a bar with `onOpen` is a
// real button (UX-57); the table under "Show as table" is the text alternative. No clock is read here.
import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { formatTime } from './format';
import type { TimelineBarData, TimelineRowData, TimelineState } from './Timeline.types';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** A bar is never drawn shorter than this many minutes, so a one-minute job stays visible. */
const MIN_BAR_MIN = 6;
/** An hour label this close to now (minutes) gives way to the now label. */
const NOW_GAP_MIN = 40;

export interface TimelineLanesProps {
  label: string;
  rows: readonly TimelineRowData[];
  bars: readonly TimelineBarData[];
  nowMs: number;
  fromMs: number;
  toMs: number;
  states: Record<TimelineState, { glyph: string; word: string }>;
  order: readonly TimelineState[];
  words: { now: string; legend: string };
  /** The text alternative (the shared "Show as table"). */
  alt: ReactNode;
}

export function TimelineLanes({
  label,
  rows,
  bars,
  nowMs,
  fromMs,
  toMs,
  states,
  order,
  words,
  alt,
}: TimelineLanesProps) {
  const span = Math.max(MINUTE, toMs - fromMs);
  const pct = (ms: number) =>
    `${Math.max(0, Math.min(100, ((ms - fromMs) / span) * 100)).toFixed(2)}%`;
  const len = (ms: number) =>
    `${Math.max(0, Math.min(100, (ms / span) * 100)).toFixed(2)}%`;
  const ticks: number[] = [];
  {
    const first = new Date(fromMs);
    first.setMinutes(0, 0, 0);
    let t = first.getTime();
    if (t < fromMs) t += HOUR;
    for (; t <= toMs; t += HOUR) ticks.push(t);
  }
  const groups: { name: string; rows: TimelineRowData[] }[] = [];
  for (const r of rows) {
    const name = r.group ?? '';
    const last = groups[groups.length - 1];
    if (last && last.name === name) last.rows.push(r);
    else groups.push({ name, rows: [r] });
  }
  const endOf = (b: TimelineBarData) =>
    b.endMs ??
    (b.state === 'running' || b.state === 'timer_ran_out'
      ? nowMs
      : (b.endHiMs ?? b.endLoMs ?? toMs));

  return (
    <div
      className="ds-timeline"
      data-form="lanes"
      data-layout-group
      style={
        {
          '--tl-now': pct(nowMs),
          '--tl-hour': len(HOUR),
        } as CSSProperties
      }
    >
      <ul className="ds-timeline__legend" aria-label={words.legend}>
        {order.map((st) => (
          <li key={st} className="ds-timeline__legend-item" data-legend={st}>
            <span className="ds-timeline__glyph" aria-hidden="true">
              {states[st].glyph}
            </span>
            <span>{states[st].word}</span>
          </li>
        ))}
      </ul>
      <div className="ds-timeline__plot" role="group" aria-label={label}>
        {groups.map((g) => (
          <div key={g.name} className="ds-timeline__lanes">
            <div className="ds-timeline__lanes-head">
              <h3 className="ds-timeline__group-name">{g.name}</h3>
              <span className="ds-timeline__lanes-axis" aria-hidden="true">
                {ticks
                  .filter((t) => Math.abs(t - nowMs) > NOW_GAP_MIN * MINUTE)
                  .map((t) => (
                    <span
                      key={t}
                      className="ds-timeline__tick"
                      style={{ '--at': pct(t) } as CSSProperties}
                    >
                      {formatTime(t)}
                    </span>
                  ))}
                <span
                  className="ds-timeline__now-label"
                  style={{ '--at': pct(nowMs) } as CSSProperties}
                >
                  {words.now} {formatTime(nowMs)}
                </span>
              </span>
            </div>
            <ul className="ds-timeline__lanes-rows">
              {g.rows.map((row) => {
                const mine = bars.filter((b) => b.rowKey === row.key);
                return (
                  <li
                    key={row.key}
                    className="ds-timeline__lane"
                    data-row={row.key}
                    data-wait={row.key.endsWith(':waiting') || undefined}
                  >
                    <span className="ds-timeline__label">{row.label}</span>
                    <span className="ds-timeline__lane-track">
                      {mine.map((b) => {
                        const s = states[b.state];
                        const end = Math.max(endOf(b), b.startMs + MIN_BAR_MIN * MINUTE);
                        const place = {
                          '--from': pct(b.startMs),
                          '--len': len(end - b.startMs),
                        } as CSSProperties;
                        const words_ = [b.label, b.sublabel, s.word, b.detail]
                          .filter(Boolean)
                          .join(', ');
                        const body = (
                          <>
                            <span className="ds-timeline__glyph" aria-hidden="true">
                              {s.glyph}
                            </span>
                            <span className="ds-visually-hidden">{words_}</span>
                          </>
                        );
                        return (
                          <Fragment key={b.id}>
                            {b.waitFromMs !== undefined && b.waitFromMs < b.startMs ? (
                              <span
                                className="ds-timeline__wait"
                                aria-hidden="true"
                                style={
                                  {
                                    '--from': pct(b.waitFromMs),
                                    '--len': len(b.startMs - b.waitFromMs),
                                  } as CSSProperties
                                }
                              />
                            ) : null}
                            {b.onOpen ? (
                              <button
                                type="button"
                                className="ds-timeline__item"
                                data-state={b.state}
                                title={`${s.glyph} ${b.label}`}
                                style={place}
                                onClick={b.onOpen}
                              >
                                {body}
                              </button>
                            ) : (
                              <span
                                className="ds-timeline__item"
                                data-state={b.state}
                                title={`${s.glyph} ${b.label}`}
                                style={place}
                              >
                                {body}
                              </span>
                            )}
                          </Fragment>
                        );
                      })}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {alt}
    </div>
  );
}
