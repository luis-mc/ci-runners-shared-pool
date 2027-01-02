// LOOK268: the prototype's own row timeline. It is the shared `RowTimeline` of packages/ui (LOOK211) with ONE addition for
// the owner's review: a group may be a RUN HEADER (`bar`): the header row is the parent of the job rows under it, so it
// carries the run bar (first job start to last job end, or now), the name, repo, status word, counts and elapsed time, a
// caret that folds its jobs, and the jobs sit nested under it behind a tree rule. When adopted this moves to packages/ui.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  ExpandAll,
  Message,
  STATUS_GLYPH,
  Status,
  type StatusKind,
  type TLGroup as UiGroup,
  type RowTimelineProps as UiProps,
} from '@crsp/ui';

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
}

export interface TLGroup extends UiGroup {
  /** LOOK268: the group is a run header: the run bar on the header row, the jobs nested under it. */
  bar?: { start: number; end: number; live: boolean } | undefined;
  /** The run's repository, a short word after its name. */
  lead?: string | undefined;
  /** The elapsed time at the right end of the header row. */
  value?: string | undefined;
  /** The header row without its name line (the run page, whose title is the run): counts, run bar and time only. */
  nameless?: boolean | undefined;
  /** The run page: the run name is a link to it (owner 10 Dec: open the run from the timeline as from the list). */
  to?: string | undefined;
  /** The run's branch or PR and start, at the end of the name line (what Runs > List shows). */
  aside?: string | undefined;
}

