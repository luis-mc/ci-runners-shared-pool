// Gate Board's trace parts (layout-local, CRSP478): select to trace. A connection is read from a shared tag and from
// position, never from a free line: the route strip lists the chips of the selected job, a tag appears twice (on the
// job and on the machine), the machine rack shows each machine as a block of slot cells, and at most one elbow joins
// the selected card to its machine. Generic: every part takes data and words as props and knows nothing of the pool;
// the page owns the selection. Every rule is in `gates.css` under `layout-gates`.
import { useEffect, useState, type ReactNode, type RefObject } from 'react';

export type TraceRoute = 'on' | 'dim' | undefined;

export interface RouteChip {
  key: string;
  text: string;
  /** A second part after the text, drawn as `: sub`. */
  sub?: string | undefined;
  /** What the chip is (repository, run, job, label, step), the tooltip. */
  title: string;
  onChoose?: (() => void) | undefined;
}

export interface RouteStripProps {
  /** The label of the strip (`You are here`). */
  label: string;
  /** The chips of the selected job, in order; none: the strip shows `idle`. */
  chips: readonly RouteChip[];
  /** The text while nothing is selected. */
  idle: string;
  /** The word of the clear button. */
  clearLabel: string;
  onClear?: (() => void) | undefined;
}

/** The route strip: the chips of the selected job, the last one current, and a Clear button; idle text otherwise. */
export function RouteStrip({ label, chips, idle, clearLabel, onClear }: RouteStripProps) {
  const last = chips.length - 1;
  return (
    <nav
      className="gb-strip"
      aria-label={label}
      data-on={chips.length > 0 ? 'true' : 'false'}
    >
      {chips.length > 0 ? (
        <>
          <ol className="gb-strip__chips">
            {chips.map((c, i) => (
              <li key={c.key}>
                {i > 0 ? <span aria-hidden="true">›</span> : null}
                <button
                  type="button"
                  className="gb-chip"
                  title={c.title}
                  aria-current={i === last ? 'true' : undefined}
                  onClick={c.onChoose}
                >
                  {c.text}
                  {c.sub ? <span className="gb-chip__sub">: {c.sub}</span> : null}
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="gb-strip__clear"
            title={clearLabel}
            aria-label={clearLabel}
            onClick={onClear}
          >
            <span aria-hidden="true">✕</span> {clearLabel}
          </button>
        </>
      ) : (
        <p className="gb-strip__idle" role="status">
          {idle}
        </p>
      )}
    </nav>
  );
}

export interface TagProps {
  /** The tag text: `▣ machine ■slot`. */
  text: string;
  route?: TraceRoute;
  hot?: boolean | undefined;
  onChoose?: (() => void) | undefined;
  onHot?: ((on: boolean) => void) | undefined;
}

/** A tag chip: it stands on the job and on its machine, so the eye joins the two without a line. */
export function Tag({ text, route, hot, onChoose, onHot }: TagProps) {
  return (
    <button
      type="button"
      className="gb-tag"
      data-hot={hot ? 'true' : undefined}
      data-route={route}
      title={text}
      aria-label={text}
      onMouseEnter={() => onHot?.(true)}
      onMouseLeave={() => onHot?.(false)}
      onFocus={() => onHot?.(true)}
      onBlur={() => onHot?.(false)}
      onClick={onChoose}
    >
      {text}
    </button>
  );
}

export interface RackSlot {
  n: number;
  /** The text of the cell (`▣ machine ■1`), also its name for a screen reader. */
  text: string;
  /** Set when a job holds the slot: the cell is a button. */
  held?:
    { id: string; route?: TraceRoute; onChoose?: (() => void) | undefined } | undefined;
}

export interface RackMachine {
  id: string;
  /** The machine's name; `nameNode` replaces it when the name is a link. */
  name: string;
  nameNode?: ReactNode;
  state: string;
  /** A glyph for the state (`✓ ▶ ◷ ○ ‖`), decoration. */
  glyph: string;
  /** The state in words. */
  stateLabel: string;
  route?: TraceRoute;
  slots: readonly RackSlot[];
  /** Jobs waiting for the machine, as tags. */
  tickets?: readonly (TagProps & { id: string })[] | undefined;
  /** Meters of the machine (shared `Meter` parts), drawn under the cells. */
  meters?: ReactNode;
}

export interface RackProps {
  title: string;
  machines: readonly RackMachine[];
  /** Machines left out of the rack, and the word that follows the count (`machines`). */
  rest?: { count: number; word: string } | undefined;
}

/** The machine rack: one fixed block per machine, its slots as cells, the waiting jobs as tags under them. */
export function Rack({ title, machines, rest }: RackProps) {
  return (
    <section className="gb-rack" aria-label={title}>
      <h2 className="gb-rack__t">{title}</h2>
      <ul className="gb-rack__list">
        {machines.map((m) => (
          <li
            key={m.id}
            id={`gb-m-${m.id}`}
            className="gb-m"
            data-state={m.state}
            data-route={m.route}
          >
            <h3 className="gb-m__h">
              {m.nameNode ?? m.name}
              <span className="gb-m__state" data-state={m.state}>
                <span aria-hidden="true">{m.glyph}</span> {m.stateLabel}
              </span>
            </h3>
            <ul className="gb-cells">
              {m.slots.map((s) => (
                <li key={s.n}>
                  {s.held ? (
                    <button
                      type="button"
                      className="gb-cell"
                      data-held="true"
                      data-cell={s.held.id}
                      data-route={s.held.route}
                      title={s.text}
                      aria-label={s.text}
                      onClick={s.held.onChoose}
                    >
                      <span aria-hidden="true">■</span>
                    </button>
                  ) : (
                    <span
                      className="gb-cell"
                      title={s.text}
                      role="img"
                      aria-label={s.text}
                    >
                      <span aria-hidden="true">□</span>
                    </span>
                  )}
                  <span className="gb-cell__n" aria-hidden="true">
                    {s.n}
                  </span>
                </li>
              ))}
            </ul>
            {m.tickets && m.tickets.length > 0 ? (
              <ul className="gb-tickets">
                {m.tickets.map(({ id, ...t }) => (
                  <li key={id}>
                    <Tag {...t} />
                  </li>
                ))}
              </ul>
            ) : null}
            {m.meters ? <div className="gb-m__meters">{m.meters}</div> : null}
          </li>
        ))}
      </ul>
      {rest && rest.count > 0 ? (
        <p className="gb-rack__rest">
          {rest.count} {rest.word}
        </p>
      ) : null}
    </section>
  );
}

export interface ElbowProps {
  /** The element the line is drawn over (it must be a positioned box that holds the card, the panel and the rack). */
  wrap: RefObject<HTMLElement | null>;
  /** The card of the selected job, and the block of its machine, as selectors inside `wrap`; null: no line. */
  card: string | null;
  block: string | null;
  /** The panel the card stands in: the line is drawn only while the card is inside it. */
  panel: string;
  /** Cards that must not be crossed. */
  others?: string;
  /** The window width from which the line is drawn (it needs the gutter). */
  minWidth?: number;
}

/** The one elbow: out of the card, along the gutter, into the machine block. Wide windows only; never crosses a card. */
export function Elbow({ wrap, card, block, panel, others, minWidth = 1300 }: ElbowProps) {
  const [shape, setShape] = useState<{ d: string; w: number; h: number } | null>(null);
  useEffect(() => {
    const host = wrap.current;
    if (!host) return;
    let raf = 0;
    const calc = () => {
      const none = () => setShape((s) => (s ? null : s));
      if (!card || !block || window.innerWidth < minWidth) return none();
      const cardEl = host.querySelector<HTMLElement>(card);
      const blockEl = host.querySelector<HTMLElement>(block);
      const panelEl = host.querySelector<HTMLElement>(panel);
      if (!cardEl || !blockEl || !panelEl) return none();
      const box = host.getBoundingClientRect();
      const c = cardEl.getBoundingClientRect();
      const pr = panelEl.getBoundingClientRect();
      const b = blockEl.getBoundingClientRect();
      if (c.top < pr.top || c.bottom > pr.bottom) return none();
      const rects = others
        ? Array.from(host.querySelectorAll<HTMLElement>(others))
            .filter((el) => el !== cardEl)
            .map((el) => el.getBoundingClientRect())
        : [];
      const hits = (y: number, x0: number, x1: number) =>
        rects.some((r) => y > r.top && y < r.bottom && x0 < r.right && x1 > r.left);
      const gx = (pr.right + b.left) / 2;
      const y0 = c.top + c.height / 2;
      const y = [y0, c.bottom + 4, c.top - 4].find(
        (t) => t > pr.top && t < pr.bottom && !hits(t, c.right, gx),
      );
      if (y === undefined) return none();
      const by = Math.min(Math.max(b.top + 14, box.top + 4), box.bottom - 4);
      const X = (n: number) => Math.round(n - box.left);
      const Y = (n: number) => Math.round(n - box.top);
      const step = y === y0 ? '' : `V${Y(y)}`;
      setShape({
        d: `M${X(c.right)},${Y(y0)}${step}H${X(gx)}V${Y(by)}H${X(b.left)}`,
        w: Math.round(box.width),
        h: Math.round(box.height),
      });
    };
    const run = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(calc);
    };
    run();
    window.addEventListener('resize', run);
    host.addEventListener('scroll', run, true);
    const obs = new MutationObserver(run);
    obs.observe(host, { childList: true, subtree: true });
    return () => {
      window.removeEventListener('resize', run);
      host.removeEventListener('scroll', run, true);
      obs.disconnect();
      window.cancelAnimationFrame(raf);
    };
  }, [wrap, card, block, panel, others, minWidth]);
  if (!shape) return null;
  return (
    <svg
      className="gb-elbow"
      aria-hidden="true"
      width={shape.w}
      height={shape.h}
      viewBox={`0 0 ${shape.w} ${shape.h}`}
    >
      <path d={shape.d} />
    </svg>
  );
}
