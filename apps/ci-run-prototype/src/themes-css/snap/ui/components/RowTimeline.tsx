// LOOK204 (moved into the shared UI by LOOK211, `ds-row-timeline`): RowTimeline, the one "things over time" chart of the prototype. Every timeline (Runs, Jobs, the run page,
// the job page, a repository's runs, the machine page, the Telemetry visual) passes data only and gets the same
// organisation: one shared axis, optional group header rows (title, state, a short summary; a group folds), then one
// line per item: glyph and name on the left, the bar on the axis (the wait hatched, the run solid, a failure red, a
// forecast dashed), the time at the right. Pressing a line (click, Enter or Space) opens its details under it; one
// dashed "now" line crosses every row; a one-line legend ends it. No sideways scroll: the axis always fits the pane.
// Bar positions are CSS variables (--ds-rt-a wait start, --ds-rt-b bar start, --ds-rt-c bar end, --ds-rt-now) drawn by the
// `ds-row-timeline` block of components.css; tokens only. Built from shared parts (Status, FactGrid, Message, STATUS_GLYPH).
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../../../../../../packages/ui/src/components/Button';
import { ExpandAll } from '../../../../../../../packages/ui/src/components/ExpandAll';
import { formatDuration } from '../../../../../../../packages/ui/src/components/format';
import { Message } from '../../../../../../../packages/ui/src/components/Message';
import type { JobLogStepData } from '../../../../../../../packages/ui/src/components/LogLines';
import {
  useRowLogs,
  type RowLogsConfig,
} from '../../../../../../../packages/ui/src/components/RowLogs';
import {
  STATUS_GLYPH,
  Status,
  Tag,
  type StatusKind,
} from '../../../../../../../packages/ui/src/components/Status';
import { StateLegend } from '../../../../../../../packages/ui/src/components/StateSwatch';
import type {
  TimelineBarData,
  TimelineRowData,
  TimelineState,
} from '../../../../../../../packages/ui/src/components/Timeline.types';

/** The name of a line starts with what it shows (its label and value), then its words, so the spoken name
 * contains the visible text (WCAG 2.5.3, axe label-content-name-mismatch). */
function lineName(it: { label: string; value: string; words: string }): string {
  return `${it.label} ${it.value}. ${it.words}`;
}

/** The lines a row opens to (a step's log): the same data as the log part draws. */
export type TLLog = Pick<
  JobLogStepData,
  'items' | 'lineCount' | 'errorNo' | 'loaded' | 'loading'
>;

export interface TLItem {
  id: string;
  label: string;
  status: StatusKind;
  /** The item waited from here (a hatched part before the bar). */
  waitFrom?: number | undefined;
  /** The bar; a waiting item has none (`waiting`) and its hatched part ends at `start`. */
  start: number;
  end: number;
  /** True when the item has not started yet: the bar is drawn dashed. */
  forecast?: boolean | undefined;
  /** No solid bar: the item is still waiting. */
  waiting?: boolean | undefined;
  /** The short time at the right: "4 min 12 s", "waits 40 s". */
  value: string;
  /** The line in words: tooltip and screen reader. */
  words: string;
  /** What opens under the line when it is pressed; without it, the words and the link below. */
  detail?: (() => ReactNode) | undefined;
  /** LOOK296: its details are open when the rows first draw (a failed or running step in a job's child rows). */
  startOpen?: boolean | undefined;
  /** LOOK297: the line opens to a log: its numbered lines under it, full width. The timeline then shows the log tools
   * (search, Prev and Next, Copy, timestamps, Expand all) and owns what is open. `logKey` is the number of the row
   * (a step's number) in `?step=`, `?line=` and the search hits. */
  log?: TLLog | (() => TLLog) | undefined;
  logKey?: number | undefined;
  /** The page of the item, linked at the end of its details. */
  to?: string | undefined;
  toLabel?: string | undefined;
  /** Or an action that opens it (a bar of the slot timeline data). */
  onOpen?: (() => void) | undefined;
  /** LOOK207: pressing the line does this instead of opening details under it (a step opens in the log below,
   * a job is picked in the run's log area). */
  onPress?: (() => void) | undefined;
  /** LOOK207: the line is the one picked (with `onPress`). */
  selected?: boolean | undefined;
  /** LOOK281: a second line under the label (a job: "run title · CI #n · repo") and a third (where it runs). */
  sub?: string | undefined;
  where?: string | undefined;
  /** LOOK291: the line is a link to `to` (a job under its run, a step needs none): no panel opens under it. */
  nav?: boolean | undefined;
}

