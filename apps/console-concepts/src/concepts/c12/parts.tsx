// Small parts of the Gate Board pages. No words of their own: every word comes from the page data.
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import type {
  Block,
  Chip,
  Column,
  Meter,
  PageLink,
  SectionHead,
  Tile,
  Tone,
} from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import { blocks } from './model.ts';

export const TONE_GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '▶',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

export type Href = ConceptProps['href'];

export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c12-status" data-tone={tone}>
      <span aria-hidden="true">{TONE_GLYPH[tone]}</span> {children}
    </span>
  );
}

/** The command that prints the same thing, as a prompt line. */
export function Cli({ cli, label }: { cli: string | null; label: string }) {
  if (!cli) return null;
  return (
    <p className="c12-cli" title={label}>
      <span aria-hidden="true">$</span> <code>{cli}</code>
    </p>
  );
}

export function PageLinkItem({ item, href }: { item: PageLink; href: Href }) {
  if (item.screen === null)
    return (
      <span className="c12-link c12-link--inert" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="c12-link" to={href(item.screen)}>
      {item.label} <span aria-hidden="true">▸</span>
    </Link>
  );
}

/** A section: a heading bar with its number, title and count; the command that prints it; the body. */
export function Panel({
  head,
  id,
  n,
  cliLabel,
  tone,
  children,
  aside,
}: {
  head: SectionHead;
  id: string;
  n?: number;
  cliLabel: string;
  tone?: Tone | undefined;
  children: ReactNode;
  aside?: ReactNode | undefined;
}) {
  return (
    <section className="c12-panel" aria-labelledby={id} data-tone={tone}>
      <header className="c12-panel__head">
        <h2 id={id} className="c12-panel__title">
          {n ? (
            <span className="c12-panel__n" aria-hidden="true">
              {n}
            </span>
          ) : null}
          {head.title}
          {head.count === null ? null : (
            <span className="c12-panel__count">{head.count}</span>
          )}
        </h2>
        {aside ? <div className="c12-panel__aside">{aside}</div> : null}
      </header>
      {head.hint ? <p className="c12-panel__hint">{head.hint}</p> : null}
      <Cli cli={head.cli} label={cliLabel} />
      {children}
    </section>
  );
}

export function Tiles({ tiles, href }: { tiles: readonly Tile[]; href: Href }) {
  return (
    <dl className="c12-tiles">
      {tiles.map((t) => (
        <div key={t.id} className="c12-tile" data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{TONE_GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="c12-tile__value">
            <strong>{t.value}</strong>
            {t.unit ? <span className="c12-dim"> {t.unit}</span> : null}
          </dd>
          {t.note ? <dd className="c12-tile__note">{t.note}</dd> : null}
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

export function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div role="group" aria-label={label} className="c12-seg c12-seg--wrap">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={c.current}
          title={c.cli ?? undefined}
        >
          {c.label}
          {c.count === null ? null : <span className="c12-dim"> {c.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Bar({ meter, over }: { meter: Meter; over?: boolean }) {
  return (
    <div className="c12-bar" data-over={over ? 'true' : undefined}>
      <span className="c12-bar__label">{meter.label}</span>
      <span
        className="c12-bar__blocks"
        role="img"
        aria-label={`${meter.label} ${meter.text}`}
      >
        {blocks(meter.percent ?? 0, 16)}
      </span>
      <span className="c12-bar__text">{meter.text}</span>
    </div>
  );
}

export function DataTable({
  caption,
  columns,
  rows,
  rowKey,
  stack = true,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  stack?: boolean;
}) {
  return (
    <div className="c12-tablewrap">
      <table className="c12-table" data-stack={stack ? 'true' : undefined}>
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
                  <th
                    key={columns[j]?.id ?? j}
                    scope="row"
                    data-label={columns[j]?.label}
                  >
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
    </div>
  );
}

export function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c12-facts c12-facts--wide">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c12-dim' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <dl className="c12-tiles c12-tiles--small">
          {b.tiles.map((t) => (
            <div key={t.id} className="c12-tile" data-tone={t.tone}>
              <dt>{t.label}</dt>
              <dd className="c12-tile__value">
                <strong>{t.value}</strong>
                {t.unit ? <span className="c12-dim"> {t.unit}</span> : null}
              </dd>
              {t.note ? <dd className="c12-tile__note">{t.note}</dd> : null}
            </div>
          ))}
        </dl>
      );
    case 'table':
      return (
        <DataTable
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
    case 'choice':
      return (
        <fieldset className="c12-field">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="c12-choice">
              <input type="radio" name={b.label} defaultChecked={o.selected} />
              <span>
                {o.label}
                {o.help ? <small className="c12-dim"> {o.help}</small> : null}
              </span>
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c12-field c12-field--row">
          <span>{b.label}</span>
          <span className="c12-input">
            <input type="text" defaultValue={b.value} size={6} />
            {b.unit ? <span className="c12-dim">{b.unit}</span> : null}
          </span>
          {b.help ? <small className="c12-dim">{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="c12-choice">
          <input type="checkbox" defaultChecked={b.on} />
          <span>
            {b.label} <small className="c12-dim">{b.text}</small>
          </span>
        </label>
      );
    case 'check':
      return (
        <label className="c12-choice">
          <input type="checkbox" defaultChecked={b.checked} />
          <span>
            {b.label}
            {b.help ? <small className="c12-dim"> {b.help}</small> : null}
          </span>
        </label>
      );
    case 'button':
      return (
        <p>
          <button
            type="button"
            className="c12-btn"
            data-danger={b.danger ? 'true' : undefined}
          >
            {b.label}
          </button>
        </p>
      );
  }
}
