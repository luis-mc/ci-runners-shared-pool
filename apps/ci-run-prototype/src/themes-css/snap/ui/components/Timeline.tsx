// Component 77: the slot timeline. One part draws every "jobs over time" chart: rows are runner slots grouped by
// machine, bars sit in their row by time, a now line and an axis of clock times run across, and a legend names the
// nine states with a glyph and words (a state is never colour alone, UX-58). Only the chart scrolls sideways, in an
// HScroll (component 93, UX-97) that draws the text track instead of a browser bar; the row labels stay at the inline
// start. The scale is fixed pixels per minute, so history is scrolled, not squeezed. UX-98: the chart opens in Auto,
// which follows now; any scroll, drag, key, wheel or touch by the reader pauses it (`○ Auto — paused at 17:40`) and
// the Auto button (or Home) follows now again. The choice is kept per timeline in sessionStorage.
// Scrolling to the left edge loads older jobs (`onLoadBefore`) and the view stays where it was. A bar with `onOpen`
// is a real button (UX-57). The text alternative is a table under "Show as table". No clock is read here: `nowMs` is
// a prop, so a test uses fixed times.
import {
  Fragment,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { Button } from './Button';
import { HScroll, type HScrollState } from './HScroll';
import { formatDate, formatShortDateTime, formatTime } from './format';
import { useDotted } from './dots';
import { Empty } from './State';
import type {
  TimelineBarData,
  TimelineProps,
  TimelineRowData,
  TimelineState,
} from './Timeline.types';
import { VizAlt } from './VizAlt';
import { TimelineLanes } from './TimelineLanes';
import { useTimelineForm } from '../layouts/timelineForm';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** The scale: one hour is 240 px, so a bar of a minute is 4 px wide. */
export const TIMELINE_PX_PER_MIN = 4;
/** The width of the sticky row labels, in px (the CSS reads it from the `--tl-label` variable set here). */
export const TIMELINE_LABEL_PX = 144;
/** Now sits at this share of the viewport while the chart follows. */
export const TIMELINE_FOLLOW_AT = 0.75;
/** One press of an arrow key scrolls this far: one hour. */
export const TIMELINE_STEP_PX = 60 * TIMELINE_PX_PER_MIN;
const EDGE_PX = 1;

/** The choice of Auto is kept per timeline for the tab only. */
function readAuto(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) !== 'manual';
  } catch {
    return true;
  }
}
function writeAuto(key: string, on: boolean) {
  try {
    if (on) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, 'manual');
  } catch {
    // storage is blocked: the choice lasts until the page closes
  }
}

export const TIMELINE_STATES: Record<TimelineState, { glyph: string; word: string }> = {
  running: { glyph: '▶', word: 'running' },
  waiting_runner: { glyph: '◷', word: 'waiting for a runner' },
  waiting_room: { glyph: '▤', word: 'waiting for room' },
  reserved: { glyph: '◆', word: 'reserved' },
  forecast: { glyph: '≈', word: 'forecast' },
  no_runner_fits: { glyph: '⊘', word: 'no runner fits' },
  timer_ran_out: { glyph: '◔', word: 'timer ran out' },
  done: { glyph: '✓', word: 'done' },
  failed: { glyph: '✕', word: 'failed' },
};
const STATE_ORDER = Object.keys(TIMELINE_STATES) as TimelineState[];

export const TIMELINE_WORDS = {
  now: 'now',
  autoOn: '● Auto',
  autoPaused: '○ Auto — paused at',
  of: 'of',
  hours: 'h',
  legend: 'States',
  loadingBefore: 'Loading older jobs',
  noMoreBefore: 'Showing the last 24 hours',
  keys: 'Left and Right arrows scroll. Home follows now (Auto). End goes to the end of the forecast.',
  slot: 'Slot',
  job: 'Job',
  state: 'State',
  start: 'Start',
  end: 'End or forecast',
  about: 'about',
  to: 'to',
  waitedFrom: 'waited from',
} as const;

