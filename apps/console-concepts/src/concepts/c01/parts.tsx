// Night Shift parts: status, meter, section, table, tiles. Words come only from the page data.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type {
  Chip,
  Column,
  Meter,
  PageLink,
  SectionHead,
  Tile,
  Tone,
} from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';

export type Href = ConceptProps['href'];

export const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

/** A state: glyph, then the word. Never colour alone. */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c01-status" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

/** The read-only command that made a section, in dim text, like a shell echo. */
export function Echo({ cli }: { cli: string | null }) {
  if (!cli) return null;
  return (
    <code className="c01-echo">
      <span aria-hidden="true">❯</span> {cli}
    </code>
  );
}

export function PageLinkItem({
  item,
  href,
  kind,
}: {
  item: PageLink;
  href: Href;
  kind?: 'button' | 'link';
}) {
  const cls = kind === 'button' ? 'c01-btn c01-btn--primary' : 'c01-link';
  if (item.screen === null)
    return (
      <span className={cls} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={cls} to={href(item.screen)}>
      {item.label} <span aria-hidden="true">→</span>
    </Link>
  );
}

/** A tonal section: title, count, the command echo, a hint, then the body. No box line. */
export function Section({
  head,
  id,
  tone,
  children,
  className,
}: {
  head: SectionHead;
  id: string;
  tone?: Tone | undefined;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`c01-sec ${className ?? ''}`}
      aria-labelledby={id}
      data-tone={tone}
    >
      <header className="c01-sec__head">
        <h2 id={id}>{head.title}</h2>
        {head.count === null ? null : <span className="c01-count">{head.count}</span>}
        <Echo cli={head.cli} />
      </header>
      {head.hint ? <p className="c01-hint">{head.hint}</p> : null}
      {children}
    </section>
  );
}

/** One big quiet numeral per tile, in a strip with hairline separators. */
export function Strip({
  tiles,
  href,
  live,
}: {
  tiles: readonly Tile[];
  href: Href;
  live?: boolean;
}) {
  return (
    <dl className="c01-strip" data-n={tiles.length}>
      {tiles.map((t, i) => (
        <div key={t.id} className="c01-num" data-tone={t.tone}>
          <dt>{t.label}</dt>
          <dd className="c01-num__v">
            <strong>{t.value}</strong>
            {t.unit ? <span className="c01-num__u">{t.unit}</span> : null}
            {live && i === 0 ? (
              <span className="c01-caret" aria-hidden="true">
                ▌
              </span>
            ) : null}
          </dd>
          {t.note ? <dd className="c01-num__n">{t.note}</dd> : null}
          {t.link ? (
            <dd className="c01-num__l">
              <PageLinkItem item={t.link} href={href} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

export function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div role="group" aria-label={label} className="c01-chips">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="c01-chip"
          aria-pressed={c.current}
          title={c.cli ?? undefined}
        >
          {c.label}
          {c.count === null ? null : <span className="c01-count">{c.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented({
  label,
  options,
}: {
  label: string;
  options: readonly { id: string; label: string; current: boolean }[];
}) {
  return (
    <div role="group" aria-label={label} className="c01-seg">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.current}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A block meter: a thin track with a fill, its words always beside it. */
export function Gauge({ meter }: { meter: Meter }) {
  const v = meter.percent ?? 0;
  return (
    <div className="c01-gauge" data-hot={v >= 90 ? 'true' : 'false'}>
      <span className="c01-gauge__l">{meter.label}</span>
      <span
        className="c01-gauge__t"
        role="img"
        aria-label={`${meter.label} ${meter.text}`}
        style={{ '--v': `${Math.min(100, v)}%` } as React.CSSProperties}
      />
      <span className="c01-gauge__v">{meter.text}</span>
    </div>
  );
}

/** A real table that restacks to labelled rows on a phone. */
export function DataTable({
  caption,
  columns,
  rows,
  rowKey,
  rowTone,
  numeric,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  rowTone?: (i: number) => Tone | undefined;
  numeric?: readonly number[];
}) {
  return (
    <div className="c01-tablewrap">
      <table className="c01-table">
        <caption className="kit-sr">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c, j) => (
              <th
                key={c.id}
                scope="col"
                data-num={numeric?.includes(j) ? 'true' : undefined}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={rowKey(i)} data-row="" data-tone={rowTone?.(i)}>
              {cells.map((cell, j) =>
                j === 0 ? (
                  <th key={columns[j]?.id ?? j} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td
                    key={columns[j]?.id ?? j}
                    data-label={columns[j]?.label}
                    data-num={numeric?.includes(j) ? 'true' : undefined}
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
