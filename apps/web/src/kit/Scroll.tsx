// The sideways scroller of the site's code blocks. No browser scroll bar is ever drawn (console rule UX-97): the
// native bar is hidden and the part draws its own, as wide as the block. Three looks, so they can be compared:
//   track  the console's text track `◂ ····[=====]···· ▸`, stretched to the full width (as many cells as fit)
//   rail   a thin dashed line with a solid block, plus a fade on the edge that hides more code
//   wrap   nothing scrolls: a long line continues on the next row
// Arrows, track press, thumb drag, Left/Right/Home/End/PageUp/PageDown, wheel and touch all move it.
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { HSCROLL_WORDS, hscrollThumb } from '@crsp/ui';

export type ScrollMode = 'track' | 'rail' | 'wrap';
/** The look the site uses (owner choice): code wraps; a block that cannot wrap asks for `track` (the text track, full width). */
export const SITE_SCROLL: ScrollMode = 'wrap';

const PROBE = 10;
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

export function CodeScroll({
  label,
  mode = SITE_SCROLL,
  children,
}: {
  label: string;
  mode?: ScrollMode | undefined;
  children: ReactNode;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement | null>(null);
  const track = useRef<HTMLSpanElement | null>(null);
  const meter = useRef<HTMLSpanElement | null>(null);
  const probe = useRef<HTMLSpanElement | null>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const [s, setS] = useState({ left: 0, width: 0, view: 0 });
  const [cells, setCells] = useState(24);

  const read = useCallback(() => {
    const el = box.current;
    if (el)
      setS((p) =>
        p.left === el.scrollLeft &&
        p.width === el.scrollWidth &&
        p.view === el.clientWidth
          ? p
          : { left: el.scrollLeft, width: el.scrollWidth, view: el.clientWidth },
      );
    const t = track.current;
    const pr = probe.current;
    if (t && pr) {
      const cw = pr.getBoundingClientRect().width / PROBE;
      if (cw > 0) {
        const n = Math.max(8, Math.floor(t.clientWidth / cw));
        setCells((c) => (c === n ? c : n));
      }
    }
  }, []);

  useLayoutEffect(() => {
    read();
  });

  const max = Math.max(0, s.width - s.view);
  const scrolls = mode !== 'wrap' && max > 1;

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    if (el.firstElementChild) watch.observe(el.firstElementChild);
    if (track.current) watch.observe(track.current);
    if (probe.current) watch.observe(probe.current);
    return () => watch.disconnect();
  }, [read, scrolls, mode]);

  if (mode === 'wrap') {
    return (
      <div className="kit-scroll" data-mode="wrap">
        {children}
      </div>
    );
  }

  const go = (left: number) => {
    const el = box.current;
    if (!el) return;
    el.scrollLeft = clamp(left, 0, max);
    read();
  };
  const step = Math.max(1, Math.round(s.view * 0.25));
  const page = Math.max(1, s.view - step);
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    const at = box.current?.scrollLeft ?? 0;
    if (e.key === 'ArrowLeft') go(at - step);
    else if (e.key === 'ArrowRight') go(at + step);
    else if (e.key === 'PageUp') go(at - page);
    else if (e.key === 'PageDown') go(at + page);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(max);
    else return;
    e.preventDefault();
  };

  // The thumb as shares of the bar: its size and where it starts.
  const th = hscrollThumb(s, cells);
  const size =
    mode === 'rail'
      ? clamp(s.width > 0 ? s.view / s.width : 1, 0.08, 1)
      : th.size / cells;
  const at = max > 0 ? (clamp(s.left, 0, max) / max) * (1 - size) : 0;

  const share = (clientX: number): number | undefined => {
    const r = meter.current?.getBoundingClientRect();
    return r && r.width > 0 ? (clientX - r.left) / r.width : undefined;
  };
  const onDown = (e: PointerEvent<HTMLSpanElement>) => {
    const x = share(e.clientX);
    if (x === undefined) return;
    if (x >= at && x <= at + size) {
      drag.current = { x: e.clientX, left: box.current?.scrollLeft ?? 0 };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // The drag still follows move events on the track.
      }
    } else if (size < 1) go(((x - size / 2) / (1 - size)) * max);
  };
  const onMove = (e: PointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    const r = meter.current?.getBoundingClientRect();
    if (!d || !r || r.width <= 0 || size >= 1) return;
    go(d.left + ((e.clientX - d.x) / r.width / (1 - size)) * max);
  };
  const onUp = () => {
    drag.current = null;
  };

  const { dot, thumbOpen, thumbFill, thumbClose } = HSCROLL_WORDS;
  return (
    <div
      className="kit-scroll"
      data-mode={mode}
      data-more-left={(scrolls && s.left > 1) || undefined}
      data-more-right={(scrolls && s.left < max - 1) || undefined}
    >
      <div className="kit-scroll__view">
        <div
          ref={box}
          id={id}
          className="kit-scroll__box"
          role="region"
          aria-label={label}
          tabIndex={scrolls ? 0 : undefined}
          onScroll={read}
          onKeyDown={(e) => {
            if (e.target === e.currentTarget) keys(e);
          }}
        >
          {children}
        </div>
      </div>
      {scrolls && (
        <div className="kit-scroll__bar">
          <button
            type="button"
            className="kit-scroll__arrow"
            aria-label={HSCROLL_WORDS.left}
            aria-controls={id}
            disabled={s.left <= 0}
            onClick={() => go(s.left - step)}
          >
            {HSCROLL_WORDS.arrowLeft}
          </button>
          <span
            ref={track}
            className="kit-scroll__track"
            role="scrollbar"
            aria-orientation="horizontal"
            aria-label={`${HSCROLL_WORDS.track}: ${label}`}
            aria-controls={id}
            aria-valuemin={0}
            aria-valuemax={Math.round(max)}
            aria-valuenow={Math.round(clamp(s.left, 0, max))}
            tabIndex={0}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onKeyDown={keys}
          >
            {mode === 'rail' ? (
              <span
                ref={meter}
                className="kit-scroll__rail"
                aria-hidden="true"
                style={{ '--at': at, '--size': size } as CSSProperties}
              >
                <span className="kit-scroll__block" />
              </span>
            ) : (
              <>
                <span ref={probe} className="kit-scroll__probe" aria-hidden="true">
                  {thumbFill.repeat(PROBE)}
                </span>
                <span ref={meter} className="kit-scroll__cells" aria-hidden="true">
                  {dot.repeat(th.start)}
                  <span className="kit-scroll__thumb">
                    {thumbOpen + thumbFill.repeat(Math.max(1, th.size - 2)) + thumbClose}
                  </span>
                  {dot.repeat(Math.max(0, cells - th.start - th.size))}
                </span>
              </>
            )}
          </span>
          <button
            type="button"
            className="kit-scroll__arrow"
            aria-label={HSCROLL_WORDS.right}
            aria-controls={id}
            disabled={s.left >= max - 1}
            onClick={() => go(s.left + step)}
          >
            {HSCROLL_WORDS.arrowRight}
          </button>
        </div>
      )}
    </div>
  );
}
