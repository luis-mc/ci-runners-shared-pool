// Broadsheet: the small parts every screen uses: the story, leader dots, the halftone or block bar, a status, a link.
// Words: none. Every word is handed in from the data.
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Chip, Column, Meter, PageLink, SectionHead, Tone } from '../../data.ts';
import type { LayoutProps } from '../../screens.ts';
import { usePrefs } from '../../kit/theme.tsx';

export type P = LayoutProps;

export const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

/** The state of a story drawn in colour. */
export type StoryState = 'problem' | 'needs-you' | undefined;

export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="bs-st" data-tone={tone}>
      <span className="bs-glyph" aria-hidden="true">
        {GLYPH[tone]}
      </span>
      <span>{children}</span>
    </span>
  );
}

export const kickerTitle = (h: SectionHead) =>
  h.count === null ? h.title : `${h.title} · ${h.count}`;

/** A section of a page: the story rule, the kicker (the real heading), the byline, then the body. */
export function Story({
  id,
  kicker,
  state,
  glyph,
  right,
  cli,
  className,
  children,
  headline,
}: {
  id: string;
  kicker: ReactNode;
  state?: StoryState;
  glyph?: string | undefined;
  right?: ReactNode;
  cli?: string | null;
  className?: string;
  headline?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      className={`bs-story bs-s ${className ?? ''}`}
      aria-labelledby={id}
      data-state={state}
    >
      <div className="bs-kicker">
        <h2 id={id}>
          {glyph ? <span aria-hidden="true">{glyph} </span> : null}
          {kicker}
        </h2>
        {right ? <div className="bs-kicker__r">{right}</div> : null}
      </div>
      {cli ? <Byline cli={cli} /> : null}
      {headline}
      {children}
    </section>
  );
}

export function Byline({ cli }: { cli: string | null }) {
  if (!cli) return null;
  return (
    <p className="bs-byline">
      <code>{cli}</code>
    </p>
  );
}

/** A line with a leader of dots to its value; the dots are a border, not text. */
export function Leader({
  k,
  v,
  figure,
  to,
}: {
  k: ReactNode;
  v: ReactNode;
  figure?: boolean;
  to?: string | null;
}) {
  const inner = (
    <>
      <span className="bs-lead__k">{k}</span>
      <span className="bs-lead__dots" aria-hidden="true" />
      <span className={`bs-lead__v ${figure ? 'bs-figure' : ''}`}>{v}</span>
    </>
  );
  return to ? (
    <Link className="bs-lead" to={to}>
      {inner}
    </Link>
  ) : (
    <div className="bs-lead">{inner}</div>
  );
}

const SEGMENTS = 10;

/** One meter: halftone (Graphs: dots) or block characters (Graphs: blocks); its number is always beside it. */
export function Bar({ meter, tone }: { meter: Meter; tone?: Tone | undefined }) {
  const { graphs } = usePrefs();
  const pct = meter.percent;
  if (pct === null)
    return (
      <div className="bs-bar" data-kind={graphs}>
        <span>{meter.label}</span>
        <span className="bs-bar__none" aria-hidden="true" />
        <span>{meter.text}</span>
      </div>
    );
  const filled = Math.round((Math.max(0, Math.min(100, pct)) / 100) * SEGMENTS);
  return (
    <div className="bs-bar" data-kind={graphs} data-tone={tone}>
      <span>{meter.label}</span>
      <span
        className="bs-bar__t"
        style={{ '--bs-pct': `${Math.min(100, pct)}%` } as React.CSSProperties}
        role="img"
        aria-label={meter.text}
      >
        <span className="bs-bar__f" />
      </span>
      <span className="bs-bar__b" aria-hidden="true">
        {'▓'.repeat(filled)}
        {'░'.repeat(SEGMENTS - filled)}
      </span>
      <span>{meter.text}</span>
    </div>
  );
}

export function Pl({
  item,
  props,
  className,
}: {
  item: PageLink;
  props: P;
  className?: string;
}) {
  if (item.screen === null)
    return (
      <span className={className ?? 'bs-link'} aria-disabled="true">
        {item.label} ›
      </span>
    );
  return (
    <Link className={className ?? 'bs-link'} to={props.href(item.screen)}>
      {item.label} ›
    </Link>
  );
}

/** A real table with a header cell per row; on a phone each row restacks and each cell names its column. */
export function Table({
  caption,
  columns,
  rows,
  rowKey,
  rowProps,
  numeric,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  rowProps?: (i: number) => { 'data-tone'?: string | undefined; className?: string };
  numeric?: readonly number[];
}) {
  return (
    <div className="bs-tablewrap">
      <table className="bs-table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.id} scope="col">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={rowKey(i)} {...rowProps?.(i)}>
              {cells.map((cell, j) =>
                j === 0 ? (
                  <th key={columns[j]?.id ?? j} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td
                    key={columns[j]?.id ?? j}
                    data-label={columns[j]?.label}
                    data-num={numeric?.includes(j) ? '' : undefined}
                  >
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Chips({
  label,
  chips,
  extra,
}: {
  label: string;
  chips: readonly Chip[];
  extra?: ReactNode;
}) {
  const [on, setOn] = useState<Record<string, boolean>>({});
  return (
    <div role="group" aria-label={label} className="bs-chips">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="bs-chip"
          aria-pressed={on[c.id] ?? c.current}
          onClick={() => setOn((o) => ({ ...o, [c.id]: !(o[c.id] ?? c.current) }))}
        >
          {c.label}
          {c.count === null ? '' : ` ${c.count}`}
        </button>
      ))}
      {extra}
    </div>
  );
}

/** The page head: the page title as a kicker with a thick rule, the lead as the deck, the cli as the byline. */
export function PageHead({
  title,
  lead,
  cli,
  right,
  children,
}: {
  title: string;
  lead: string | null;
  cli: string | null;
  right?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="bs-pagehead">
      <div className="bs-kicker bs-pagehead__k">
        <p className="bs-kicker__t">{title}</p>
        {cli ? <Byline cli={cli} /> : null}
        {right ? <div className="bs-kicker__r">{right}</div> : null}
      </div>
      {lead ? <p className="bs-deck">{lead}</p> : null}
      {children}
    </header>
  );
}

/** The width of the window in the steps of the grid: 1, 2, 3, 4 or 6 columns. */
export function useCols(): number {
  const get = () => {
    const w = typeof window === 'undefined' ? 1300 : window.innerWidth;
    return w >= 1920 ? 6 : w >= 1300 ? 4 : w >= 1024 ? 3 : w >= 768 ? 2 : 1;
  };
  const [cols, setCols] = useState(get);
  useEffect(() => {
    const f = () => setCols(get());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return cols;
}

export function useNarrow(px: number): boolean {
  const get = () => typeof window !== 'undefined' && window.innerWidth < px;
  const [n, setN] = useState(get);
  useEffect(() => {
    const f = () => setN(get());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [px]);
  return n;
}
