// Component 93: the horizontal scroller (UX-97). One part wraps every area that scrolls sideways, so no browser scroll
// bar is ever drawn: the native bar is hidden in components.css and a text track in the terminal look stands under the
// area: `◂ ······[========]·········· ▸   17:00–21:00 of 24 h`. Dots are the track, [====] is the part you see. The
// arrows and the track are pressable, the thumb is draggable, Left, Right, Home, End, PageUp and PageDown move it, and
// the wheel, trackpad and touch still scroll the area itself. The track is a scrollbar for a screen reader. It draws
// nothing when the content fits. Words and symbols are theme tokens and text only: no colour is set here.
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

/** How many cells the text track has. */
export const HSCROLL_CELLS = 24;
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
  const [s, setS] = useState<HScrollState>({ left: 0, width: 0, view: 0 });

  const read = useCallback(() => {
    const el = box.current;
    if (!el) return;
    setS((p) =>
      p.left === el.scrollLeft && p.width === el.scrollWidth && p.view === el.clientWidth
        ? p
        : { left: el.scrollLeft, width: el.scrollWidth, view: el.clientWidth },
    );
  }, []);

  useLayoutEffect(() => {
    read();
  });
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    if (el.firstElementChild) watch.observe(el.firstElementChild);
    return () => watch.disconnect();
  }, [read]);

  const setBox = (el: HTMLDivElement | null) => {
    box.current = el;
    if (typeof boxRef === 'function') boxRef(el);
    else if (boxRef) boxRef.current = el;
  };

  const max = Math.max(0, s.width - s.view);
  const scrolls = max > 1;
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
    const th = hscrollThumb(s);
    const cell = r.width / HSCROLL_CELLS;
    const mid = (clientX - r.left) / cell - th.size / 2;
    const span = HSCROLL_CELLS - th.size;
    go(span <= 0 ? 0 : (Math.min(Math.max(mid, 0), span) / span) * max);
  };

  const onDown = (e: PointerEvent<HTMLSpanElement>) => {
    const t = track.current;
    if (!t) return;
    const r = t.getBoundingClientRect();
    const th = hscrollThumb(s);
    const cell = r.width > 0 ? r.width / HSCROLL_CELLS : 0;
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
    const th = hscrollThumb(s);
    const span = HSCROLL_CELLS - th.size;
    if (r.width <= 0 || span <= 0) return;
    const cells = (e.clientX - d.x) / (r.width / HSCROLL_CELLS);
    go(d.left + (cells / span) * max);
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
        tabIndex={0}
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
                  {hscrollText(s)}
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
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
