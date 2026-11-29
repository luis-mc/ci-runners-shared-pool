// Concept 09 Blocks: the block primitive (header line, body, collapsed one-liner), the block index, small parts.
// Every word comes from the props; this file holds none.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Column, Meter, PageLink, Tile, Tone } from '../../pages.ts';
import type { ConceptProps, ScreenId } from '../../screens.ts';

export const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

const RANK: Record<Tone, number> = {
  problem: 0,
  warn: 1,
  info: 2,
  ok: 3,
  off: 4,
  time: 3,
  money: 3,
};

/** The worse of several tones (problem, then warn, then the rest). */
export function worst(tones: readonly Tone[], fallback: Tone = 'ok'): Tone {
  return [...tones].sort((a, b) => RANK[a] - RANK[b])[0] ?? fallback;
}

export interface BlockDef {
  id: string;
  title: string;
  count?: number | null;
  tone: Tone;
  /** The state word of the badge (a tone always has a word and a glyph). */
  badge?: string | null;
  /** The one line shown while the block is folded. */
  summary: ReactNode;
  /** The read-only crsp command that wrote this block. */
  cli?: string | null;
  action?: ReactNode;
  body: ReactNode;
  /** Open at first. Defaults to open for a block that needs the user. */
  open?: boolean;
  /** Float to the top. Defaults to true for a block that needs the user. */
  float?: boolean;
  /** A later step: shown folded and cannot open. */
  locked?: boolean;
  stamp?: string;
}

const flags = (d: BlockDef) => d.tone === 'warn' || d.tone === 'problem';

export type Href = ConceptProps['href'];

/** A link to a prototype screen, or an inert item when the prototype has no such page. */
export function PageLinkItem({ item, href }: { item: PageLink; href: Href }) {
  if (item.screen === null)
    return (
      <span className="c09-link c09-link--inert" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="c09-link" to={href(item.screen satisfies ScreenId)}>
      {item.label} <span aria-hidden="true">→</span>
    </Link>
  );
}

/** A tone mark: the glyph, then the word. */
export function Mark({ tone, children }: { tone: Tone; children?: ReactNode }) {
  return (
    <span className="c09-mark" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span>
      {children === undefined || children === null ? null : <span>{children}</span>}
    </span>
  );
}

/** A block meter in characters: `█████░░░░░`. */
export function Cells({
  percent,
  cells = 10,
}: {
  percent: number | null;
  cells?: number;
}) {
  if (percent === null) return <span aria-hidden="true">{'·'.repeat(cells)}</span>;
  const on = Math.max(0, Math.min(cells, Math.round((percent / 100) * cells)));
  return (
    <span
      aria-hidden="true"
      className="c09-cells"
      data-hot={percent >= 90 ? 'hot' : percent >= 75 ? 'warm' : 'cool'}
    >
      <span>{'█'.repeat(on)}</span>
      <span>{'░'.repeat(cells - on)}</span>
    </span>
  );
}

export function MeterRow({ meter }: { meter: Meter }) {
  return (
    <div className="c09-meter" role="img" aria-label={`${meter.label} ${meter.text}`}>
      <span className="c09-meter__label">{meter.label}</span>
      <Cells percent={meter.percent} />
      <span className="c09-meter__text">{meter.text}</span>
    </div>
  );
}