export interface TLGroup {
  id: string;
  /** No title: the items are drawn without a header row (one run, one job). */
  title?: string | undefined;
  status?: StatusKind | undefined;
  statusWord?: string | undefined;
  /** A short summary at the end of the header row: "3 running, 2 done · 7 min". */
  meta?: string | undefined;
  /** LOOK268: the group is a run header: the run bar on the header row, the jobs nested under it. */
  bar?: { start: number; end: number; live: boolean } | undefined;
  /** CRSP957: where it runs, a small tag before the name. */
  tag?: string | undefined;
  /** The run's repository, a short word before its name. */
  lead?: string | undefined;
  /** The elapsed time at the right end of the header row. */
  value?: string | undefined;
  /** The header row without its name line (the run page, whose title is the run): counts, run bar and time only. */
  nameless?: boolean | undefined;
  /** The run page: the run name is a link to it. */
  to?: string | undefined;
  /** The run's branch or PR and start, at the end of the name line. */
  aside?: string | undefined;
  items: readonly TLItem[];
  /** LOOK291: child rows drawn by the page's own part (a job's steps, read when the group opens), on this timeline's axis. */
  body?: ((api: { pct: (x: number) => string }) => ReactNode) | undefined;
  /** LOOK291: the last child row, a small link ("Open the run"). */
  open?: { to: string; label: string } | undefined;
  /** LOOK292: this group starts folded (or open) whatever the timeline's `startFolded` says (the run page opens its picked job). */
  folded?: boolean | undefined;
  /** LOOK292: the group is the picked one (the run page's log shows it). */
  selected?: boolean | undefined;
  /** LOOK292: pressing the header row picks the group (the run page's log shows it); the caret still folds it. Up and
   * Down move the pick, Enter opens `to`, which is then not a link in the row. */
  onSelect?: (() => void) | undefined;
}

export interface RowTimelineProps {
  /** What it shows: "Jobs of the picked runs". */
  label: string;
  groups: readonly TLGroup[];
  /** The axis, in any one unit (seconds of the mock clock, ms); default the earliest wait to now or the last end. */
  from?: number | undefined;
  to?: number | undefined;
  now?: number | undefined;
  /** An axis value in words: a clock time "07:55" or "+2 min". */
  tick: (x: number) => string;
  emptyText: string;
  /** Extra words for the legend ("Press a job to see its details" is always there). */
  legend?: string | undefined;
  /** Less padding, for a card beside a table. */
  dense?: boolean | undefined;
  /** Run headers start folded (Runs > Timeline); a run that appears later is folded too. */
  startFolded?: boolean | undefined;
  /** LOOK297: rows with a `log` open to their lines; the page passes the focus (`?step`, `?line`) and callbacks. */
  logs?: RowLogsConfig | undefined;
  /** LOOK309: what sits in the empty left cell of the ruler row (over the names), e.g. Expand all / Collapse all. By default the
   * timeline's own: its groups' pair, else its log steps' pair. */
  rulerStart?: ReactNode | undefined;
  /** LOOK309 (D543, D544): a header row with a bar is one line like a step row: caret, state symbol (its word is the accessible name and the
   * tooltip), name | bar | time. Where it runs (`meta`) and when it started (`aside`) go to the row's tooltip and to its open part. */
  oneLine?: boolean | undefined;
  /** LOOK297: no axis and no bars: the rows are a plain list of steps (the wizard's log). */
  flat?: boolean | undefined;
}

type Css = CSSProperties & Record<`--${string}`, string>;

const pctOf = (from: number, span: number) => (x: number) =>
  `${Math.min(100, Math.max(0, ((x - from) / span) * 100)).toFixed(2)}%`;

