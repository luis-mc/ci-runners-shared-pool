// LOOK283 (owner 10 Dec): the ONE frame of a view of Pool (Timeline, Board, Radar, Pool map, History) with a
// "Full screen" button and the key f. LOOK314 (owner 11 Dec): the button sits at the END OF THE VIEW'S OWN CONTROL ROW (the row
// of the Runs | Jobs switch and the filters), the same place in every view, never over the picture or a panel; the frame
// draws that row itself (`controls`), so the button is one more item of it and adds no row. Full screen shows only the view: the browser's Fullscreen API
// on the frame, or, when the browser refuses it, a fixed layer that covers the window. Esc, the same button ("Exit full
// screen") or f leave it, and focus returns to the button. The filters that are on stay in force and show as one small
// read-only line. The CRT layer is drawn inside the frame while the browser's fullscreen hides the page's own overlay
// (`eighties.css`). Pages pass the view and the filter definitions; Pause and the live updates keep working.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button';
import type { FilterDef } from './FilterBar';
import { PageControls } from './layout';
import { Pane } from './Pane';

export interface ViewFrameWords {
  enter: string;
  exit: string;
  /** The read-only line's name for screen readers: "Filters on". */
  filters: string;
}

type Mode = false | 'api' | 'layer';

/** "moobable · every machine · every runner": what each filter is set to (a chips filter only when it is on). */
export function filterLine(filters: readonly FilterDef[]): string {
  return filters
    .flatMap((f) => {
      if (f.value) return [f.options.find((o) => o.value === f.value)?.label ?? f.value];
      return f.kind === 'chips' || !f.allLabel ? [] : [f.allLabel.toLowerCase()];
    })
    .join(' · ');
}

export function ViewFrame({
  children,
  controls,
  switcher,
  title,
  count,
  words,
  fullScreen = true,
}: {
  children: ReactNode;
  /** Line 1 of the controls: the Runs | Jobs switch, with Full screen at the end of the same line. */
  switcher?: ReactNode;
  /** Line 2 of the controls: the filter bar. Never on the line of the switch and Full screen. */
  controls?: ReactNode;
  filters?: readonly FilterDef[] | undefined;
  /** The title of the ONE frame every view of Pool is drawn in (Timeline, Board, Radar, Pool map, History): the same
   * pane, border, title and inset, at the same place under the control lines (LOOK318). */
  title: string;
  /** The number after the title: ┤ Timeline 5 ├. */
  count?: number | undefined;
  words: ViewFrameWords;
  /** LOOK332 (owner): Full screen is for the Pool views only; a Setup list passes false (no button, no key f). */
  fullScreen?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<Mode>(false);
  const was = useRef<Mode>(false);

  const leave = useCallback(() => {
    if (document.fullscreenElement === frame.current)
      void document.exitFullscreen().catch(() => undefined);
    setMode(false);
  }, []);
  const enter = useCallback(() => {
    const el = frame.current;
    if (!el || typeof el.requestFullscreen !== 'function') {
      setMode('layer');
      return;
    }
    el.requestFullscreen().then(
      () => setMode('api'),
      () => setMode('layer'),
    );
  }, []);
  const toggle = useCallback(() => (mode ? leave() : enter()), [mode, enter, leave]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!fullScreen) return;
      const t = e.target as HTMLElement | null;
      if (e.key === 'Escape' && mode === 'layer') return leave();
      if (e.key !== 'f' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        t &&
        (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
      )
        return;
      e.preventDefault();
      toggle();
    };
    const onChange = () => {
      if (!document.fullscreenElement && mode === 'api') setMode(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onChange);
    };
  }, [mode, toggle, leave, fullScreen]);

  // Focus returns to the button when full screen ends, by Esc, f or the button.
  useEffect(() => {
    if (was.current && !mode) button.current?.querySelector('button')?.focus();
    was.current = mode;
    // The view measures itself on a window resize (the pool map's lines, the radar): tell it the size changed.
    const id = requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    return () => cancelAnimationFrame(id);
  }, [mode]);

  return (
    <div className="ds-view-frame" ref={frame} data-full={mode || undefined}>
      {fullScreen ? (
        <PageControls>
          {/* LOOK350: the switch sits in a box that takes the free width, so the gap to Full screen is the row's gap (a step), not an auto margin. */}
          {mode || !switcher ? null : (
            <span className="ds-view-frame__switch">{switcher}</span>
          )}
          <span className="ds-view-frame__button" ref={button}>
            <Button onPress={toggle} pressed={mode !== false}>
              {mode ? words.exit : words.enter} <kbd className="ds-kbd">f</kbd>
            </Button>
          </span>
        </PageControls>
      ) : switcher ? (
        <PageControls>{switcher}</PageControls>
      ) : null}
      {controls ? <PageControls>{controls}</PageControls> : null}
      <div className="ds-view-frame__body">
        <Pane title={title} count={count}>
          {children}
        </Pane>
      </div>
      {mode === 'api' ? <span className="ds-view-frame__crt" aria-hidden="true" /> : null}
    </div>
  );
}
