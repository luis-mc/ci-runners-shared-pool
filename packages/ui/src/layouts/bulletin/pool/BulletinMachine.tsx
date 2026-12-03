// CRSP511: the Bulletin Machine body, in the approved prototype's arrangement: the name, the row of the sections
// ([a] Facts, [b] Uptime, ...), the one action with its line, the sections in a grid of boxes (the wide ones across),
// and the edit bar at the foot. The action, the sections, the edit bar and the questions are the console's own parts.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { PageHeader } from '../../../components/layout';
import type { MachineTemplateProps } from '../../registry';

interface Head {
  readonly el: HTMLElement;
  readonly title: string;
}

const letterOf = (i: number) => String.fromCharCode(97 + i);

/** The lettered row of the sections the page has now: each h2 of the body, in order, shown as it appears. */
function Jump({ body }: { body: RefObject<HTMLElement | null> }) {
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
    <nav className="bulletin-jump" aria-label="Sections of this machine">
      {heads.map((h, i) => (
        <button
          key={i}
          type="button"
          onClick={() => {
            h.el.scrollIntoView({ block: 'start' });
          }}
        >
          <span aria-hidden="true">[{letterOf(i)}]</span> {h.title}
        </button>
      ))}
    </nav>
  );
}

export function BulletinMachine({ title, lead, data, slots }: MachineTemplateProps) {
  const body = useRef<HTMLDivElement>(null);
  return (
    <>
      <PageHeader title={title} lead={lead} />
      <Jump body={body} />
      <p className="bulletin-actions bulletin-actions--start">
        {slots.action}
        {data?.hint ? <span className="bulletin-dim">{data.hint}</span> : null}
      </p>
      {slots.notices}
      <div className="bulletin-grid bulletin-grid--machine" ref={body}>
        {slots.sections}
      </div>
      {slots.edit}
      {slots.dialogs}
    </>
  );
}
