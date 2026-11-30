// Small parts every screen of the Sheet layout uses: head rows, a head band, totals, link and button cells, meters.
import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Meter, PageLink, SectionHead, Tile } from '../../data.ts';
import type { AppScreenId, LayoutProps } from '../../screens.ts';
import { placeWords } from '../../data.ts';
import { Cell, GridBody, Row, blocks, parts, type RowProps, type Tone } from './grid.tsx';

export type SP = LayoutProps & { n: number };

export interface Out {
  rows: ReactElement<RowProps>[];
  /** Rows docked above the status line (the save row, the action row). Not numbered. */
  dock?: ReactNode | undefined;
}

export const GLYPH: Record<Tile['tone'], string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✗',
  off: '○',
  time: '◔',
  money: '$',
};

const TONE_OF: Record<Tile['tone'], Tone> = {
  ok: 'ok',
  info: 'ok',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'note',
  money: 'ok',
};
export const toneOf = (t: Tile['tone']): Tone => TONE_OF[t];

export const blank = (key: string) => <Row key={key} className="sh-blank" />;

/** Where a link to a screen goes, in words, for the bar. */
export const goesTo = (p: LayoutProps, s: AppScreenId): string =>
  placeWords(p.data.nav, s);

export function L({
  p,
  to,
  children,
  className,
}: {
  p: LayoutProps;
  to: AppScreenId;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <Link className={className} to={p.href(to)} tabIndex={-1}>
      {children}
    </Link>
  );
}

/** A link to a prototype screen, or an inert item when the prototype has no such page. */
export function PL({ p, item }: { p: LayoutProps; item: PageLink }) {
  if (item.screen === null)
    return (
      <span className="sh-inert" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <L p={p} to={item.screen}>
      {item.label}
    </L>
  );
}

/** A cell that holds a link to a screen. */
export function linkCell(
  p: LayoutProps,
  item: PageLink,
  c: number,
  s: number,
  key?: string | undefined,
  align?: 'r' | undefined,
): ReactElement {
  return (
    <Cell
      key={key}
      c={c}
      s={s}
      align={align}
      go={item.screen ? goesTo(p, item.screen) : undefined}
      text={item.label}
    >
      <PL p={p} item={item} />
    </Cell>
  );
}

export const titleSpan = (n: number) => (n === 2 ? 2 : Math.max(2, Math.round(n / 2)));

/** Row 1 (the breadcrumb, when there is one), the title and the lead. */
export function headRows(
  p: SP,
  o: {
    title?: string;
    lead?: string | null;
    trail?: { label: string; to: AppScreenId | null }[];
  } = {},
): ReactElement<RowProps>[] {
  const { n, data, nav } = p;
  const head = data.pages[p.screen];
  const out: ReactElement<RowProps>[] = [];
  const trail =
    o.trail ??
    nav.trail.map((c, i) => ({
      label: c.label,
      to: c.href && i < nav.trail.length - 1 ? screenOfHref(p, c.href) : null,
    }));
  if (trail.length > 1)
    out.push(
      <Row key="crumb">
        <Cell
          c={0}
          s={n}
          text={trail.map((c) => c.label).join(` ${p.ui.shell.placeSeparator} `)}
        >
          {trail.map((c, i) => (
            <span key={`${c.label}-${i}`}>
              {i > 0 ? ` ${p.ui.shell.placeSeparator} ` : ''}
              {c.to ? (
                <L p={p} to={c.to}>
                  {c.label}
                </L>
              ) : (
                <span aria-current={i === trail.length - 1 ? 'page' : undefined}>
                  {c.label}
                </span>
              )}
            </span>
          ))}
        </Cell>
      </Row>,
    );
  out.push(
    <Row key="title">
      <Cell c={0} s={titleSpan(n)} big="title" cli={head.cli}>
        <h1>{o.title ?? head.title}</h1>
      </Cell>
    </Row>,
  );
  const lead = o.lead === undefined ? head.lead : o.lead;
  if (lead)
    out.push(
      <Row key="lead">
        <Cell c={0} s={n} muted>
          <span className="sh-measure">{lead}</span>
        </Cell>
      </Row>,
    );
  return out;
}

