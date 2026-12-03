// LOOK103: the Prompt Machine body in the approved prototype's arrangement: the name, then the numbered list of the
// sections beside the one action with its line and the sections, the edit bar at the foot. The action, the sections,
// the edit bar and the questions are the console's own parts; the list reads the h2 of each section.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { PageHeader } from '../../components/layout';
import type { MachineTemplateProps } from '../registry';

interface Head {
  readonly el: HTMLElement;
  readonly title: string;
}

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
    <nav className="prompt-jump" aria-label="Sections of this machine">
      <ol>
        {heads.map((h, i) => (
          <li key={i}>
            <button type="button" onClick={() => h.el.scrollIntoView({ block: 'start' })}>
              <span aria-hidden="true">{i + 1}</span> {h.title}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PromptMachine({ title, lead, data, slots }: MachineTemplateProps) {
  const body = useRef<HTMLDivElement>(null);
  return (
    <>
      <PageHeader title={title} lead={lead} />
      <div className="prompt-page prompt-split">
        <aside className="prompt-side">
          <Jump body={body} />
        </aside>
        <div className="prompt-main">
          <p className="prompt-stopbar">
            {slots.action}
            {data?.hint ? <span className="prompt-hint">{data.hint}</span> : null}
          </p>
          {slots.notices}
          <div className="prompt-sections" ref={body}>
            {slots.sections}
          </div>
        </div>
      </div>
      {slots.edit}
      {slots.dialogs}
    </>
  );
}
