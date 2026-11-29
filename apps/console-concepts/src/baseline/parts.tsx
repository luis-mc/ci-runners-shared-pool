// Small plain parts of the baseline: a section head, tiles, a command line, a table, a status. They hold no words:
// every word comes from the page data (data.ts). A concept never imports this file.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Chip, Column, PageLink, SectionHead, Tile, Tone, Meter } from '../data.ts';
import type { ConceptProps, ScreenId } from '../screens.ts';

export const TONE_GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

export type Href = ConceptProps['href'];

/** A status: the glyph, then the word (never colour alone). */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span data-tone={tone}>
      <span aria-hidden="true">{TONE_GLYPH[tone]}</span> {children}
    </span>
  );
}

/** The read-only crsp command that reads the same thing, when there is one. */
export function Cli({ cli, label }: { cli: string | null; label: string }) {
  if (!cli) return null;
  return (
    <p className="cn-bl-cli">
      <span className="cn-bl-cli__label">{label}</span> <code>{cli}</code>
    </p>
  );
}

/** A link to a prototype screen, or an inert item when the prototype has no such page. */
export function PageLinkItem({ item, href }: { item: PageLink; href: Href }) {
  if (item.screen === null)
    return (
      <span className="cn-bl-nav__item" aria-disabled="true">
        {item.label}
      </span>
    );
  return <Link to={href(item.screen satisfies ScreenId)}>{item.label}</Link>;
}

/** A section: the title with its count, a hint, the command line. */
export function Section({
  head,
  id,
  cliLabel,
  children,
}: {
  head: SectionHead;
  id: string;
  cliLabel: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>
        {head.title}
        {head.count === null ? '' : ` ${head.count}`}
      </h2>
      {head.hint ? <p>{head.hint}</p> : null}
      <Cli cli={head.cli} label={cliLabel} />
      {children}
    </section>
  );
}

export function Tiles({ tiles, href }: { tiles: readonly Tile[]; href: Href }) {
  return (
    <dl className="cn-bl-tiles">
      {tiles.map((t) => (
        <div key={t.id} data-tone={t.tone}>
          <dt>{t.label}</dt>
          <dd>
            <strong>{t.value}</strong>
            {t.unit ? ` ${t.unit}` : ''}
          </dd>
          {t.note ? <dd>{t.note}</dd> : null}
          {t.link ? (
            <dd>
              <PageLinkItem item={t.link} href={href} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

export function Chips({
  label,
  chips,
  cliLabel,
}: {
  label: string;
  chips: readonly Chip[];
  cliLabel: string;
}) {
  return (
    <div role="group" aria-label={label} className="cn-bl-inline">
      {chips.map((c) => (
        <span key={c.id}>
          <button type="button" aria-pressed={c.current}>
            {c.label}
            {c.count === null ? '' : ` ${c.count}`}
          </button>
          {c.cli ? (
            <>
              {' '}
              <code title={cliLabel}>{c.cli}</code>
            </>
          ) : null}
        </span>
      ))}
    </div>
  );
}

export function Bar({ meter }: { meter: Meter }) {
  return (
    <div className="cn-bl-meter">
      <span>{meter.label}</span>
      <progress
        max={100}
        value={meter.percent ?? 0}
        aria-label={meter.label}
        aria-valuetext={meter.text}
      />
      <span>{meter.text}</span>
    </div>
  );
}

/** A real table: caption, column headers, a header cell per row. */
export function Table({
  caption,
  columns,
  rows,
  rowKey,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
}) {
  return (
    <div className="cn-bl-scroll">
      <table>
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
            <tr key={rowKey(i)}>
              {cells.map((cell, j) =>
                j === 0 ? (
                  <th key={columns[j]?.id ?? j} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={columns[j]?.id ?? j}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
