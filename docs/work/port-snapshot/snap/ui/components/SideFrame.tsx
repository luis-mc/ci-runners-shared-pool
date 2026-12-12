// LOOK295 (D525): the frame of a run: a list at the side and the picked thing beside it, as GitHub's run page. From 761 px
// the list is a column at the start; on a phone it sits on top as one block that folds behind a button, then the content.
// The page passes the list, the button's words and the content; the part owns the columns, the fold and the gap.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './Button';

const NARROW = '(max-width: 760px)';

function useNarrowFrame(): boolean {
  const [narrow, setNarrow] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia(NARROW).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const m = window.matchMedia(NARROW);
    const on = () => setNarrow(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return narrow;
}

export function SideFrame({
  side,
  label,
  toggle,
  children,
}: {
  /** The list. */
  side: ReactNode;
  /** The list's name for screen readers. */
  label: string;
  /** The words of the button that folds the list on a phone. */
  toggle: string;
  children: ReactNode;
}) {
  const narrow = useNarrowFrame();
  const [open, setOpen] = useState(false);
  // LOOK308: the list never scrolls inside itself. It stays in view (sticky) while it fits the window; a list taller than
  // the window scrolls with the page instead.
  const ref = useRef<HTMLElement>(null);
  const [long, setLong] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver !== 'function') return undefined;
    const check = () => setLong(el.scrollHeight > window.innerHeight - 32);
    const ro = new ResizeObserver(check);
    ro.observe(el);
    window.addEventListener('resize', check);
    check();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', check);
    };
  }, []);
  return (
    <div className="ds-sideframe">
      <nav ref={ref} className="ds-sideframe__side" aria-label={label} data-long={long || undefined}>
        {narrow ? (
          <Button expanded={open} onPress={() => setOpen(!open)}>
            {toggle}
          </Button>
        ) : null}
        {!narrow || open ? side : null}
      </nav>
      <div className="ds-sideframe__main">{children}</div>
    </div>
  );
}