export function RowTimeline({
  label,
  groups,
  from,
  to,
  now,
  tick,
  emptyText,
  legend,
  dense = false,
  startFolded = false,
  logs,
  flat = false,
  rulerStart,
  oneLine = false,
}: RowTimelineProps) {
  const navigate = useNavigate();
  // LOOK297: the rows that open to a log, as the log part's steps; the tools and the open state live in `useRowLogs`.
  const { logSteps, rowLogs, logOf } = useItemLogs(
    groups.flatMap((g) => g.items),
    logs,
  );
  const [open, setOpen] = useState('');
  // The axis width, so a tick label that would touch the "now" label can be left out (LOOK296).
  const ticksRef = useRef<HTMLSpanElement | null>(null);
  const [axisPx, setAxisPx] = useState(0);
  useEffect(() => {
    const el = ticksRef.current;
    if (!el) return;
    const read = () => setAxisPx(el.getBoundingClientRect().width);
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  });
  // `flip` holds the groups the reader turned from the starting state (folded or open), so new groups start that way too.
  const [flip, setFlip] = useState<readonly string[]>([]);
  const isFolded1 = (g: TLGroup) =>
    (g.folded ?? startFolded) ? !flip.includes(g.id) : flip.includes(g.id);
  // The axis spans the items and the bars of the group header rows (a job row has its steps only when it is open).
  const all: Pick<TLItem, 'start' | 'end' | 'waitFrom' | 'forecast'>[] = groups.flatMap(
    (g) => [...g.items, ...(g.bar ? [{ start: g.bar.start, end: g.bar.end }] : [])],
  );
  const titled = groups.filter((g) => g.title);
  if (all.length === 0) return <Message tone="note">{emptyText}</Message>;
  const lo =
    from ?? Math.min(...all.map((i) => Math.min(i.waitFrom ?? i.start, i.start)));
  const last = Math.max(...all.map((i) => i.end), now ?? -Infinity);
  // A little room after the last end so a live bar's tip stays readable.
  const hi = to ?? lo + (last - lo) * 1.04;
  const span = Math.max(1, hi - lo);
  const pct = pctOf(lo, span);
  const nowP = now === undefined ? undefined : ((now - lo) / span) * 100;
  // LOOK296, LOOK299: label boxes in px (a caption character is about 7 px). The "now" label stays; the first and last tick
  // come next, then the middle ones: a tick that comes within 12 px of one already kept is left out.
  const fr = [0, 0.25, 0.5, 0.75, 1];
  const boxOf = (xp: number, w: number, end = false): [number, number] => {
    const c = (xp / 100) * axisPx;
    const l = end ? c - w : xp <= 0 ? c : xp >= 100 ? c - w : c - w / 2;
    return [l, l + w];
  };
  const kept: [number, number][] = [];
  if (nowP !== undefined && axisPx > 0) {
    const w = `now ${tick(now as number)}`.length * 7;
    kept.push(boxOf(nowP, w, nowP > 70));
  }
  const show = new Set<number>();
  for (const i of [0, 4, 2, 1, 3]) {
    const x = lo + span * (fr[i] ?? 0);
    const xp = (fr[i] ?? 0) * 100;
    if (axisPx <= 0) {
      if (nowP === undefined || Math.abs(xp - nowP) > 12) show.add(i);
      continue;
    }
    const [l, r] = boxOf(xp, tick(x).length * 7);
    if (kept.some(([kl, kr]) => l < kr + 12 && r + 12 > kl)) continue;
    kept.push([l, r]);
    show.add(i);
  }
  const ticks = fr.map((f) => lo + span * f).filter((_, i) => show.has(i));
  const groupFold =
    titled.length > 1 ? (
      <ExpandAll
        what="groups"
        allOpen={titled.every((g) => !isFolded1(g))}
        allClosed={titled.every((g) => isFolded1(g))}
        onExpand={() =>
          setFlip([
            ...flip.filter((id) => !titled.some((g) => g.id === id)),
            ...titled.filter((g) => g.folded ?? startFolded).map((g) => g.id),
          ])
        }
        onCollapse={() =>
          setFlip([
            ...flip.filter((id) => !titled.some((g) => g.id === id)),
            ...titled.filter((g) => !(g.folded ?? startFolded)).map((g) => g.id),
          ])
        }
      />
    ) : null;
  const slot = rulerStart ?? groupFold ?? (logSteps.length > 0 ? rowLogs.fold : null);
  const root: Css = nowP === undefined ? {} : { '--ds-rt-now': pct(now as number) };
  return (
    <div
      className="ds-row-timeline"
      style={root}
      data-dense={dense || undefined}
      data-now={nowP !== undefined || undefined}
      data-flat={flat || undefined}
      data-one-line={oneLine || undefined}
    >
      {logSteps.length > 0 ? rowLogs.tools : null}
      <div className="ds-row-timeline__axis" hidden={flat}>
        {slot ? (
          // LOOK309: Expand all / Collapse all sit in the empty cell of the ruler row, over the names.
          <span className="ds-row-timeline__fold-all">{slot}</span>
        ) : (
          <span aria-hidden="true" />
        )}
        <span className="ds-row-timeline__ticks" aria-hidden="true" ref={ticksRef}>
          {ticks.map((x, i) => (
            <span
              key={i}
              className="ds-row-timeline__tick"
              data-end={x >= hi || undefined}
              style={{ '--ds-rt-a': pct(x) } as Css}
            >
              {tick(x)}
            </span>
          ))}
          {now === undefined ? null : (
            <span
              className="ds-row-timeline__tick ds-row-timeline__tick--now"
              // LOOK207: near the right end the "now" label ends at the line, so it never leaves the pane.
              data-end={(nowP ?? 0) > 70 || undefined}
            >
              now {tick(now)}
            </span>
          )}
        </span>
        <span aria-hidden="true" />
      </div>
      <ul className="ds-row-timeline__rows" aria-label={label}>
        {groups.map((g) => {
          const isFolded = isFolded1(g);
          const toggle = () =>
            setFlip(
              flip.includes(g.id) ? flip.filter((id) => id !== g.id) : [...flip, g.id],
            );
          const pickable = groups.filter((x) => x.onSelect);
          const move = (d: number) => {
            const to = pickable[pickable.findIndex((x) => x.id === g.id) + d];
            if (!to) return;
            to.onSelect?.();
            requestAnimationFrame(() =>
              document.getElementById(`ds-rt-run-${to.id}`)?.focus(),
            );
          };
          const lines = isFolded ? null : (
            <ul className="ds-row-timeline__jobs">
              {g.items.map((it) => {
                const lg = logOf(it);
                const key = it.logKey;
                if (!lg || key === undefined)
                  return (
                    <Line
                      key={it.id}
                      it={it}
                      pct={pct}
                      open={open === it.id}
                      onToggle={() => setOpen(open === it.id ? '' : it.id)}
                    />
                  );
                const canOpen = lg.lineCount > 0 || lg.loaded === false;
                return (
                  <Line
                    key={it.id}
                    it={canOpen ? { ...it, onPress: () => rowLogs.flip(key) } : it}
                    pct={pct}
                    open={false}
                    onToggle={() => undefined}
                    anchor={`jl-step-${logs?.id ?? ''}-${key}`}
                    {...(canOpen
                      ? { logOpen: rowLogs.isOpen(key), logBody: rowLogs.body(key) }
                      : {})}
                  />
                );
              })}
              {oneLine && (g.meta || g.aside) ? (
                <li className="ds-row-timeline__facts">
                  {[g.meta, g.aside].filter(Boolean).join(' \u00b7 ')}
                </li>
              ) : null}
              {g.body ? g.body({ pct }) : null}
              {g.open ? (
                <li className="ds-row-timeline__open">
                  <Link className="ds-link" to={g.open.to}>
                    {g.open.label}
                  </Link>
                </li>
              ) : null}
            </ul>
          );
          return (
            <li
              key={g.id}
              className="ds-row-timeline__group"
              data-run={g.bar ? '' : undefined}
              data-folded={isFolded || undefined}
              data-selected={g.selected || undefined}
            >
              {g.title && g.bar ? (
                <div
                  className="ds-row-timeline__run"
                  id={`ds-rt-run-${g.id}`}
                  title={
                    oneLine
                      ? [g.meta, g.aside].filter(Boolean).join(' \u00b7 ') || undefined
                      : undefined
                  }
                  tabIndex={g.onSelect ? 0 : undefined}
                  aria-current={g.selected ? 'true' : undefined}
                  onClick={(ev) => {
                    if (g.nameless || (ev.target as HTMLElement).closest('a, button'))
                      return;
                    if (g.onSelect) g.onSelect();
                    else toggle();
                  }}
                  onKeyDown={(ev) => {
                    if (!g.onSelect || ev.target !== ev.currentTarget) return;
                    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
                      ev.preventDefault();
                      move(ev.key === 'ArrowDown' ? 1 : -1);
                    } else if (ev.key === 'Enter' && g.to) {
                      ev.preventDefault();
                      void navigate(g.to);
                    }
                  }}
                >
                  {g.nameless ? null : (
                    <span className="ds-row-timeline__head">
                      <button
                        type="button"
                        className="ds-row-timeline__caret"
                        aria-expanded={!isFolded}
                        aria-label={`${isFolded ? 'Show' : 'Fold'} the jobs of ${g.title}`}
                        onClick={toggle}
                      >
                        {isFolded ? '▸' : '▾'}
                      </button>
                      {g.status ? (
                        <Status
                          kind={g.status}
                          word={g.statusWord ?? g.status}
                          iconOnly={oneLine}
                        />
                      ) : null}
                      {g.lead ? (
                        <span className="ds-row-timeline__lead">{g.lead}</span>
                      ) : null}
                      {g.tag ? <Tag>{g.tag}</Tag> : null}
                      {g.to && !g.onSelect ? (
                        <Link
                          className="ds-link ds-row-timeline__runname"
                          to={g.to}
                          title={g.title}
                        >
                          {g.title}
                        </Link>
                      ) : (
                        <span className="ds-row-timeline__runname" title={g.title}>
                          {g.title}
                        </span>
                      )}
                      {g.aside && !oneLine ? (
                        <span className="ds-row-timeline__aside">{g.aside}</span>
                      ) : null}
                    </span>
                  )}
                  <span
                    className="ds-row-timeline__track ds-row-timeline__runtrack"
                    style={
                      {
                        '--ds-rt-b': pct(g.bar.start),
                        '--ds-rt-c': pct(g.bar.end),
                      } as Css
                    }
                    data-status={g.status}
                    data-live={g.bar.live || undefined}
                    aria-hidden="true"
                  >
                    <span className="ds-row-timeline__runbar" />
                  </span>
                  <span className="ds-row-timeline__runfoot">
                    {g.meta && !oneLine ? (
                      <span className="ds-row-timeline__runmeta">{g.meta}</span>
                    ) : null}
                    {g.value ? (
                      <span className="ds-row-timeline__runvalue">{g.value}</span>
                    ) : null}
                  </span>
                </div>
              ) : g.title ? (
                <button
                  type="button"
                  className="ds-row-timeline__run"
                  aria-expanded={!isFolded}
                  title={g.title}
                  onClick={toggle}
                >
                  <span className="ds-row-timeline__fold" aria-hidden="true">
                    {isFolded ? '▸' : '▾'}
                  </span>
                  {g.status ? (
                    <Status kind={g.status} word={g.statusWord ?? g.status} />
                  ) : null}
                  <span className="ds-row-timeline__runname">{g.title}</span>
                  {g.meta ? (
                    <span className="ds-row-timeline__runmeta">{g.meta}</span>
                  ) : null}
                </button>
              ) : null}
              {lines}
            </li>
          );
        })}
      </ul>
      {flat ? null : (
        <p className="ds-row-timeline__legend">
          <StateLegend />
          {now === undefined ? '' : `Dashed line: now (${tick(now)}).`}{' '}
          {legend ?? 'Press a line to see its details.'}
        </p>
      )}
    </div>
  );
}

