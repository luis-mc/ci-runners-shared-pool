// Concept 07 "Monitor": the small parts. No words of their own: every word comes from the data.
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type {
  Column,
  PageLink,
  SectionHead,
  Tile,
  Timeline,
  Tone,
  TimelineMachine,
} from '../../data.ts';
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

export type Href = ConceptProps['href'];

// ------------------------------------------------------------------------------------------ hotkeys

export interface Hk {
  /** The letter, lower case, or null when the label has no free letter. */
  key: string | null;
  node: ReactNode;
}

/** Picks, for each label of a group, the first letter that no earlier label of the group took. */
export function assignKeys(labels: readonly string[]): Map<string, string> {
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const label of labels) {
    if (out.has(label)) continue;
    for (const raw of label) {
      const ch = raw.toLowerCase();
      if (ch < 'a' || ch > 'z' || used.has(ch)) continue;
      used.add(ch);
      out.set(label, ch);
      break;
    }
  }
  return out;
}

/** Marks the hotkey letter of a label: `[O]verview` (the brackets come from the style). */
export function hot(label: string, keys: Map<string, string>): Hk {
  const key = keys.get(label) ?? null;
  const i = key === null ? -1 : label.toLowerCase().indexOf(key);
  if (key === null || i < 0) return { key: null, node: label };
  return {
    key,
    node: (
      <>
        {label.slice(0, i)}
        <b className="c07-hk">{label[i]}</b>
        {label.slice(i + 1)}
      </>
    ),
  };
}

// ------------------------------------------------------------------------------------------ status

export function Lamp({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="c07-lamp" data-tone={tone}>
      <span aria-hidden="true" className="c07-lamp__g">
        {GLYPH[tone]}
      </span>{' '}
      {children}
    </span>
  );
}

/** A link to a prototype screen, or an inert item when the prototype lacks the page. */
export function Go({
  item,
  href,
  notBuilt,
}: {
  item: PageLink;
  href: Href;
  notBuilt: string;
}) {
  if (item.screen === null)
    return (
      <span className="c07-go" aria-disabled="true" title={notBuilt}>
        {item.label}
      </span>
    );
  return (
    <Link className="c07-go" to={href(item.screen satisfies ScreenId)} data-nav>
      {item.label} <span aria-hidden="true">→</span>
    </Link>
  );
}

// ------------------------------------------------------------------------------------------ frames

