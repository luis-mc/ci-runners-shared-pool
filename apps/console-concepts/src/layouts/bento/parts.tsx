// Bento: the small parts every screen uses. A tile, a number tile, a list tile, a meter, the command echo.
// No words of their own: everything a person reads comes from the data layer.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Column, Meter, PageLink, Tile as TileData, Tone } from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import { usePrefs } from '../../kit/theme.tsx';

export type Href = ConceptProps['href'];

/** Tone of a data tile or status to the tone of a fill. */
export const FILL: Record<Tone, string | undefined> = {
  ok: undefined,
  info: undefined,
  warn: 'waiting',
  problem: 'problem',
  off: undefined,
  time: undefined,
  money: undefined,
};

export const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '▹',
  warn: '◷',
  problem: '✗',
  off: '○',
  time: '▸',
  money: '$',
};

export const COLOR: Record<Tone, string> = {
  ok: 'ok',
  info: 'info',
  warn: 'waiting',
  problem: 'problem',
  off: 'mute',
  time: 'accent',
  money: 'ok',
};

/** A state: glyph and word, coloured by its role. Colour is never alone. */
export function State({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="bt-state" data-c={COLOR[tone]}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

/** The command echo: `❯ crsp job list` in the foot of a tile, with Copy on hover and focus. */
export function Echo({ cli, copy }: { cli: string | null; copy: string }) {
  const [done, setDone] = useState(false);
  if (!cli) return <span />;
  return (
    <span className="bt-echo">
      <code>
        <span className="bt-prompt" aria-hidden="true">
          ❯
        </span>{' '}
        {cli}
      </code>
      <button
        type="button"
        className="bt-copy"
        aria-live="polite"
        onClick={() => {
          void navigator.clipboard?.writeText(cli).catch(() => undefined);
          setDone(true);
          window.setTimeout(() => setDone(false), 1200);
        }}
      >
        {done ? '✓' : copy}
      </button>
    </span>
  );
}

/** A link to a prototype screen, or an inert item when the prototype has no such page. */
export function Go({
  item,
  href,
  arrow = true,
  className = 'bt-link',
}: {
  item: PageLink;
  href: Href;
  arrow?: boolean;
  className?: string;
}) {
  if (item.screen === null)
    return (
      <span className={className} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={className} to={href(item.screen)}>
      {item.label}
      {arrow ? <span aria-hidden="true"> →</span> : null}
    </Link>
  );
}

export interface TileProps {
  /** The width class: how many of the twelve columns at 1300 px. */
  w?: string | undefined;
  /** Order on the tray under 1600 px (the wireframe's reading order), and `od` for 1300 px and up. */
  o?: number | undefined;
  od?: number | string | undefined;
  /** Rows the tile spans at 1300 px and up. */
  rows?: number | undefined;
  /** The lead tile of the screen: tinted. */
  lead?: boolean | undefined;
  id?: string | undefined;
  title: string;
  /** The head glyph (a state). */
  glyph?: string | undefined;
  count?: number | string | null | undefined;
  /** A fill: `lead`, `waiting`, `problem`, `ok`, `note`. */
  fill?: string | undefined;
  /** The command echo. */
  cli?: string | null | undefined;
  copy: string;
  /** The tile's one link, in the foot. */
  foot?: ReactNode | undefined;
  /** Right side of the head (a view switch, Pause). */
  headEnd?: ReactNode | undefined;
  className?: string | undefined;
  children?: ReactNode | undefined;
  level?: 2 | 3 | undefined;
  bare?: boolean | undefined;
}

/** A tile: head (glyph, title, count), body, foot (command echo left, the one link right). */
export function Tile({
  w,
  o,
  od,
  rows,
  lead,
  id,
  title,
  glyph,
  count,
  fill,
  cli = null,
  copy,
  foot,
  headEnd,
  className,
  children,
  level = 2,
  bare,
}: TileProps) {
  const H = level === 2 ? 'h2' : 'h3';
  const hid = id ? `${id}-h` : undefined;
  return (
    <section
      className={`bt-tile${className ? ` ${className}` : ''}`}
      data-tile
      tabIndex={-1}
      data-w={w}
      data-o={o}
      data-od={od}
      data-rows={rows}
      data-fill={lead ? 'lead' : fill}
      data-bare={bare ? 'true' : undefined}
      id={id}
      aria-labelledby={hid}
    >
      <div className="bt-head">
        <H className="bt-title" id={hid}>
          {glyph ? (
            <span className="bt-glyph" aria-hidden="true">
              {glyph}
            </span>
          ) : null}
          {glyph ? ' ' : ''}
          {title}
        </H>
        {headEnd}
        {count === null || count === undefined ? null : (
          <span className="bt-count">{count}</span>
        )}
      </div>
      {children}
      {cli || foot ? (
        <div className="bt-foot">
          <Echo cli={cli} copy={copy} />
          {foot}
        </div>
      ) : null}
    </section>
  );
}

/** A number tile: the label, the numeral, the unit; the whole tile is the link. */
export function NumTile({
  tile,
  href,
  w,
  o,
  lead,
}: {
  tile: TileData;
  href: Href;
  w?: string;
  o?: number;
  lead?: boolean;
}) {
  const body = (
    <>
      <span className="bt-num__label">
        <span aria-hidden="true">{GLYPH[tile.tone]}</span> {tile.label}
      </span>
      <span className="bt-num__value">
        {tile.value}
        {tile.unit ? <small>{tile.unit}</small> : null}
      </span>
      {tile.note ? <span className="bt-num__note">{tile.note}</span> : null}
    </>
  );
  const attrs = {
    className: 'bt-tile bt-num',
    'data-tile': true,
    'data-w': w,
    'data-o': o,
    'data-fill': lead ? 'lead' : FILL[tile.tone],
  };
  if (tile.link && tile.link.screen !== null)
    return (
      <Link {...attrs} to={href(tile.link.screen)} data-link="true">
        {body}
      </Link>
    );
  return (
    <div {...attrs} tabIndex={-1}>
      {body}
    </div>
  );
}

/** Ten rounded segments (sixteen in a wide row); the number always stands beside it. */
export function Meters({ meter, wide }: { meter: Meter; wide?: boolean }) {
  const n = wide ? 16 : 10;
  const pct = meter.percent ?? 0;
  const on = Math.min(n, Math.round((pct / 100) * n));
  const role =
    meter.percent === null
      ? 'mute'
      : pct > 100
        ? 'problem'
        : pct >= 85
          ? 'waiting'
          : 'accent';
  return (
    <span className="bt-meter">
      <span className="bt-meter__label">{meter.label}</span>
      <span className="bt-segs" data-role={role} aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <i key={i} data-on={i < on ? 'true' : undefined} />
        ))}
      </span>
      <span className="bt-meter__text">{meter.text}</span>
    </span>
  );
}