function screenOfHref(p: LayoutProps, href: string): AppScreenId | null {
  for (const s of p.screens) if (p.href(s.id) === href) return s.id;
  return null;
}

export interface BandOpts {
  tint?: 'waiting' | 'note' | 'bg2' | undefined;
  id?: string | undefined;
  glyph?: string | undefined;
  right?: ReactNode | undefined;
  count?: string | undefined;
  fold?: 'closed' | 'open' | undefined;
  onFold?: (() => void) | undefined;
  /** Show the crsp command at the right end (default when the head has one and nothing else is at the right). */
  noCli?: boolean | undefined;
  /** Span of the band; the whole row by default. */
  from?: number | undefined;
  span?: number | undefined;
}

/** The cell of a head band: the title in capitals, the count, and at the right end the command or one link. */
export function bandCell(
  p: SP,
  head: { title: string; count?: number | null; cli?: string | null },
  o: BandOpts = {},
  key?: string | undefined,
): ReactElement {
  const cli = head.cli ?? null;
  const titleNode = (
    <span className="sh-band__t" id={o.id}>
      {o.glyph ? `${o.glyph} ` : ''}
      {head.title}
      {head.count === null || head.count === undefined ? '' : ` ${head.count}`}
    </span>
  );
  return (
    <Cell
      key={key}
      c={o.from ?? 0}
      s={o.span ?? p.n}
      className="sh-bandcell"
      fill={o.tint ?? 'bg2'}
      cli={cli}
      text={`${head.title}${head.count == null ? '' : ` ${head.count}`}`}
    >
      {o.fold && o.onFold ? (
        <button type="button" className="sh-bandbtn" tabIndex={-1} onClick={o.onFold}>
          {titleNode}
        </button>
      ) : (
        titleNode
      )}
      {o.right ? (
        <span className="sh-band__r">{o.right}</span>
      ) : cli && !o.noCli ? (
        <span className="sh-band__cli">= {cli}</span>
      ) : null}
    </Cell>
  );
}

/** A head band as a whole row. */
export function band(
  p: SP,
  key: string,
  head: { title: string; count?: number | null; cli?: string | null },
  o: BandOpts = {},
): ReactElement<RowProps> {
  return (
    <Row
      key={key}
      band
      fold={o.fold}
      onFold={o.onFold}
      count={o.count ?? (head.count != null ? String(head.count) : undefined)}
    >
      {bandCell(p, head, o)}
    </Row>
  );
}

export const bandHead = (h: SectionHead) => ({
  title: h.title,
  count: h.count,
  cli: h.cli,
});

/** The totals block: label row, value row, link row per group of tiles; a double rule closes it. */
export function totals(
  p: SP,
  key: string,
  tiles: readonly Tile[],
  o: { per?: number; small?: boolean; links?: boolean } = {},
): ReactElement<RowProps>[] {
  const { n } = p;
  const per =
    o.per ?? (n === 2 ? 2 : n <= 8 && tiles.length > 4 ? 3 : n <= 8 ? 2 : tiles.length);
  const out: ReactElement<RowProps>[] = [];
  for (let g = 0; g < tiles.length; g += per) {
    const group = tiles.slice(g, g + per);
    const slots = parts(n, Math.min(per, group.length));
    const last = g + per >= tiles.length;
    out.push(
      <Row key={`${key}-l${g}`}>
        {group.map((t, i) => (
          <Cell key={t.id} c={slots[i]![0]} s={slots[i]![1]} className="sh-tlabel">
            {t.label}
          </Cell>
        ))}
      </Row>,
      <Row key={`${key}-v${g}`} rule={last && o.links === false}>
        {group.map((t, i) => (
          <Cell
            key={t.id}
            c={slots[i]![0]}
            s={slots[i]![1]}
            align="r"
            tone={toneOf(t.tone)}
            big="value"
            className={o.small ? 'sh-small' : undefined}
            text={`${t.label}: ${t.value}${t.unit ? ` ${t.unit}` : ''}${t.note ? `. ${t.note}` : ''}`}
          >
            <span aria-hidden="true">
              {t.tone === 'time' || t.tone === 'money' ? '' : `${GLYPH[t.tone]} `}
            </span>
            {t.value}
            {t.unit ? <span className="sh-unit"> {t.unit}</span> : null}
          </Cell>
        ))}
      </Row>,
    );
    if (o.links !== false)
      out.push(
        <Row key={`${key}-k${g}`} rule={last}>
          {group.map((t, i) =>
            t.link ? (
              linkCell(p, t.link, slots[i]![0], slots[i]![1], t.id, 'r')
            ) : (
              <Cell key={t.id} c={slots[i]![0]} s={slots[i]![1]} muted align="r">
                {t.note}
              </Cell>
            ),
          )}
        </Row>,
      );
  }
  return out;
}

