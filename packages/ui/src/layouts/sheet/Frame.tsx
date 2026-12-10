// The Sheet layout's window (slug `sheet`, "Sheet", CRSP486): the console as one worksheet. The shared window places
// the header, the rail menu (D161), the banner, the strip, the status line and the key hints; the Sheet adds the bar
// above the page (the address of the cursor and what is under it), the ruler of column letters and the gutter of row
// numbers, all drawn from the page you already have. The page passes data and nodes only. Bar, ruler and gutter are
// a picture of the cursor: they are hidden from assistive technology, and everything they show is on the page.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type ReactNode,
} from 'react';
import { FrameExtrasContext, type FrameExtras } from '../../components/FrameExtras';
import { Frame as SharedFrame, type FrameProps } from '../../components/Shell';
import { letter, readout, rowsOf, trackAt, useTracks, type Cursor } from './grid';

const NO_CURSOR: Cursor = { r: 1, c: 0 };

/** The page area as a grid: the ruler and bar above, the row numbers down the left. */
function SheetGrid({
  children,
  sections,
}: {
  children: ReactNode;
  sections: (el: HTMLElement | null) => void;
}) {
  const n = useTracks();
  const host = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState<Cursor>(NO_CURSOR);
  const [text, setText] = useState('');

  // Number the rows of the page: each block gets its number in `data-sh-row`; the gutter draws it.
  const number = useCallback(() => {
    const el = host.current;
    if (!el) return;
    rowsOf(el).forEach((row, i) => {
      if (row.dataset.shRow !== String(i + 1)) row.dataset.shRow = String(i + 1);
    });
    const first = el.querySelector<HTMLElement>('h1');
    if (first) setText((t) => (t === '' ? readout(first) : t));
  }, []);
  useEffect(() => {
    number();
    const el = host.current;
    if (!el || typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver(number);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [number]);

  // The row that holds the cursor is lit in the gutter.
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    for (const row of rowsOf(el)) {
      const lit = row.dataset.shRow === String(cur.r);
      if (lit) row.dataset.shLit = 'true';
      else delete row.dataset.shLit;
    }
  }, [cur.r, children]);

  const onFocus = (e: ReactFocusEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const el = host.current;
    if (!el) return;
    const row = rowsOf(el).find((r) => r.contains(target));
    const box = el.getBoundingClientRect();
    const at = target.getBoundingClientRect();
    setCur({
      r: row ? Number(row.dataset.shRow ?? 0) : 0,
      c: trackAt(at.left, box.left, box.width, n),
    });
    setText(readout(target));
  };

  return (
    <div className="sh-sheet" data-n={n}>
      {/* The area's sections (`Tabs section`), as boxed tabs over the bar, as in the prototype. */}
      <div className="sh-sections" ref={sections} />
      <div className="sh-top" aria-hidden="true">
        <div className="sh-bar">
          <span className="sh-bar__addr">
            {cur.r > 0 ? `${letter(cur.c)}${cur.r}` : ''}
          </span>
          <span className="sh-bar__eq">=</span>
          <span className="sh-bar__text">{text}</span>
        </div>
        <div className="sh-ruler">
          <span className="sh-ruler__corner" />
          {Array.from({ length: n }, (_, i) => (
            <span
              key={i}
              className="sh-ruler__l"
              data-lit={cur.r > 0 && i === cur.c ? 'true' : undefined}
            >
              {letter(i)}
            </span>
          ))}
        </div>
      </div>
      <div className="sh-grid" ref={host} onFocus={onFocus}>
        {children}
      </div>
    </div>
  );
}

// CRSP792: the header logo is four cells of the sheet, C R S P, in the layout's grid ink; the last one is the selected
// cell (a thick border and the fill handle). Decoration: the header gives the product its name.
const LOGO = (
  <span className="sh-logo" aria-hidden="true">
    <span className="sh-logo__cell">C</span>
    <span className="sh-logo__cell">R</span>
    <span className="sh-logo__cell">S</span>
    <span className="sh-logo__cell" data-selected="true">
      P
    </span>
  </span>
);

export function SheetFrame(props: FrameProps) {
  const [sections, setSections] = useState<HTMLElement | null>(null);
  const extras = useMemo<FrameExtras>(
    () => ({ sectionSlot: sections, headerFacts: true, logo: LOGO }),
    [sections],
  );
  return (
    <FrameExtrasContext.Provider value={extras}>
      <SharedFrame {...props}>
        <SheetGrid sections={setSections}>{props.children}</SheetGrid>
      </SharedFrame>
    </FrameExtrasContext.Provider>
  );
}
