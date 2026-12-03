// The Radar arrangement of one Machine (CRSP508, D162: ported from the approved prototype, not redesigned): the name,
// the one action with its line, then the machine's own small orbit, its branch and the list of its sections on the
// left, the sections themselves on the right, the edit bar at the foot. The sections, the action and the edit bar are
// the console's own parts.
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { PageHeader } from '../../../components/layout';
import type { MachineTemplateProps } from '../../registry';
import { buildOrbit } from '../orbitData';
import { Branch, MachineScope, machineViewOf } from './MachineScope';
import { WORDS } from './machinesWords';

interface Head {
  readonly el: HTMLElement;
  readonly title: string;
}

/** The numbered list of the sections the page has now: each h2 of the body, in order, shown as it appears. */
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
    <nav className="rdr-jump" aria-label={WORDS.sections}>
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

export function RadarMachine({ title, lead, data, slots }: MachineTemplateProps) {
  const pool = data?.pool;
  const model = useMemo(() => (pool ? buildOrbit(pool) : undefined), [pool]);
  const view = useMemo(
    () => (model && data ? machineViewOf(model, data.machineId) : undefined),
    [model, data],
  );
  const body = useRef<HTMLDivElement>(null);
  return (
    <>
      <PageHeader title={title} lead={lead} />
      <p className="rdr-stopbar">
        {slots.action}
        {data?.hint ? <span className="rdr-hint">{data.hint}</span> : null}
      </p>
      {slots.notices}
      <div className="rdr-split rdr-split--machine">
        <aside className="rdr-side" aria-label={WORDS.here}>
          {model && view ? (
            <>
              <MachineScope model={model} view={view} />
              <Branch model={model} view={view} />
            </>
          ) : null}
          <Jump body={body} />
        </aside>
        <div className="rdr-sections" ref={body}>
          {slots.sections}
        </div>
      </div>
      {slots.edit}
      {slots.dialogs}
    </>
  );
}
