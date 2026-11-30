// Zen primitives: the quiet line (a fold), leader lines, line meters, a line of pairs, a list as real table, the
// command echo, the page head. No word lives here: every word comes from the data and ui the caller passes.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import type { Meter as MeterData, PageLink, Tile, Tone } from '../../data.ts';
import { usePrefs } from '../../kit/theme.tsx';
import type { LayoutProps } from '../../screens.ts';

export const DOTS = '·'.repeat(160);

// ---------------------------------------------------------------------------------------------- remembered state

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage can be blocked: the page works without it */
  }
};

/** A flag that is remembered under `key` when there is one. */
export function useFlag(
  key: string | null,
  initial: boolean,
): [boolean, (v: boolean) => void] {
  const [v, setV] = useState<boolean>(() => {
    if (!key) return initial;
    const s = read(key);
    return s === null ? initial : s === '1';
  });
  const set = useCallback(
    (next: boolean) => {
      setV(next);
      if (key) write(key, next ? '1' : '0');
    },
    [key],
  );
  return [v, set];
}

/** A text choice that is remembered under `key`. */
export function useChoice<T extends string>(
  key: string,
  initial: T,
  allowed: readonly T[],
): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    const s = read(key) as T | null;
    return s && allowed.includes(s) ? s : initial;
  });
  return [
    v,
    (next) => {
      setV(next);
      write(key, next);
    },
  ];
}

// ---------------------------------------------------------------------------------------------- See all

/** True while "See all" is on for the screen: every section is open and the attention filter is lifted. */
export const SeeAllContext = createContext(false);

// ---------------------------------------------------------------------------------------------- glyphs

export const GLYPH = {
  running: '▸',
  starting: '▹',
  waiting: '◷',
  reserved: '◆',
  problem: '✗',
  lost: '?',
  cancelled: '⊘',
  done: '✓',
  note: '◇',
  drained: '◌',
  offline: '○',
  empty: '·',
} as const;

export type Tint = 'waiting' | 'problem' | undefined;

export const TONE_GLYPH: Record<Tone, string> = {
  ok: GLYPH.running,
  info: GLYPH.starting,
  warn: GLYPH.waiting,
  problem: GLYPH.problem,
  off: GLYPH.offline,
  time: '',
  money: '',
};

export const tintOfTone = (t: Tone): Tint =>
  t === 'warn' ? 'waiting' : t === 'problem' ? 'problem' : undefined;

// ---------------------------------------------------------------------------------------------- the quiet line

export interface FoldProps {
  /** Element id; also what the page index and the key `zen:open` event address. */
  id: string;
  glyph?: string;
  /** The colour of the glyph: only needs-you (`waiting`) and trouble (`problem`) take colour. */
  tint?: Tint;
  title: ReactNode;
  /** The count at the right of the line, or a short value. */
  count?: ReactNode;
  /** Opens at the start when true (a section that needs attention). */
  open?: boolean;
  /** The hairline beside open content takes this colour; otherwise it is the divider. */
  hair?: Tint;
  /** Remember the open state under this key. */
  remember?: string;
  level?: 2 | 3;
  children: ReactNode;
}

/**
 * A section in its two forms. Quiet: one line, 44 px: glyph, title, leader dots, count, `›`. Open: the same line with
 * `⌄` and its content under it, indented, beside a hairline. A page never folds a section by itself.
 */
export function Fold({
  id,
  glyph = GLYPH.empty,
  tint,
  title,
  count,
  open = false,
  hair,
  remember,
  level = 2,
  children,
}: FoldProps) {
  const all = useContext(SeeAllContext);
  const key = remember ? `zen.open.${remember}.${id}` : null;
  const [own, setOwn] = useFlag(key, open);
  const shown = all || own;
  const Heading = level === 2 ? 'h2' : 'h3';
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== id) return;
      setOwn(true);
      requestAnimationFrame(() =>
        document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'auto' }),
      );
    };
    window.addEventListener('zen:open', on);
    return () => window.removeEventListener('zen:open', on);
  }, [id, setOwn]);
  return (
    <section
      className="zl"
      id={id}
      data-open={shown ? 'true' : 'false'}
      data-level={level}
    >
      <Heading className="zl-h">
        <button
          type="button"
          className="zl-line"
          data-zen-line=""
          aria-expanded={shown}
          aria-controls={`${id}-body`}
          onClick={() => setOwn(!own)}
        >
          <span className="zl-g" data-tint={tint} aria-hidden="true">
            {glyph}
          </span>
          <span className="zl-t">{title}</span>
          <span className="zl-dots" aria-hidden="true">
            {DOTS}
          </span>
          {count === undefined || count === null ? null : (
            <span className="zl-n">{count}</span>
          )}
          <span className="zl-m" aria-hidden="true">
            {shown ? '⌄' : '›'}
          </span>
        </button>
      </Heading>
      {shown ? (
        <div className="zl-body" id={`${id}-body`} data-hair={hair}>
          <div className="zl-inner">{children}</div>
        </div>
      ) : null}
    </section>
  );
}