/** A btop-style frame: the title sits in the top border, a value sits in the same border at the right. */
export function Frame({
  id,
  n,
  head,
  title,
  count,
  value,
  tone,
  cli,
  className,
  children,
}: {
  id: string;
  n?: number;
  head?: SectionHead;
  title?: string;
  count?: number | null;
  value?: ReactNode;
  tone?: Tone | undefined;
  cli?: string | null;
  className?: string;
  children: ReactNode;
}) {
  const t = head?.title ?? title ?? '';
  const c = head ? head.count : (count ?? null);
  const cmd = cli === undefined ? (head?.cli ?? null) : cli;
  return (
    <section
      className={`c07-frame ${className ?? ''}`}
      data-tone={tone ?? 'neutral'}
      aria-labelledby={id}
    >
      <header className="c07-frame__bar">
        <h2 id={id} className="c07-frame__title">
          {n ? <sup aria-hidden="true">{n}</sup> : null}
          {t}
          {c === null || c === undefined ? null : (
            <span className="c07-frame__count">{c}</span>
          )}
        </h2>
        {value ? <span className="c07-frame__value">{value}</span> : null}
      </header>
      <div className="c07-frame__body">
        {head?.hint ? <p className="c07-dim">{head.hint}</p> : null}
        {cmd ? (
          <p className="c07-cli">
            <span aria-hidden="true">$</span> <code>{cmd}</code>
          </p>
        ) : null}
        {children}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------ meters

/** A block bar with a green to amber to red ramp; `marker` is a budget line. */
export function Meter({
  percent,
  marker,
  name,
  text,
  tall,
  good,
}: {
  percent: number | null;
  marker?: number | null | undefined;
  name: string;
  text: string;
  tall?: boolean;
  /** A high value is good: no amber or red ramp. */
  good?: boolean | undefined;
}) {
  const p = percent ?? 0;
  return (
    <span
      className="c07-meter"
      data-tall={tall ? 'true' : undefined}
      data-good={good ? 'true' : undefined}
      data-unknown={percent === null ? 'true' : undefined}
      role="meter"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={p}
      aria-valuetext={text}
      style={
        {
          '--p': `${Math.min(100, Math.max(0, p))}%`,
          '--m': marker == null ? undefined : `${marker}%`,
        } as CSSProperties
      }
    >
      <span className="c07-meter__bar" aria-hidden="true">
        <i className="c07-meter__rest" />
      </span>
      {marker == null ? null : <i className="c07-meter__mark" aria-hidden="true" />}
    </span>
  );
}

/** A labelled meter line: label, bar, text. */
export function MeterRow({
  label,
  percent,
  marker,
  text,
  tone,
  good,
}: {
  label: string;
  percent: number | null;
  marker?: number | null | undefined;
  text: string;
  tone?: Tone | undefined;
  good?: boolean | undefined;
}) {
  return (
    <div className="c07-mrow" data-tone={tone}>
      <span className="c07-mrow__label">{label}</span>
      <Meter good={good} percent={percent} marker={marker} name={label} text={text} />
      <span className="c07-mrow__text">{text}</span>
    </div>
  );
}

/** Filled and empty blocks for a count. */
export function Pips({ n, max }: { n: number; max: number }) {
  const on = Math.max(0, Math.min(max, n));
  return (
    <span className="c07-pips" aria-hidden="true">
      {'■'.repeat(on)}
      <span className="c07-pips__off">{'□'.repeat(max - on)}</span>
    </span>
  );
}

const SPARK = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

/** Jobs on the slots of one machine over the window, in block characters. Real spans, binned. */
export function spark(m: TimelineMachine, t: Timeline, bins = 36) {
  const per = t.windowMinutes / bins;
  const counts = Array.from({ length: bins }, () => 0);
  for (const slot of m.slots)
    for (const s of slot.spans) {
      const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
      for (let b = 0; b < bins; b++) {
        const from = b * per;
        if (s.start < from + per && end > from) counts[b]! += 1;
      }
    }
  const top = Math.max(1, m.slots.length);
  const nowBin = Math.round(t.nowMinute / per);
  const chars = counts.map((c) =>
    c === 0 ? '·' : SPARK[Math.min(7, Math.ceil((c / top) * 8) - 1)]!,
  );
  return { past: chars.slice(0, nowBin).join(''), ahead: chars.slice(nowBin).join('') };
}

export function Spark({ m, t }: { m: TimelineMachine; t: Timeline }) {
  const s = spark(m, t);
  return (
    <span className="c07-spark" role="img" aria-label={`${t.label}: ${m.name}`}>
      <span aria-hidden="true">{s.past}</span>
      <span aria-hidden="true" className="c07-spark__ahead">
        {s.ahead}
      </span>
    </span>
  );
}

// ------------------------------------------------------------------------------------------ tiles

export function Tiles({
  tiles,
  href,
  notBuilt,
  className,
  extra,
}: {
  tiles: readonly Tile[];
  href: Href;
  notBuilt: string;
  className?: string;
  /** Optional extra under a tile id (a bar, blocks). */
  extra?: Readonly<Record<string, ReactNode>>;
}) {
  return (
    <ul className={`c07-tiles ${className ?? ''}`}>
      {tiles.map((t) => (
        <li key={t.id} className="c07-tile" data-tone={t.tone}>
          <span className="c07-tile__label">
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </span>
          <span className="c07-tile__value">
            {t.value}
            {t.unit ? <small>{t.unit}</small> : null}
          </span>
          {extra?.[t.id] ?? null}
          {t.note ? <span className="c07-tile__note">{t.note}</span> : null}
          {t.link ? <Go item={t.link} href={href} notBuilt={notBuilt} /> : null}
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------------------------------ table

/** A real table. A phone restacks every row into a small card (the cell labels come from the headers). */
export function Tbl({
  caption,
  columns,
  rows,
  rowKey,
  rowTone,
  className,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  rowTone?: (i: number) => Tone | undefined;
  className?: string;
}) {
  return (
    <table className={`c07-tbl ${className ?? ''}`}>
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
          <tr key={rowKey(i)} data-tone={rowTone?.(i)}>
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
