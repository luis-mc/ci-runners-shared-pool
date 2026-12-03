// LOOK91: the Classic Machine body in the prototype's arrangement: the one action with its line, then the numbered
// index of the sections on the left and the sections in a grid of boxes on the right (the wide ones across). The
// action, the sections, the edit bar and the questions are the console's own parts.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { PageHeader } from '../../../components/layout';
import type { MachineTemplateProps } from '../../registry';

interface Head {
  readonly el: HTMLElement;
  readonly title: string;
}

/** The numbered index of the sections the page has now: each h2 of the body, in order. */
function Index({ body }: { body: RefObject<HTMLElement | null> }) {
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
  if (heads.length === 0) return <nav className="classic-index" aria-hidden="true" />;
  return (
    <nav className="classic-index" aria-label="Sections of this machine">
      {heads.map((h, i) => (
        <button
          key={i}
          type="button"
          onClick={() => {
            h.el.scrollIntoView({ block: 'start' });
          }}
        >
          <span aria-hidden="true">{i + 1}</span> {h.title}
        </button>
      ))}
    </nav>
  );
}

export function ClassicMachine({ title, lead, data, slots }: MachineTemplateProps) {
  const body = useRef<HTMLDivElement>(null);
  return (
    <>
      <PageHeader title={title} lead={lead} />
      <p className="classic-actions">
        {slots.action}
        {data?.hint ? <span className="classic-dim">{data.hint}</span> : null}
      </p>
      {slots.notices}
      <div className="classic-machine">
        <Index body={body} />
        <div className="classic-grid" ref={body}>
          {slots.sections}
        </div>
      </div>
      {slots.edit}
      {slots.dialogs}
    </>
  );
}