/** Count tiles as a strip of big numerals. */
export function TileStrip({ tiles, href }: { tiles: readonly Tile[]; href: Href }) {
  return (
    <dl className="c09-tiles">
      {tiles.map((t) => (
        <div key={t.id} className="c09-tile" data-tone={t.tone}>
          <dt>
            <Mark tone={t.tone}>{t.label}</Mark>
          </dt>
          <dd className="c09-tile__value">
            <strong>{t.value}</strong>
            {t.unit ? <span className="c09-tile__unit"> {t.unit}</span> : null}
          </dd>
          {t.note ? <dd className="c09-dim">{t.note}</dd> : null}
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

/** A real table that restacks on a phone: every cell carries its column label. */
export function Table({
  caption,
  columns,
  rows,
  rowKey,
  tones,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  tones?: readonly (Tone | undefined)[];
}) {
  return (
    <table className="c09-table">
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
        {rows.map((cells, i) => (
          <tr key={rowKey(i)} data-tone={tones?.[i]}>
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

/** The command that wrote a block, in dim text, as in a terminal block. */
export function Echo({ cli, label }: { cli: string | null | undefined; label: string }) {
  if (!cli) return null;
  return (
    <p className="c09-echo" title={label}>
      <span aria-hidden="true">❯</span> <code>{cli}</code>
    </p>
  );
}

/** The blocks of a page, with the block index. Needs-you blocks float up and open; healthy ones fold. */
export function Blocks({
  defs,
  indexLabel,
  cliLabel,
}: {
  defs: readonly BlockDef[];
  indexLabel: string;
  cliLabel: string;
}) {
  const [over, setOver] = useState<Record<string, boolean>>({});
  const [here, setHere] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const ordered = useMemo(() => {
    const f = (d: BlockDef) => d.float ?? flags(d);
    return [...defs.filter(f), ...defs.filter((d) => !f(d))];
  }, [defs]);

  const isOpen = (d: BlockDef) => !d.locked && (over[d.id] ?? d.open ?? flags(d));

  const toggle = (d: BlockDef) => {
    if (d.locked) return;
    setOver((o) => ({ ...o, [d.id]: !isOpen(d) }));
  };

  const jump = useCallback((d: BlockDef) => {
    if (!d.locked) setOver((o) => ({ ...o, [d.id]: true }));
    requestAnimationFrame(() => {
      const el = document.getElementById(`c09-blk-${d.id}`);
      el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      el?.querySelector<HTMLButtonElement>('.c09-blk__toggle')?.focus({
        preventScroll: true,
      });
    });
  }, []);

  // j and k move between block headers (the key hints of the real bar).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
      if (e.key !== 'j' && e.key !== 'k') return;
      const heads = Array.from(
        root.current?.querySelectorAll<HTMLButtonElement>('.c09-blk__toggle') ?? [],
      );
      if (heads.length === 0) return;
      const at = heads.findIndex((h) => h === document.activeElement);
      const next =
        e.key === 'j'
          ? Math.min(heads.length - 1, at + 1)
          : Math.max(0, at <= 0 ? 0 : at - 1);
      heads[next]?.focus();
      heads[next]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Which block is at the top of the window: the index marks it.
  useEffect(() => {
    const onScroll = () => {
      const heads = ordered
        .map((d) => ({ d, el: document.getElementById(`c09-blk-${d.id}`) }))
        .filter((x): x is { d: BlockDef; el: HTMLElement } => x.el !== null);
      const first = heads.find((x) => x.el.getBoundingClientRect().bottom > 140);
      setHere(first ? first.d.id : null);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ordered, over]);

  return (
    <div className="c09-blocks" ref={root}>
      <div className="c09-blocks__list">
        {ordered.map((d, i) => {
          const open = isOpen(d);
          return (
            <section
              key={d.id}
              id={`c09-blk-${d.id}`}
              className="c09-blk"
              data-tone={d.tone}
              data-open={open ? 'true' : 'false'}
              data-locked={d.locked ? 'true' : undefined}
              aria-labelledby={`c09-h-${d.id}`}
            >
              <div className="c09-blk__bar">
                <h2 id={`c09-h-${d.id}`} className="c09-blk__h">
                  <button
                    type="button"
                    className="c09-blk__toggle"
                    aria-expanded={open}
                    aria-controls={`c09-b-${d.id}`}
                    aria-disabled={d.locked ? 'true' : undefined}
                    onClick={() => toggle(d)}
                  >
                    <span className="c09-blk__gutter" aria-hidden="true">
                      <span className="c09-blk__glyph">{GLYPH[d.tone]}</span>
                      <span className="c09-blk__no">{i + 1}</span>
                    </span>
                    <span className="c09-blk__chev" aria-hidden="true">
                      {d.locked ? '·' : open ? '▾' : '▸'}
                    </span>
                    <span className="c09-blk__title">{d.title}</span>
                    {d.count !== null && d.count !== undefined ? (
                      <span className="c09-blk__count">{d.count}</span>
                    ) : null}
                    {d.badge ? (
                      <span className="c09-badge" data-tone={d.tone}>
                        <span aria-hidden="true">{GLYPH[d.tone]}</span> {d.badge}
                      </span>
                    ) : null}
                    {open ? null : <span className="c09-blk__sum">{d.summary}</span>}
                  </button>
                </h2>
                {d.stamp ? <span className="c09-blk__stamp">{d.stamp}</span> : null}
                {d.action ? <div className="c09-blk__action">{d.action}</div> : null}
              </div>
              <div id={`c09-b-${d.id}`} className="c09-blk__body" hidden={!open}>
                <Echo cli={d.cli} label={cliLabel} />
                {open ? d.body : null}
              </div>
            </section>
          );
        })}
      </div>
      <nav className="c09-index" aria-label={indexLabel}>
        <ol>
          {ordered.map((d, i) => (
            <li key={d.id}>
              <button
                type="button"
                data-tone={d.tone}
                aria-current={here === d.id ? 'location' : undefined}
                onClick={() => jump(d)}
              >
                <span className="c09-index__no" aria-hidden="true">
                  {i + 1}
                </span>
                <span className="c09-index__glyph" aria-hidden="true">
                  {GLYPH[d.tone]}
                </span>
                <span className="c09-index__t">{d.title}</span>
                {d.count !== null && d.count !== undefined ? (
                  <span className="c09-index__n">{d.count}</span>
                ) : null}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}