const logOf = (it: TLItem): TLLog | undefined =>
  typeof it.log === 'function' ? it.log() : it.log;

/** LOOK297, LOOK299: the rows that open to a log, as the log part's steps, and the part's open state and body for them. */
function useItemLogs(items: readonly TLItem[], logs: RowLogsConfig | undefined) {
  const logSteps: JobLogStepData[] = items.flatMap((it): JobLogStepData[] => {
    const lg = logOf(it);
    if (!lg || it.logKey === undefined) return [];
    return [
      {
        n: it.logKey,
        name: it.label,
        kind: it.status,
        stateWord: it.status,
        time: it.value,
        items: lg.items,
        lineCount: lg.lineCount,
        errorNo: lg.errorNo,
        ...(lg.loaded === false ? { loaded: false as const } : {}),
        ...(lg.loading ? { loading: true } : {}),
      },
    ];
  });
  const rowLogs = useRowLogs(logSteps, logs);
  return { logSteps, rowLogs, logOf };
}

/** LOOK291: child rows a page draws itself (a job's steps) in the timeline's own line style. With `logs` a row that has a
 * `log` opens to its lines (LOOK299); the tools are not drawn here, the parent timeline's axis has no room for them. */
export function TimelineRows({
  items,
  pct,
  logs,
}: {
  items: readonly TLItem[];
  pct: (x: number) => string;
  logs?: RowLogsConfig | undefined;
}) {
  const [open, setOpen] = useState(() => items.find((i) => i.startOpen)?.id ?? '');
  const { rowLogs } = useItemLogs(items, logs);
  return (
    <>
      {items.map((it) => {
        const lg = logOf(it);
        const key = it.logKey;
        if (!lg || key === undefined)
          return (
            <Line
              key={it.id}
              it={it}
              pct={pct}
              open={open === it.id}
              onToggle={() => setOpen(open === it.id ? '' : it.id)}
            />
          );
        const canOpen = lg.lineCount > 0 || lg.loaded === false;
        return (
          <Line
            key={it.id}
            it={canOpen ? { ...it, onPress: () => rowLogs.flip(key) } : it}
            pct={pct}
            open={false}
            onToggle={() => undefined}
            anchor={`jl-step-${logs?.id ?? ''}-${key}`}
            {...(canOpen
              ? { logOpen: rowLogs.isOpen(key), logBody: rowLogs.body(key) }
              : {})}
          />
        );
      })}
    </>
  );
}

