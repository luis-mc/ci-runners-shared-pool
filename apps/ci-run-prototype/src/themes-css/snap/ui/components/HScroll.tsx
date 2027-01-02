// Component 93: the horizontal scroller (UX-97). One part wraps every area that scrolls sideways, so no browser scroll
// bar is ever drawn: the native bar is hidden in components.css and a text track in the terminal look stands under the
// area: `◂ ······[========]·········· ▸   17:00–21:00 of 24 h`. Dots are the track, [====] is the part you see. The
// arrows and the track are pressable, the thumb is draggable, Left, Right, Home, End, PageUp and PageDown move it, and
// the wheel, trackpad and touch still scroll the area itself. The track is a scrollbar for a screen reader. It draws
// nothing when the content fits. The track is stretched to the full width of the block with an arrow at each end, and
// has as many cells as fit between the arrows (LOOK75, D111). Words and symbols are theme tokens and text only: no
// colour is set here.
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { flushSync } from 'react-dom';

/** How many cells the text track has before its width is known (and where nothing can be measured). */
export const HSCROLL_CELLS = 24;
/** The fewest and the most cells a track has once it is stretched to the block. */
export const HSCROLL_CELLS_MIN = 8;
export const HSCROLL_CELLS_MAX = 400;
/** One press of an arrow scrolls this share of the visible width. */
export const HSCROLL_STEP = 0.25;

export const HSCROLL_WORDS = {
  left: 'Scroll left',
  right: 'Scroll right',
  track: 'Scroll position',
  dot: '·',
  thumbOpen: '[',
  thumbFill: '=',
  thumbClose: ']',
  arrowLeft: '◂',
  arrowRight: '▸',
} as const;

export interface HScrollState {
  left: number;
  width: number;
  view: number;
}

/** How many cells fit in a track `trackPx` wide when one cell is `cellPx` wide. Unknown sizes give the default. */
export function hscrollCells(trackPx: number, cellPx: number): number {
  if (!(trackPx > 0) || !(cellPx > 0)) return HSCROLL_CELLS;
  return Math.min(
    HSCROLL_CELLS_MAX,
    Math.max(HSCROLL_CELLS_MIN, Math.floor(trackPx / cellPx)),
  );
}

/** The thumb of the bracket track: its size and place in cells, from the three scroll numbers. */
export function hscrollThumb(
  s: HScrollState,
  cells: number = HSCROLL_CELLS,
): { size: number; start: number } {
  const max = s.width - s.view;
  if (s.width <= 0 || max <= 0) return { size: cells, start: 0 };
  const size = Math.max(3, Math.min(cells, Math.round((cells * s.view) / s.width)));
  const start = Math.round(((cells - size) * Math.min(Math.max(s.left, 0), max)) / max);
  return { size, start };
}

/** The track as text: `······[========]··········`. */
export function hscrollText(s: HScrollState, cells: number = HSCROLL_CELLS): string {
  const t = hscrollThumb(s, cells);
  return (
    HSCROLL_WORDS.dot.repeat(t.start) +
    HSCROLL_WORDS.thumbOpen +
    HSCROLL_WORDS.thumbFill.repeat(Math.max(1, t.size - 2)) +
    HSCROLL_WORDS.thumbClose +
    HSCROLL_WORDS.dot.repeat(Math.max(0, cells - t.start - t.size))
  );
}

export interface HScrollProps {
  /** What scrolls: "Jobs of the pool". Names the region and the scrollbar. */
  label: string;
  children: ReactNode;
  /** Text after the track, from the scroll numbers: a time range or "columns 1–6 of 11". Nothing when absent. */
  rangeText?: ((s: HScrollState) => string) | undefined;
  /** The area's own element, for a part that sets scrollLeft itself (the timeline's Auto). */
  boxRef?: Ref<HTMLDivElement> | undefined;
  /** Called before a person moves the area: wheel, touch, drag, key, arrow or track press. Not for code that sets scrollLeft. */
  onUserScroll?: (() => void) | undefined;
  onScroll?: ((el: HTMLDivElement) => void) | undefined;
  onKeyDown?: ((e: KeyboardEvent<HTMLDivElement>) => void) | undefined;
  /** One press of an arrow key or arrow button scrolls this many px. Default: a quarter of the visible width. */
  step?: number | undefined;
  /** The id of a line that describes the area. */
  describedBy?: string | undefined;
  /** Extra controls in the bar row, before the track (the timeline's Auto). */
  start?: ReactNode;
  className?: string | undefined;
  /** The class of the area itself: the part that draws the content styles it. */
  boxClassName?: string | undefined;
}