function endOf(bar: TimelineBarData, nowMs: number): number {
  if (bar.endMs !== undefined) return bar.endMs;
  if (bar.state === 'running' || bar.state === 'timer_ran_out') return nowMs;
  return bar.endHiMs ?? bar.endLoMs ?? bar.startMs;
}

function endText(bar: TimelineBarData): string {
  if (bar.endMs !== undefined) return formatShortDateTime(bar.endMs);
  if (bar.state === 'running' || bar.state === 'timer_ran_out') return TIMELINE_WORDS.now;
  if (bar.endLoMs !== undefined && bar.endHiMs !== undefined)
    return `${TIMELINE_WORDS.about} ${formatTime(bar.endLoMs)} ${TIMELINE_WORDS.to} ${formatTime(bar.endHiMs)}`;
  const one = bar.endHiMs ?? bar.endLoMs;
  return one !== undefined ? `${TIMELINE_WORDS.about} ${formatTime(one)}` : '';
}

/** The text-table name of a row: the machine, then the slot. */
function slotName(row: TimelineRowData | undefined): string | undefined {
  return row ? [row.group, row.label].filter(Boolean).join(' ') : undefined;
}

function hourTicks(fromMs: number, toMs: number): number[] {
  const first = new Date(fromMs);
  first.setMinutes(0, 0, 0);
  let t = first.getTime();
  if (t < fromMs) t += HOUR;
  const out: number[] = [];
  for (; t <= toMs; t += HOUR) out.push(t);
  return out;
}