function Line({
  it,
  pct,
  open,
  onToggle,
  anchor,
  logOpen,
  logBody,
}: {
  it: TLItem;
  pct: (x: number) => string;
  open: boolean;
  onToggle: () => void;
  anchor?: string | undefined;
  logOpen?: boolean | undefined;
  logBody?: ReactNode | undefined;
}) {
  const vars: Css = {
    '--ds-rt-a': pct(it.waitFrom ?? it.start),
    '--ds-rt-b': pct(it.start),
    '--ds-rt-c': pct(it.end),
  };
  const detailId = `ds-row-timeline-${it.id}`;
  const hasWait = it.waitFrom !== undefined && it.waitFrom < it.start;
  return (
    <>
      <li
        id={anchor}
        className="ds-row-timeline__job"
        data-status={it.status}
        data-open={open || logOpen || undefined}
        data-forecast={it.forecast || undefined}
        data-selected={it.selected || undefined}
      >
        {(it.onPress || it.nav || (!it.detail && !it.onOpen)) && it.to ? (
          // LOOK207: a line that picks (onPress) and has a page is a real link: a plain click or Enter picks it,
          // Ctrl, Cmd, Shift or a middle click opens the page (a new tab) as any link does.
          <Link
            className="ds-row-timeline__line"
            to={it.to}
            aria-current={it.selected ? 'true' : undefined}
            aria-label={lineName(it)}
            title={it.words}
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                return;
              if (!it.onPress) return;
              e.preventDefault();
              it.onPress();
            }}
          >
            <span className="ds-row-timeline__name">
              <span className="ds-row-timeline__glyph" aria-hidden="true">
                {STATUS_GLYPH[it.status]}
              </span>
              <span className="ds-row-timeline__text">
                <span className="ds-row-timeline__label">{it.label}</span>
                {it.sub ? <span className="ds-row-timeline__sub">{it.sub}</span> : null}
                {it.where ? (
                  <span className="ds-row-timeline__sub">{it.where}</span>
                ) : null}
              </span>
            </span>{' '}
            <span className="ds-row-timeline__track" style={vars} aria-hidden="true">
              {hasWait ? <span className="ds-row-timeline__wait" /> : null}
              {it.waiting ? null : <span className="ds-row-timeline__bar" />}
            </span>
            <span className="ds-row-timeline__value">{it.value}</span>
          </Link>
        ) : it.detail || it.onOpen || it.onPress ? (
          <button
            type="button"
            className="ds-row-timeline__line"
            aria-expanded={logOpen ?? (it.onPress ? undefined : open)}
            aria-controls={open && !it.onPress ? detailId : undefined}
            aria-current={it.selected ? 'true' : undefined}
            aria-label={lineName(it)}
            title={it.words}
            onClick={it.onPress ?? onToggle}
          >
            <span className="ds-row-timeline__name">
              <span className="ds-row-timeline__glyph" aria-hidden="true">
                {STATUS_GLYPH[it.status]}
              </span>
              <span className="ds-row-timeline__text">
                <span className="ds-row-timeline__label">{it.label}</span>
                {it.sub ? <span className="ds-row-timeline__sub">{it.sub}</span> : null}
                {it.where ? (
                  <span className="ds-row-timeline__sub">{it.where}</span>
                ) : null}
              </span>
            </span>{' '}
            <span className="ds-row-timeline__track" style={vars} aria-hidden="true">
              {hasWait ? <span className="ds-row-timeline__wait" /> : null}
              {it.waiting ? null : <span className="ds-row-timeline__bar" />}
            </span>
            <span className="ds-row-timeline__value">{it.value}</span>
          </button>
        ) : (
          <div className="ds-row-timeline__line" data-plain title={it.words}>
            <span className="ds-row-timeline__name">
              <span className="ds-row-timeline__glyph" aria-hidden="true">
                {STATUS_GLYPH[it.status]}
              </span>
              <span className="ds-row-timeline__text">
                <span className="ds-row-timeline__label">{it.label}</span>
                {it.sub ? <span className="ds-row-timeline__sub">{it.sub}</span> : null}
                {it.where ? (
                  <span className="ds-row-timeline__sub">{it.where}</span>
                ) : null}
              </span>
            </span>{' '}
            <span className="ds-row-timeline__track" style={vars} aria-hidden="true">
              {hasWait ? <span className="ds-row-timeline__wait" /> : null}
              {it.waiting ? null : <span className="ds-row-timeline__bar" />}
            </span>
            <span className="ds-row-timeline__value">{it.value}</span>
          </div>
        )}
      </li>
      {logBody ? (
        <li className="ds-row-timeline__detail" data-wide>
          {logBody}
        </li>
      ) : null}
      {open && !it.onPress && (it.detail || it.onOpen) ? (
        <li className="ds-row-timeline__detail" id={detailId}>
          {it.detail ? it.detail() : null}
          {it.to ? (
            <p className="ds-row-timeline__links">
              <Link className="ds-link" to={it.to}>
                {it.toLabel ?? 'Open'}
              </Link>
            </p>
          ) : it.onOpen ? (
            <p className="ds-row-timeline__links">
              <Button onPress={it.onOpen}>{it.toLabel ?? 'Open the job'}</Button>
            </p>
          ) : null}
        </li>
      ) : null}
    </>
  );
}