/** Ask a section to open (the page index uses it). */
export const openSection = (id: string) =>
  window.dispatchEvent(new CustomEvent<string>('zen:open', { detail: id }));

// ---------------------------------------------------------------------------------------------- small parts

/** A fact: label, leader dots, value. */
export function Leader({ label, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="zf">
      <dt>{label}</dt>
      <span className="zl-dots" aria-hidden="true">
        {DOTS}
      </span>
      <dd>{value}</dd>
    </div>
  );
}

export function Facts({ rows }: { rows: readonly (readonly [string, string])[] }) {
  return (
    <dl className="zfacts">
      {rows.map(([k, v]) => (
        <Leader key={k} label={k} value={v} />
      ))}
    </dl>
  );
}

/** A link to a prototype screen, or an inert word when the prototype has no such page. */
export function Go({
  item,
  href,
  query,
}: {
  item: PageLink;
  href: LayoutProps['href'];
  query?: string;
}) {
  if (item.screen === null)
    return (
      <span className="zgo" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="zgo" to={`${href(item.screen)}${query ?? ''}`}>
      {item.label} <span aria-hidden="true">›</span>
    </Link>
  );
}

/** The command echo at the end of an open section: the read-only crsp command, with a copy button on hover. */
export function Echo({ cli, copy }: { cli: string | null | undefined; copy: string }) {
  if (!cli) return null;
  return (
    <p className="zecho">
      <span aria-hidden="true">❯</span> <code>{cli}</code>
      <button
        type="button"
        className="ztext zecho__copy"
        onClick={() => void navigator.clipboard?.writeText(cli).catch(() => undefined)}
      >
        {copy}
      </button>
    </p>
  );
}