export function Timeline({
  label,
  rows,
  bars,
  nowMs,
  fromMs,
  toMs,
  moreBefore,
  onLoadBefore,
  loadingBefore = false,
  compact = false,
  emptyText,
  form: pageForm,
  cells = 48,
}: TimelineProps) {
  const dotted = useDotted();
  // The page's own form wins; otherwise the layout's (CRSP509, `TimelineFormContext`); otherwise the scrolling chart.
  const layoutForm = useTimelineForm();
  const form = pageForm ?? layoutForm ?? 'chart';
  const hintId = useId();
  const box = useRef<HTMLDivElement | null>(null);
  const autoKey = `ds-timeline-auto:${label}`;
  const [auto, setAutoState] = useState(() => readAuto(autoKey));
  const prevFrom = useRef(fromMs);
  const asked = useRef(false);
  const wasLoading = useRef(false);
  const setAuto = (on: boolean) => {
    setAutoState(on);
    writeAuto(autoKey, on);
  };

  const x = (ms: number): number => ((ms - fromMs) / MINUTE) * TIMELINE_PX_PER_MIN;
  const width = Math.max(0, x(toMs));

  /** The scroll position that puts now at 75 % of the viewport, kept inside the scrollable range. */
  const pinTarget = useCallback(
    (el: HTMLElement): number => {
      const want = TIMELINE_LABEL_PX + x(nowMs) - TIMELINE_FOLLOW_AT * el.clientWidth;
      const max = el.scrollWidth > 0 ? el.scrollWidth - el.clientWidth : Infinity;
      return Math.max(0, Math.min(want, max));
    },
    // x depends on fromMs
    [nowMs, fromMs],
  );

  // The view stays where it was when older time is added at the left, then the pin is applied in Auto.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    if (fromMs < prevFrom.current) {
      el.scrollLeft += ((prevFrom.current - fromMs) / MINUTE) * TIMELINE_PX_PER_MIN;
    }
    prevFrom.current = fromMs;
    if (auto) el.scrollLeft = pinTarget(el);
  }, [fromMs, nowMs, toMs, auto, pinTarget]);

  // A resize of the box (a rotated phone, a wider window) keeps now at the pin in Auto.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !auto || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => {
      el.scrollLeft = pinTarget(el);
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [auto, pinTarget]);

  // A new load may be asked for once the earlier one ended or the start moved.
  useLayoutEffect(() => {
    asked.current = false;
  }, [fromMs]);
  useLayoutEffect(() => {
    if (wasLoading.current && !loadingBefore) asked.current = false;
    wasLoading.current = loadingBefore;
  }, [loadingBefore]);

  const maybeLoadBefore = (el: HTMLElement) => {
    if (!moreBefore || loadingBefore || asked.current || !onLoadBefore) return;
    const atEdge = el.scrollLeft <= EDGE_PX;
    const tooShort = el.scrollWidth > 0 && el.scrollWidth <= el.clientWidth;
    if (atEdge || tooShort) {
      asked.current = true;
      onLoadBefore();
    }
  };

  // Content that does not fill the viewport cannot be scrolled to its edge, so it asks for older jobs at once.
  useLayoutEffect(() => {
    if (box.current) maybeLoadBefore(box.current);
  }, [fromMs, moreBefore, loadingBefore, width]);

  if (rows.length === 0 || bars.length === 0) return <Empty title={emptyText} />;

  // Home follows now. The other keys, and every other way to scroll, are HScroll's and pause Auto.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Home') return;
    setAuto(true);
    e.preventDefault();
  };

  /** The time the visible chart starts and ends at, from the scroll numbers. */
  const window_ = (s: HScrollState): [number, number] => {
    const t0 = fromMs + (s.left / TIMELINE_PX_PER_MIN) * MINUTE;
    const t1 =
      fromMs + ((s.left + s.view - TIMELINE_LABEL_PX) / TIMELINE_PX_PER_MIN) * MINUTE;
    return [t0, Math.max(t0, t1)];
  };
  const rangeText = (s: HScrollState): string => {
    if (s.view <= 0) return '';
    const [t0, t1] = window_(s);
    const total = Math.round((toMs - fromMs) / HOUR);
    return `${formatTime(t0)}–${formatTime(t1)} ${TIMELINE_WORDS.of} ${total} ${TIMELINE_WORDS.hours}`;
  };
  const pausedAt = (): string => {
    const el = box.current;
    if (!el) return '';
    return formatTime(
      window_({ left: el.scrollLeft, width: el.scrollWidth, view: el.clientWidth })[1],
    );
  };

  const rowKeys = new Set(rows.map((r) => r.key));
  const barsOf = (key: string) => bars.filter((b) => b.rowKey === key);
  const alt = (
    <VizAlt
      caption={label}
      head={[
        TIMELINE_WORDS.slot,
        TIMELINE_WORDS.job,
        TIMELINE_WORDS.state,
        TIMELINE_WORDS.start,
        TIMELINE_WORDS.end,
      ]}
      rows={bars
        .filter((b) => rowKeys.has(b.rowKey))
        .map((b) => [
          slotName(rows.find((r) => r.key === b.rowKey)) ?? b.rowKey,
          b.label,
          `${TIMELINE_STATES[b.state].word}, ${b.detail}`,
          formatShortDateTime(b.startMs),
          endText(b),
        ])}
    />
  );
  if (form === 'lanes')
    return (
      <TimelineLanes
        label={label}
        rows={rows}
        bars={bars}
        nowMs={nowMs}
        fromMs={fromMs}
        toMs={toMs}
        states={TIMELINE_STATES}
        order={STATE_ORDER}
        words={{ now: TIMELINE_WORDS.now, legend: TIMELINE_WORDS.legend }}
        alt={alt}
      />
    );
  if (form === 'text') {
    const n = Math.max(4, Math.min(96, Math.round(cells)));
    const span = Math.max(1, toMs - fromMs);
    const cellOf = (ms: number): number =>
      Math.max(0, Math.min(n - 1, Math.floor(((ms - fromMs) / span) * n)));
    const on = dotted ? '●' : '■';
    const off = dotted ? '○' : '□';
    return (
      <div
        className="ds-timeline"
        data-form="text"
        data-graphs={dotted ? 'dotted' : 'blocks'}
        data-compact={compact || undefined}
        data-layout-group
      >
        <p className="ds-timeline__text-axis">
          <span>{formatTime(fromMs)}</span>
          <span>
            {TIMELINE_WORDS.now} {formatTime(nowMs)}
          </span>
          <span>{formatTime(toMs)}</span>
        </p>
        <ul className="ds-timeline__text" aria-label={label}>
          {rows.map((row, i) => {
            const mine = barsOf(row.key);
            const lit: (TimelineState | undefined)[] = Array<TimelineState | undefined>(
              n,
            ).fill(undefined);
            for (const b of mine) {
              const a = cellOf(b.startMs);
              const z = cellOf(Math.max(b.startMs, endOf(b, nowMs)));
              for (let c = a; c <= z; c++) lit[c] = lit[c] ?? b.state;
            }
            const showGroup = row.group !== undefined && row.group !== rows[i - 1]?.group;
            return (
              <Fragment key={row.key}>
                {showGroup ? (
                  <li className="ds-timeline__group">
                    <span className="ds-timeline__group-name">{row.group}</span>
                  </li>
                ) : null}
                <li className="ds-timeline__text-row" data-row={row.key}>
                  <span className="ds-timeline__label">{row.label}</span>
                  <span className="ds-timeline__cells" aria-hidden="true">
                    {lit.map((st, c) => (
                      <span
                        key={c}
                        className="ds-timeline__cell"
                        data-state={st}
                        data-now={c === cellOf(nowMs) || undefined}
                      >
                        {st ? on : off}
                      </span>
                    ))}
                  </span>
                  <span className="ds-visually-hidden">
                    {mine.length === 0
                      ? `${slotName(row)}: no jobs`
                      : `${slotName(row)}: ${mine.map((b) => `${b.label}, ${TIMELINE_STATES[b.state].word}`).join('; ')}`}
                  </span>
                </li>
              </Fragment>
            );
          })}
        </ul>
        {compact ? null : (
          <ul className="ds-timeline__legend" aria-label={TIMELINE_WORDS.legend}>
            {STATE_ORDER.map((st) => (
              <li key={st} className="ds-timeline__legend-item" data-legend={st}>
                <span
                  className="ds-timeline__swatch"
                  data-state={st}
                  aria-hidden="true"
                />
                <span className="ds-timeline__glyph" aria-hidden="true">
                  {TIMELINE_STATES[st].glyph}
                </span>
                <span>{TIMELINE_STATES[st].word}</span>
              </li>
            ))}
          </ul>
        )}
        {alt}
      </div>
    );
  }
  const ticks = hourTicks(fromMs, toMs);
  const nowX = x(nowMs);

  return (
    <div className="ds-timeline" data-compact={compact || undefined} data-layout-group>
      <div className="ds-timeline__bar">
        {loadingBefore ? (
          <span className="ds-timeline__note" role="status">
            {TIMELINE_WORDS.loadingBefore}
          </span>
        ) : !moreBefore ? (
          <span className="ds-timeline__note">{TIMELINE_WORDS.noMoreBefore}</span>
        ) : null}
      </div>
      <HScroll
        label={label}
        boxRef={box}
        boxClassName="ds-timeline__scroll"
        describedBy={hintId}
        step={TIMELINE_STEP_PX}
        rangeText={rangeText}
        onUserScroll={() => {
          if (auto) setAuto(false);
        }}
        onScroll={maybeLoadBefore}
        onKeyDown={onKeyDown}
        start={
          <Button pressed={auto} onPress={() => setAuto(true)}>
            {auto ? TIMELINE_WORDS.autoOn : `${TIMELINE_WORDS.autoPaused} ${pausedAt()}`}
          </Button>
        }
      >
        <div
          className="ds-timeline__canvas"
          style={
            {
              '--tl-label': `${TIMELINE_LABEL_PX}px`,
              '--tl-width': `${width}px`,
            } as CSSProperties
          }
        >
          <div className="ds-timeline__axis" aria-hidden="true">
            <span className="ds-timeline__label" />
            <span className="ds-timeline__track">
              {ticks.map((t) => (
                <span
                  key={t}
                  className="ds-timeline__tick"
                  style={{ insetInlineStart: `${x(t)}px` }}
                >
                  {new Date(t).getHours() === 0
                    ? `${formatDate(t)} ${formatTime(t)}`
                    : formatTime(t)}
                </span>
              ))}
              <span
                className="ds-timeline__now-label"
                style={{ insetInlineStart: `${nowX}px` }}
              >
                {TIMELINE_WORDS.now} {formatTime(nowMs)}
              </span>
            </span>
          </div>
          <ul className="ds-timeline__rows">
            {rows.map((row, i) => {
              const newGroup =
                row.group !== undefined && row.group !== rows[i - 1]?.group;
              return (
                <Fragment key={row.key}>
                  {newGroup ? (
                    <li className="ds-timeline__group">
                      <span className="ds-timeline__group-name">{row.group}</span>
                    </li>
                  ) : null}
                  <li className="ds-timeline__row" data-row={row.key}>
                    <span className="ds-timeline__label">{row.label}</span>
                    <span className="ds-timeline__track">
                      {barsOf(row.key).map((bar) => {
                        const start = x(bar.startMs);
                        const end = x(endOf(bar, nowMs));
                        const wait =
                          bar.waitFromMs !== undefined && bar.waitFromMs < bar.startMs
                            ? x(bar.waitFromMs)
                            : undefined;
                        const s = TIMELINE_STATES[bar.state];
                        const body = (
                          <>
                            <span className="ds-timeline__glyph" aria-hidden="true">
                              {s.glyph}
                            </span>
                            <span className="ds-timeline__bar-text" aria-hidden="true">
                              {bar.label}
                            </span>
                            <span className="ds-visually-hidden">
                              {[bar.label, bar.sublabel, s.word, bar.detail]
                                .filter(Boolean)
                                .join(', ')}
                            </span>
                          </>
                        );
                        const place = {
                          insetInlineStart: `${start}px`,
                          inlineSize: `${Math.max(0, end - start)}px`,
                        };
                        return (
                          <Fragment key={bar.id}>
                            {wait !== undefined ? (
                              <span
                                className="ds-timeline__wait"
                                aria-hidden="true"
                                style={{
                                  insetInlineStart: `${wait}px`,
                                  inlineSize: `${start - wait}px`,
                                }}
                              />
                            ) : null}
                            {bar.onOpen ? (
                              <button
                                type="button"
                                className="ds-timeline__item"
                                data-state={bar.state}
                                data-list-row
                                title={bar.detail}
                                style={place}
                                onClick={bar.onOpen}
                              >
                                {body}
                              </button>
                            ) : (
                              <span
                                className="ds-timeline__item"
                                data-state={bar.state}
                                title={bar.detail}
                                style={place}
                              >
                                {body}
                              </span>
                            )}
                            {bar.endLoMs !== undefined && bar.endHiMs !== undefined ? (
                              <span
                                className="ds-timeline__bracket"
                                aria-hidden="true"
                                style={{
                                  insetInlineStart: `${x(bar.endLoMs)}px`,
                                  inlineSize: `${Math.max(2, x(bar.endHiMs) - x(bar.endLoMs))}px`,
                                }}
                              />
                            ) : null}
                          </Fragment>
                        );
                      })}
                      <span
                        className="ds-timeline__now"
                        aria-hidden="true"
                        style={{ insetInlineStart: `${nowX}px` }}
                      />
                    </span>
                  </li>
                </Fragment>
              );
            })}
          </ul>
        </div>
      </HScroll>
      <p id={hintId} className="ds-timeline__hint">
        {TIMELINE_WORDS.keys}
      </p>
      {compact ? null : (
        <ul className="ds-timeline__legend" aria-label={TIMELINE_WORDS.legend}>
          {STATE_ORDER.map((st) => (
            <li key={st} className="ds-timeline__legend-item" data-legend={st}>
              <span className="ds-timeline__swatch" data-state={st} aria-hidden="true" />
              <span className="ds-timeline__glyph" aria-hidden="true">
                {TIMELINE_STATES[st].glyph}
              </span>
              <span>{TIMELINE_STATES[st].word}</span>
            </li>
          ))}
        </ul>
      )}
      {alt}
    </div>
  );
}
