// Orbit parts (c14): the small pieces the eight screens share: section, tiles, table, meters, chips, links, blocks.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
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
import { blocks } from './views.tsx';

export const TONE_GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '▶',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◷',
  money: '◆',
};

export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c14-status" data-tone={tone}>
      <span aria-hidden="true">{TONE_GLYPH[tone]}</span> {children}
    </span>
  );
}

export function Cli({ cli, label }: { cli: string | null; label: string }) {
  if (!cli) return null;
  return (
    <code className="c14-cli">
      <span className="kit-sr">{label}: </span>
      <span aria-hidden="true">❯ </span>
      {cli}
    </code>
  );
}

export function Section({
  head,
  id,
  cliLabel,
  children,
  aside,
}: {
  head: SectionHead;
  id: string;
  cliLabel: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="c14-sec" aria-labelledby={id}>
      <header className="c14-sec__head">
        <h2 id={id}>
          {head.title}
          {head.count !== null ? <span className="c14-count">{head.count}</span> : null}
        </h2>
        <Cli cli={head.cli} label={cliLabel} />
        {aside}
      </header>
      {head.hint ? <p className="c14-hint">{head.hint}</p> : null}
      {children}
    </section>
  );
}

export function PageLinkItem({
  item,
  href,
  className,
}: {
  item: PageLink;
  href: ConceptProps['href'];
  className?: string;
}) {
  if (!item.screen)
    return (
      <span className={className ?? 'c14-link'} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={className ?? 'c14-link'} to={href(item.screen)}>
      {item.label} ›
    </Link>
  );
}

export function Tiles({
  tiles,
  href,
  label,
}: {
  tiles: readonly Tile[];
  href: ConceptProps['href'];
  label?: string;
}) {
  return (
    <ul className="c14-tiles" aria-label={label}>
      {tiles.map((t) => (
        <li key={t.id} className="c14-tile" data-tone={t.tone}>
          <span className="c14-tile__label">
            <span aria-hidden="true">{TONE_GLYPH[t.tone]}</span> {t.label}
          </span>
          <b className="c14-tile__value">
            {t.value}
            {t.unit ? <small>{t.unit}</small> : null}
          </b>
          {t.note ? <span className="c14-tile__note">{t.note}</span> : null}
          {t.link ? <PageLinkItem item={t.link} href={href} /> : null}
        </li>
      ))}
    </ul>
  );
}

export function Table({
  caption,
  columns,
  rows,
  rowKey,
  rowProps,
  hideCaption,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly (readonly ReactNode[])[];
  rowKey: (i: number) => string;
  rowProps?: (
    i: number,
  ) => Record<string, string | number | boolean | undefined | (() => void)>;
  hideCaption?: boolean;
}) {
  return (
    <div className="c14-tablewrap">
      <table className="c14-table c14-table--stack">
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
          {rows.map((r, i) => (
            <tr key={rowKey(i)} {...(rowProps?.(i) ?? {})}>
              {r.map((cell, k) =>
                k === 0 ? (
                  <th key={k} scope="row" data-label={columns[k]?.label}>
                    {cell}
                  </th>
                ) : (
                  <td key={k} data-label={columns[k]?.label}>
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

export function Bar({ meter }: { meter: Meter }) {
  return (
    <div
      className="c14-meter"
      data-over={meter.percent !== null && meter.percent > 85 ? 'true' : undefined}
    >
      <span className="c14-meter__label">{meter.label}</span>
      <code aria-hidden="true">{blocks(meter.percent)}</code>
      <span className="c14-meter__text">{meter.text}</span>
    </div>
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
    <div className="c14-chips" role="group" aria-label={label}>
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="c14-chip"
          aria-pressed={c.current}
          title={c.cli ? `${cliLabel}: ${c.cli}` : undefined}
        >
          {c.label}
          {c.count !== null ? <span className="c14-count">{c.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function BlockView({ b }: { b: Block }) {
  switch (b.kind) {
    case 'facts':
      return (
        <dl className="c14-facts c14-facts--wide">
          {b.rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      );
    case 'text':
      return <p className={b.muted ? 'c14-hint' : undefined}>{b.text}</p>;
    case 'tiles':
      return (
        <ul className="c14-tiles c14-tiles--small">
          {b.tiles.map((t) => (
            <li key={t.id} className="c14-tile" data-tone={t.tone}>
              <span className="c14-tile__label">{t.label}</span>
              <b className="c14-tile__value">
                {t.value}
                {t.unit ? <small>{t.unit}</small> : null}
              </b>
              {t.note ? <span className="c14-tile__note">{t.note}</span> : null}
            </li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <Table
          caption={b.caption}
          columns={b.columns}
          rowKey={(i) => `${b.caption}-${i}`}
          rows={b.rows.map((r) => [...r])}
        />
      );
    case 'choice':
      return (
        <fieldset className="c14-field">
          <legend>{b.label}</legend>
          {b.options.map((o) => (
            <label key={o.label} className="c14-check">
              <input type="radio" name={b.label} defaultChecked={o.selected} />{' '}
              <span>{o.label}</span>
              {o.help ? <small>{o.help}</small> : null}
            </label>
          ))}
        </fieldset>
      );
    case 'field':
      return (
        <label className="c14-field c14-field--line">
          <span>{b.label}</span>
          <span className="c14-input">
            <input type="text" defaultValue={b.value} inputMode="numeric" size={6} />
            {b.unit ? <span>{b.unit}</span> : null}
          </span>
          {b.help ? <small>{b.help}</small> : null}
        </label>
      );
    case 'switch':
      return (
        <label className="c14-check">
          <input type="checkbox" role="switch" defaultChecked={b.on} />{' '}
          <span>{b.label}</span>
          <small>{b.text}</small>
        </label>
      );
    case 'check':
      return (
        <label className="c14-check">
          <input type="checkbox" defaultChecked={b.checked} /> <span>{b.label}</span>
          {b.help ? <small>{b.help}</small> : null}
        </label>
      );
    case 'button':
      return (
        <p>
          <button
            type="button"
            className="c14-btn"
            data-danger={b.danger ? 'true' : undefined}
          >
            {b.label}
          </button>
        </p>
      );
  }
}