/** A line of pairs: label, numeral, each a link when it has a page. A pair that needs attention takes its glyph. */
export function Pairs({
  tiles,
  href,
}: {
  tiles: readonly Tile[];
  href: LayoutProps['href'];
}) {
  return (
    <ul className="zpairs">
      {tiles.map((t) => {
        const tint = tintOfTone(t.tone);
        const g = TONE_GLYPH[t.tone];
        const inner = (
          <>
            {g ? (
              <span className="zpairs__g" data-tint={tint} aria-hidden="true">
                {g}{' '}
              </span>
            ) : null}
            <span className="zpairs__l" data-tint={tint}>
              {t.label}
            </span>{' '}
            <b data-tint={tint}>{t.value}</b>
            {t.unit ? ` ${t.unit}` : ''}
            {t.note ? <span className="zpairs__note"> {t.note}</span> : null}
          </>
        );
        return (
          <li key={t.id}>
            {t.link && t.link.screen ? (
              <Link to={href(t.link.screen)}>{inner}</Link>
            ) : (
              inner
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** A line of plain pairs from `[label, value]`. */
export function PairsLine({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <ul className="zpairs">
      {items.map(([k, v]) => (
        <li key={k}>
          <span className="zpairs__l">{k}</span> <b>{v}</b>
        </li>
      ))}
    </ul>
  );
}

/** A line meter: `━` for the filled part, `╌` for the rest (`●` and `·` when Graphs is Dots). The numbers follow. */
export function LineMeter({
  meter,
  tone,
  length = 10,
  label,
}: {
  meter: MeterData;
  /** `waiting` at or near the budget, `problem` over it. */
  tone?: Tint;
  length?: number;
  label?: boolean;
}) {
  const { graphs } = usePrefs();
  const full = graphs === 'dotted' ? '●' : '━';
  const rest = graphs === 'dotted' ? '·' : '╌';
  const n =
    meter.percent === null
      ? 0
      : Math.round((Math.min(100, meter.percent) / 100) * length);
  return (
    <span className="zm">
      {label === false ? null : <span className="zm__l">{meter.label}</span>}
      <span className="zm__b" data-tint={tone} aria-hidden="true">
        <span className="zm__f" style={{ '--n': n } as React.CSSProperties}>
          {full.repeat(n)}
        </span>
        {rest.repeat(length - n)}
      </span>
      <span className="zm__t">{meter.text}</span>
    </span>
  );
}

/** The tone of a load meter against its budget: near it waits, over it is a problem. */
export function budgetTint(percent: number | null, budget: number): Tint {
  if (percent === null) return undefined;
  if (percent > budget) return 'problem';
  if (percent >= budget - 5) return 'waiting';
  return undefined;
}

// ---------------------------------------------------------------------------------------------- lists

export interface ListColumn<T> {
  id: string;
  label: string;
  cell: (row: T) => ReactNode;
  /** Right-aligned or hidden on a phone, by CSS. */
  className?: string;
}

/** A list: aligned columns with no rules, a real `table`. More than `limit` rows: the first rows, then See all. */
export function List<T>({
  caption,
  columns,
  rows,
  rowKey,
  rowTint,
  limit = 8,
  seeAll,
}: {
  caption: string;
  columns: readonly ListColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  /** The row needs you: a 2 px bar at its left edge. */
  rowTint?: (row: T) => Tint;
  limit?: number;
  seeAll: string;
}) {
  const [more, setMore] = useState(false);
  const all = useContext(SeeAllContext);
  const shown = more || all ? rows : rows.slice(0, limit);
  return (
    <>
      <table className="zt">
        <caption className="zsr">{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.id} scope="col" className={c.className}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={rowKey(r)} data-tint={rowTint?.(r)}>
              {columns.map((c) => (
                <td key={c.id} className={c.className}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length < rows.length ? (
        <p className="zmore">
          <button type="button" className="ztext" onClick={() => setMore(true)}>
            {seeAll} <span aria-hidden="true">›</span>
          </button>
        </p>
      ) : null}
    </>
  );
}

/** `+ n ✓ See all`: the rows the attention filter folded. */
export function Folded({
  n,
  seeAll,
  onSeeAll,
}: {
  n: number;
  seeAll: string;
  onSeeAll: () => void;
}) {
  if (n <= 0) return null;
  return (
    <p className="zfolded">
      <span>
        + {n} <span aria-hidden="true">{GLYPH.done}</span>
      </span>
      <button type="button" className="ztext" onClick={onSeeAll}>
        {seeAll} <span aria-hidden="true">›</span>
      </button>
    </p>
  );
}

// ---------------------------------------------------------------------------------------------- page head

/**
 * The title block: the title at 32 px, the lead under it, the actions at the right end of the title line. When a
 * screen offers See all, the word is one of the actions and the choice is remembered per screen.
 */
export function PageHead({
  title,
  lead,
  actions,
  lede,
}: {
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
  /** The lead is a sentence of the page (20 px), not a hint. */
  lede?: boolean;
}) {
  return (
    <header className="zhead">
      <div className="zhead__row">
        <h1 id="screen" tabIndex={-1} className="zhead__title">
          {title}
        </h1>
        {actions ? <div className="zhead__actions">{actions}</div> : null}
      </div>
      {lead ? <p className={lede ? 'zhead__lede' : 'zhead__lead'}>{lead}</p> : null}
    </header>
  );
}

/** See all for a screen, remembered per screen. */
export function useSeeAll(screen: string): [boolean, () => void] {
  const [all, set] = useFlag(`zen.seeall.${screen}`, false);
  return [all, () => set(!all)];
}

/** The button of See all, for the title line. */
export function SeeAllButton({
  on,
  toggle,
  word,
}: {
  on: boolean;
  toggle: () => void;
  word: string;
}) {
  return (
    <button type="button" className="ztext" aria-pressed={on} onClick={toggle}>
      {word}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- page index

export interface IndexItem {
  id: string;
  title: string;
  glyph?: string;
}

/** The section titles in the right margin (1300 px and up): the section in view is `text`. */
export function PageIndex({
  items,
  label,
}: {
  items: readonly IndexItem[];
  label: string;
}) {
  const [current, setCurrent] = useState(items[0]?.id ?? '');
  useEffect(() => {
    const onScroll = () => {
      let at = items[0]?.id ?? '';
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top < 160) at = it.id;
      }
      setCurrent(at);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [items]);
  return (
    <aside className="zindex" aria-label={label}>
      <ol>
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              data-here={it.id === current}
              onClick={(e) => {
                e.preventDefault();
                openSection(it.id);
                document.getElementById(it.id)?.scrollIntoView({ block: 'start' });
              }}
            >
              {it.glyph ? <span aria-hidden="true">{it.glyph} </span> : null}
              {it.title}
            </a>
          </li>
        ))}
      </ol>
    </aside>
  );
}

/** A break-out: the shared parts and wide lists leave the column and take the width of the window's table. */
export function BreakOut({ children }: { children: ReactNode }) {
  return <div className="zbo">{children}</div>;
}
