// Concept 13: the small parts the screens share: a plate (section), annunciator tiles, a table that restacks,
// a block meter, chips, the command tape. No words of their own.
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
import { TONE_GLYPH } from './model.ts';

export type Href = ConceptProps['href'];

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c13-tag" data-tone={tone}>
      <span aria-hidden="true">{TONE_GLYPH[tone]}</span> {children}
    </span>
  );
}

export function Cli({ cli, label }: { cli: string | null; label: string }) {
  if (!cli) return null;
  return (
    <p className="c13-tape">
      <span className="kit-sr">{label}</span>
      <span aria-hidden="true">❯</span> <code>{cli}</code>
    </p>
  );
}

export function LinkItem({ item, href }: { item: PageLink; href: Href }) {
  if (item.screen === null)
    return (
      <span className="c13-link" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="c13-link" to={href(item.screen)}>
      {item.label} <span aria-hidden="true">›</span>
    </Link>
  );
}

/** A plate: an engraved title with its count, the command that reads it, then the body. */
export function Plate({
  head,
  id,
  cliLabel,
  children,
  tone,
}: {
  head: SectionHead;
  id: string;
  cliLabel: string;
  children: ReactNode;
  tone?: Tone | undefined;
}) {
  return (
    <section className="c13-plate" aria-labelledby={id} data-tone={tone}>
      <h2 id={id} className="c13-plate__title">
        <span aria-hidden="true">▤</span> {head.title}
        {head.count === null ? null : <span className="c13-rail__n">{head.count}</span>}
      </h2>
      {head.hint ? <p className="c13-plate__hint">{head.hint}</p> : null}
      <Cli cli={head.cli} label={cliLabel} />
      {children}
    </section>
  );
}

/** Count tiles as a strip of annunciator lamps. */
export function Tiles({
  tiles,
  href,
  size,
}: {
  tiles: readonly Tile[];
  href: Href;
  size?: 'small';
}) {
  return (
    <dl className="c13-tiles" data-size={size}>
      {tiles.map((t) => (
        <div key={t.id} className="c13-tile" data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{TONE_GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="c13-tile__v">
            <strong>{t.value}</strong>
            {t.unit ? <span className="c13-tile__u"> {t.unit}</span> : null}
          </dd>
          {t.note ? <dd className="c13-tile__n">{t.note}</dd> : null}
          {t.link ? (
            <dd>
              <LinkItem item={t.link} href={href} />
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}

export function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div role="group" aria-label={label} className="c13-seg c13-seg--wrap">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="c13-seg__btn"
          aria-pressed={c.current}
          title={c.cli ?? undefined}
        >
          {c.label}
          {c.count === null ? '' : ` ${c.count}`}
        </button>
      ))}
    </div>
  );
}

export function Bar({ meter }: { meter: Meter }) {
  return (
    <div className="c13-meter">
      <span className="c13-meter__k">{meter.label}</span>
      <span
        className="c13-bar"
        role="progressbar"
        aria-label={meter.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={meter.percent ?? 0}
        aria-valuetext={meter.text}
        style={{ '--p': `${meter.percent ?? 0}%` } as React.CSSProperties}
      />
      <span className="c13-meter__v">{meter.text}</span>
    </div>
  );
}

/** A real table that restacks on a phone: every cell carries its column name. */
export function DataTable({
  caption,
  columns,
  rows,
  rowKey,
  hideCaption,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  hideCaption?: boolean;
}) {
  return (
    <table className="c13-table">
      <caption className={hideCaption ? 'kit-sr' : undefined}>{caption}</caption>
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
                <th key={columns[j]?.id ?? j} scope="row" data-label={columns[j]?.label}>
                  {cell}
                </th>
              ) : (
                <td key={columns[j]?.id ?? j} data-label={columns[j]?.label}>
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