/** A meter in blocks, then its words. A size that is not known is `◷` and the words. */
export function MeterText({ m, width = 8 }: { m: Meter; width?: number }) {
  if (m.percent === null)
    return (
      <span className="sh-wait">
        <span aria-hidden="true">◷</span> {m.text}
      </span>
    );
  return (
    <>
      <span className="sh-blocks" aria-hidden="true">
        {blocks(m.percent, width)}
      </span>{' '}
      {m.text}
    </>
  );
}

/** A button cell: a real button with an edge. `primary` is the inverse cell. */
export function Btn({
  children,
  primary,
  danger,
  busy,
  disabled,
  onClick,
  title,
  pressed,
}: {
  children: ReactNode;
  primary?: boolean | undefined;
  danger?: boolean | undefined;
  busy?: boolean | undefined;
  disabled?: boolean | undefined;
  onClick?: (() => void) | undefined;
  title?: string | undefined;
  pressed?: boolean | undefined;
}) {
  return (
    <button
      type="button"
      className="sh-btn"
      data-primary={primary ? 'true' : undefined}
      data-danger={danger ? 'true' : undefined}
      data-busy={busy ? 'true' : undefined}
      aria-busy={busy ? 'true' : undefined}
      aria-pressed={pressed}
      disabled={disabled}
      title={title}
      tabIndex={-1}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Where a right-aligned action sits: the last `w` tracks (a phone: the whole row). */
export const endSlot = (n: number, w = 2): [number, number] =>
  n === 2 ? [0, 2] : [n - Math.min(w, n), Math.min(w, n)];

/** Rows of a side-by-side pair: the left rows and the right rows share row lines. */
export function side(
  left: ReactElement[][],
  right: ReactElement[][],
  key: string,
): ReactElement<RowProps>[] {
  const k = Math.max(left.length, right.length);
  return Array.from({ length: k }, (_, i) => (
    <Row key={`${key}-${i}`}>
      {left[i] ?? null}
      {right[i] ?? null}
    </Row>
  ));
}

/** Draws what a screen hook returned: the numbered rows, and the rows docked above the status line. */
export function Sheet({ out }: { out: Out }) {
  return (
    <>
      <div role="rowgroup" className="sh-rows">
        <GridBody rows={out.rows} />
      </div>
      {out.dock ? <div className="sh-dock">{out.dock}</div> : null}
    </>
  );
}

/** A link to a screen drawn as a button; `primary` is the inverse cell. */
export function BtnLink({
  p,
  item,
  primary,
}: {
  p: LayoutProps;
  item: PageLink;
  primary?: boolean | undefined;
}) {
  if (item.screen === null)
    return (
      <span className="sh-btn" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link
      to={p.href(item.screen)}
      className="sh-btn"
      data-primary={primary ? 'true' : undefined}
      tabIndex={-1}
    >
      {item.label}
    </Link>
  );
}
