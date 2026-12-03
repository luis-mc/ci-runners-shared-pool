// The numbered list of the sections a Pixel machine page has now: each h2 of the body, in order, as a plate that jumps to
// it. Read from the page, so a section the console adds or drops appears here without a change in this file.
import { useEffect, useState, type RefObject } from 'react';
import { SETUP_WORDS as W } from './setupWords';

interface Head {
  readonly el: HTMLElement;
  readonly title: string;
}

export function SectionIndex({ body }: { body: RefObject<HTMLElement | null> }) {
  const [heads, setHeads] = useState<readonly Head[]>([]);
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const read = () => {
      const next = Array.from(el.querySelectorAll('h2')).map((h) => ({
        el: h,
        title: h.textContent ?? '',
      }));
      setHeads((old) =>
        old.length === next.length && old.every((o, i) => o.el === next[i]?.el)
          ? old
          : next,
      );
    };
    read();
    const watch = new MutationObserver(read);
    watch.observe(el, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [body]);
  if (heads.length === 0) return null;
  return (
    <nav className="px-index" aria-label={W.sections}>
      <ol>
        {heads.map((h, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => {
                h.el.scrollIntoView({ block: 'start' });
                h.el.focus({ preventScroll: true });
              }}
            >
              <span aria-hidden="true">{i + 1}</span> {h.title}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