export function HScroll({
  label,
  children,
  rangeText,
  boxRef,
  onUserScroll,
  onScroll,
  onKeyDown,
  describedBy,
  step: stepPx,
  start,
  className,
  boxClassName,
}: HScrollProps) {
  const id = useId();
  const box = useRef<HTMLDivElement | null>(null);
  const track = useRef<HTMLSpanElement | null>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const probe = useRef<HTMLSpanElement | null>(null);
  const [s, setS] = useState<HScrollState>({ left: 0, width: 0, view: 0 });
  const [cells, setCells] = useState(HSCROLL_CELLS);

  const read = useCallback(() => {
    const el = box.current;
    if (!el) return;
    setS((p) =>
      p.left === el.scrollLeft && p.width === el.scrollWidth && p.view === el.clientWidth
        ? p
        : { left: el.scrollLeft, width: el.scrollWidth, view: el.clientWidth },
    );
  }, []);

  // The track is drawn only while the content is wider than the area; the watcher below follows it in and out.
  const scrolls = s.width - s.view > 1;

  /** The track takes the width the bar gives it; its cell count is that width over the width of one character. */
  const fit = useCallback(() => {
    const t = track.current;
    const p = probe.current;
    if (!t || !p) return;
    const cell =
      p.getBoundingClientRect().width / Math.max(1, (p.textContent ?? '').length);
    const next = hscrollCells(t.getBoundingClientRect().width, cell);
    setCells((c) => (c === next ? c : next));
  }, []);

  // LOOK370: a table right at the edge of its area can flip between "scrolls" and "fits" (the bar's row changes the
  // page, which changes the area). Measuring after every commit then never settles and React stops the page with
  // "Maximum update depth exceeded". At most 8 measures in one synchronous burst; the next task measures again.
  const burst = useRef(0);
  useLayoutEffect(() => {
    if (burst.current === 0)
      queueMicrotask(() => {
        burst.current = 0;
      });
    burst.current += 1;
    if (burst.current > 8) return;
    read();
    fit();
  });
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // LOOK88: the new cell count is drawn in the same frame as the resize that changed the track, never a few frames later.
    const watch = new ResizeObserver(() => {
      flushSync(() => {
        read();
        fit();
      });
    });
    watch.observe(el);
    if (el.firstElementChild) watch.observe(el.firstElementChild);
    if (track.current) watch.observe(track.current);
    if (probe.current) watch.observe(probe.current);
    // LOOK88: a font that arrives after the first draw changes the width of one character; the track counts its cells again.
    const onResize = () => flushSync(fit);
    window.addEventListener('resize', onResize);
    const fonts = typeof document === 'undefined' ? undefined : document.fonts;
    fonts?.addEventListener?.('loadingdone', fit);
    void fonts?.ready?.then(fit);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', onResize);
      fonts?.removeEventListener?.('loadingdone', fit);
    };
  }, [read, fit, scrolls]);

  const setBox = (el: HTMLDivElement | null) => {
    box.current = el;
    if (typeof boxRef === 'function') boxRef(el);
    else if (boxRef) boxRef.current = el;
  };

  const max = Math.max(0, s.width - s.view);
  const go = (left: number) => {
    const el = box.current;
    if (!el) return;
    onUserScroll?.();
    el.scrollLeft = Math.min(Math.max(0, left), max);
    read();
  };
  const step = stepPx ?? Math.max(1, Math.round(s.view * HSCROLL_STEP));
  const page = Math.max(1, s.view - step);

  const keys = (e: KeyboardEvent<HTMLElement>) => {
    const el = box.current;
    if (!el) return false;
    const at = el.scrollLeft;
    if (e.key === 'ArrowLeft') go(at - step);
    else if (e.key === 'ArrowRight') go(at + step);
    else if (e.key === 'PageUp') go(at - page);
    else if (e.key === 'PageDown') go(at + page);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(max);
    else return false;
    e.preventDefault();
    return true;
  };

  /** A press on the track at x moves the thumb's middle there. */
  const toward = (clientX: number) => {
    const t = track.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    if (r.width <= 0) return;
    const th = hscrollThumb(s, cells);
    const cell = r.width / cells;
    const mid = (clientX - r.left) / cell - th.size / 2;
    const span = cells - th.size;
    go(span <= 0 ? 0 : (Math.min(Math.max(mid, 0), span) / span) * max);
  };

  const onDown = (e: PointerEvent<HTMLSpanElement>) => {
    const t = track.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const th = hscrollThumb(s, cells);
    const cell = r.width > 0 ? r.width / cells : 0;
    const x = e.clientX - r.left;
    const onThumb = cell > 0 && x >= th.start * cell && x <= (th.start + th.size) * cell;
    if (onThumb) {
      drag.current = { x: e.clientX, left: box.current?.scrollLeft ?? 0 };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // no pointer capture here (jsdom): the drag still follows move events on the track
      }
    } else toward(e.clientX);
  };
  const onMove = (e: PointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    const t = track.current;
    if (!d || !t) return;
    const r = t.getBoundingClientRect();
    const th = hscrollThumb(s, cells);
    const span = cells - th.size;
    if (r.width <= 0 || span <= 0) return;
    const moved = (e.clientX - d.x) / (r.width / cells);
    go(d.left + (moved / span) * max);
  };
  const onUp = () => {
    drag.current = null;
  };

  const range = rangeText?.(s);
  return (
    <div
      className={['ds-hscroll', className].filter(Boolean).join(' ')}
      data-layout-group
    >
      <div
        ref={setBox}
        id={id}
        className={['ds-hscroll__box', boxClassName].filter(Boolean).join(' ')}
        role="region"
        aria-label={label}
        aria-describedby={describedBy}
        // A keyboard stop only while it scrolls or the part handles keys itself (the timeline): an area that fits is
        // plain content, so Down and j walk from a button straight to the rows of a table.
        tabIndex={scrolls || onKeyDown ? 0 : undefined}
        onWheel={() => onUserScroll?.()}
        onTouchMove={() => onUserScroll?.()}
        onScroll={(e) => {
          read();
          onScroll?.(e.currentTarget);
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          onKeyDown?.(e);
          if (e.defaultPrevented) {
            read();
            return;
          }
          keys(e);
        }}
      >
        {children}
      </div>
      {scrolls || start ? (
        <div className="ds-hscroll__bar">
          {start}
          {scrolls ? (
            <>
              <button
                type="button"
                className="ds-hscroll__arrow"
                aria-label={HSCROLL_WORDS.left}
                aria-controls={id}
                disabled={s.left <= 0}
                onClick={() => go(s.left - step)}
              >
                {HSCROLL_WORDS.arrowLeft}
              </button>
              <span
                ref={track}
                className="ds-hscroll__track"
                role="scrollbar"
                aria-orientation="horizontal"
                aria-label={`${HSCROLL_WORDS.track}: ${label}`}
                aria-controls={id}
                aria-valuemin={0}
                aria-valuemax={Math.round(max)}
                aria-valuenow={Math.round(Math.min(Math.max(s.left, 0), max))}
                tabIndex={0}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onKeyDown={(e) => {
                  if (keys(e)) e.stopPropagation();
                }}
              >
                <span className="ds-hscroll__cells" aria-hidden="true">
                  {hscrollText(s, cells)}
                </span>
              </span>
              <button
                type="button"
                className="ds-hscroll__arrow"
                aria-label={HSCROLL_WORDS.right}
                aria-controls={id}
                disabled={s.left >= max - 1}
                onClick={() => go(s.left + step)}
              >
                {HSCROLL_WORDS.arrowRight}
              </button>
              {range ? <span className="ds-hscroll__range">{range}</span> : null}
              <span ref={probe} className="ds-hscroll__probe" aria-hidden="true">
                0000000000
              </span>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