const LANE_STATUS: Record<TimelineState, StatusKind> = {
  running: 'running',
  waiting_runner: 'waiting',
  waiting_room: 'waiting',
  reserved: 'info',
  forecast: 'off',
  no_runner_fits: 'failed',
  timer_ran_out: 'failed',
  done: 'ok',
  failed: 'failed',
};
const LANE_WAITING: readonly TimelineState[] = [
  'waiting_runner',
  'waiting_room',
  'no_runner_fits',
  'timer_ran_out',
];

/** The slot-timeline data (rows of slots, bars of jobs, epoch ms) as RowTimeline groups: one group per slot row
 * ("GameRoomPC · slot 2"), its jobs one line each in time order. Rows without a job are left out. */
export function lanesToGroups(
  rows: readonly TimelineRowData[],
  bars: readonly TimelineBarData[],
  nowMs: number,
): TLGroup[] {
  return rows
    .map((row): TLGroup => {
      const items = bars
        .filter((b) => b.rowKey === row.key)
        .sort((a, b) => (a.waitFromMs ?? a.startMs) - (b.waitFromMs ?? b.startMs))
        .map((b): TLItem => {
          const waiting = LANE_WAITING.includes(b.state);
          // A job that still waits ends its hatched part at now, never in the future.
          const end = waiting ? Math.min(b.endMs ?? nowMs, nowMs) : (b.endMs ?? nowMs);
          const start = waiting ? end : b.startMs;
          const from = b.waitFromMs ?? (waiting ? b.startMs : undefined);
          return {
            id: b.id,
            label: b.sublabel ? `${b.label} ${b.sublabel}` : b.label,
            status: LANE_STATUS[b.state],
            waitFrom: from,
            start,
            end,
            waiting,
            forecast: b.state === 'forecast',
            value: formatDuration(
              Math.round((waiting ? end - (from ?? end) : end - start) / 1000),
            ),
            words: b.detail,
            onOpen: b.onOpen,
          };
        });
      const running = items.filter((i) => i.status === 'running').length;
      return {
        id: row.key,
        title: row.group ? `${row.group} · ${row.label}` : row.label,
        meta: `${items.length} ${items.length === 1 ? 'job' : 'jobs'}${running ? `, ${running} running` : ''}`,
        items,
      };
    })
    .filter((g) => g.items.length > 0);
}