export interface RowTimelineProps extends Omit<UiProps, 'groups'> {
  groups: readonly TLGroup[];
  /** Run headers start folded (Runs > Timeline, owner 10 Dec); a run that appears later is folded too. */
  startFolded?: boolean | undefined;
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
}: RowTimelineProps) {
  const [open, setOpen] = useState('');
  // `flip` holds the runs the reader turned from the starting state (folded or open), so new runs start that way too.
  const [flip, setFlip] = useState<readonly string[]>([]);
  const isFoldedId = (id: string) =>
    startFolded ? !flip.includes(id) : flip.includes(id);
  const all = groups.flatMap((g) => g.items);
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
  const ticks = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => lo + span * f)
    .filter((x) => nowP === undefined || Math.abs(((x - lo) / span) * 100 - nowP) > 12);
  const root: Css = nowP === undefined ? {} : { '--ds-rt-now': pct(now as number) };
  return (
    <div
      className="ds-row-timeline"
      style={root}
      data-dense={dense || undefined}
      data-now={nowP !== undefined || undefined}
    >
      <div className="ds-row-timeline__axis" aria-hidden="true">
        <span />
        <span className="ds-row-timeline__ticks">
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
        <span />
      </div>
      {titled.length > 1 ? (
        <div className="ds-row-timeline__fold-all">
          <ExpandAll
            what="groups"
            allOpen={titled.every((g) => !isFoldedId(g.id))}
            allClosed={titled.every((g) => isFoldedId(g.id))}
            onExpand={() => setFlip(startFolded ? titled.map((g) => g.id) : [])}
            onCollapse={() => setFlip(startFolded ? [] : titled.map((g) => g.id))}
          />
        </div>
      ) : null}
      <ul className="ds-row-timeline__rows p-rt-rows" aria-label={label}>
        {groups.map((g) => {
          const isFolded = isFoldedId(g.id);
          const toggle = () =>
            setFlip(
              flip.includes(g.id) ? flip.filter((id) => id !== g.id) : [...flip, g.id],
            );
          const lines = isFolded ? null : (
            <ul className="ds-row-timeline__jobs">
              {g.items.map((it) => (
                <Line
                  key={it.id}
                  it={it}
                  pct={pct}
                  open={open === it.id}
                  onToggle={() => setOpen(open === it.id ? '' : it.id)}
                />
              ))}
            </ul>
          );
          return (
            <li
              key={g.id}
              className="ds-row-timeline__group"
              data-run={g.bar ? '' : undefined}
              data-folded={isFolded || undefined}
            >
              {g.title ? (
                <div
                  className="ds-row-timeline__run"
                  onClick={(ev) => {
                    if ((ev.target as HTMLElement).closest('a, button')) return;
                    toggle();
                  }}
                >
                  {g.nameless ? null : (
                    <span className="p-rt-head__name">
                      <button
                        type="button"
                        className="ds-row-timeline__fold p-rt-caret"
                        aria-expanded={!isFolded}
                        aria-label={`${isFolded ? 'Show' : 'Fold'} the jobs of ${g.title}`}
                        onClick={toggle}
                      >
                        {isFolded ? '▸' : '▾'}
                      </button>
                      {g.status ? (
                        <Status kind={g.status} word={g.statusWord ?? g.status} />
                      ) : null}
                      {g.lead ? <span className="p-rt-head__lead">{g.lead}</span> : null}
                      {g.to ? (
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
                      {g.aside ? (
                        <span className="p-rt-head__aside">{g.aside}</span>
                      ) : null}
                    </span>
                  )}
                  {g.bar ? (
                    <span
                      className="ds-row-timeline__track p-rt-head__track"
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
                      <span className="p-rt-head__bar" />
                    </span>
                  ) : null}
                  <span className="p-rt-head__meta">
                    {g.meta ? (
                      <span className="ds-row-timeline__runmeta">{g.meta}</span>
                    ) : null}
                    {g.value ? <span className="p-rt-head__value">{g.value}</span> : null}
                  </span>
                </div>
              ) : null}
              {lines}
            </li>
          );
        })}
      </ul>
      <p className="ds-row-timeline__legend">
        Hatched: waiting. Solid: done. Running: its own colour, or a moving stripe in a
        one-colour look. Red: failed.
        {all.some((i) => i.forecast) ? ' Dashed: forecast.' : ''}
        {now === undefined ? '' : ` Dashed line: now (${tick(now)}).`}{' '}
        {legend ?? 'Press a line to see its details.'}
      </p>
    </div>
  );
}

function Line({
  it,
  pct,
  open,
  onToggle,
}: {
  it: TLItem;
  pct: (x: number) => string;
  open: boolean;
  onToggle: () => void;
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
        className="ds-row-timeline__job"
        data-status={it.status}
        data-open={open || undefined}
        data-forecast={it.forecast || undefined}
        data-selected={it.selected || undefined}
      >
        {it.onPress && it.to ? (
          // LOOK207: a line that picks (onPress) and has a page is a real link: a plain click or Enter picks it,
          // Ctrl, Cmd, Shift or a middle click opens the page (a new tab) as any link does.
          <Link
            className="ds-row-timeline__line"
            to={it.to}
            aria-current={it.selected ? 'true' : undefined}
            aria-label={it.words}
            title={it.words}
            onClick={(e) => {
              if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                return;
              e.preventDefault();
              it.onPress?.();
            }}
          >
            <span className="ds-row-timeline__name">
              <span className="ds-row-timeline__glyph" aria-hidden="true">
                {STATUS_GLYPH[it.status]}
              </span>
              <span className="ds-row-timeline__label">{it.label}</span>
            </span>
            <span className="ds-row-timeline__track" style={vars} aria-hidden="true">
              {hasWait ? <span className="ds-row-timeline__wait" /> : null}
              {it.waiting ? null : <span className="ds-row-timeline__bar" />}
            </span>
            <span className="ds-row-timeline__value">{it.value}</span>
          </Link>
        ) : (
          <button
            type="button"
            className="ds-row-timeline__line"
            aria-expanded={it.onPress ? undefined : open}
            aria-controls={open && !it.onPress ? detailId : undefined}
            aria-current={it.selected ? 'true' : undefined}
            aria-label={it.words}
            title={it.words}
            onClick={it.onPress ?? onToggle}
          >
            <span className="ds-row-timeline__name">
              <span className="ds-row-timeline__glyph" aria-hidden="true">
                {STATUS_GLYPH[it.status]}
              </span>
              <span className="ds-row-timeline__label">{it.label}</span>
            </span>
            <span className="ds-row-timeline__track" style={vars} aria-hidden="true">
              {hasWait ? <span className="ds-row-timeline__wait" /> : null}
              {it.waiting ? null : <span className="ds-row-timeline__bar" />}
            </span>
            <span className="ds-row-timeline__value">{it.value}</span>
          </button>
        )}
      </li>
      {open && !it.onPress ? (
        <li className="ds-row-timeline__detail" id={detailId}>
          {it.detail ? it.detail() : <p className="ds-row-timeline__words">{it.words}</p>}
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

export { lanesToGroups } from '@crsp/ui';