export interface ListRow {
  id: string;
  cells: ReactNode[];
  fill?: string | undefined;
  after?: ReactNode;
}

/** A list tile body: a real table, rows as rounded wells, no rules. On a phone each row restacks. */
export function List({
  caption,
  columns,
  rows,
  className,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ListRow[];
  className?: string;
}) {
  return (
    <table className={`bt-list${className ? ` ${className}` : ''}`}>
      <caption className="kit-sr">{caption}</caption>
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
        {rows.map((r) => (
          <tr key={r.id} data-fill={r.fill}>
            {r.cells.map((cell, j) =>
              j === 0 ? (
                <th key={j} scope="row" data-label={columns[j]?.label}>
                  {cell}
                </th>
              ) : (
                <td key={j} data-label={columns[j]?.label}>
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

/** A group of pills (chips or a view switch): one is current. */
export function Pills({
  label,
  items,
  current,
  onPick,
}: {
  label: string;
  items: readonly { id: string; label: string; count?: number | null }[];
  current: string;
  onPick: (id: string) => void;
}) {
  return (
    <div className="bt-pills" role="group" aria-label={label}>
      {items.map((c) => (
        <button
          key={c.id}
          type="button"
          className="bt-pill"
          aria-pressed={c.id === current}
          onClick={() => onPick(c.id)}
        >
          {c.label}
          {c.count === null || c.count === undefined ? '' : ` ${c.count}`}
        </button>
      ))}
    </div>
  );
}

/** The graph style the person chose (blocks or dots) as a data attribute for the CSS. */
export function useGraphs(): string {
  return usePrefs().graphs;
}
