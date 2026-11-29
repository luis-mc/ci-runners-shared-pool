// Concept 10, Mission Control: the small instruments. Lamps, segmented numerals, meters, trend lines, panels.
// No words live here: every word comes from the data (src/data.ts).
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Column, Meter, PageLink, SectionHead, Timeline, Tone } from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';

export type Href = ConceptProps['href'];

/** The glyph of a tone. A tone always travels with a word (never colour alone). */
export const TONE_GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

/** A lamp: a lit glyph, then the word. `pulse` is for a live thing only. */
export function Lamp({
  tone,
  children,
  pulse = false,
  big = false,
}: {
  tone: Tone;
  children?: ReactNode;
  pulse?: boolean;
  big?: boolean;
}) {
  return (
    <span className="c10-lamp" data-tone={tone} data-pulse={pulse} data-big={big}>
      <span className="c10-lamp__bulb" aria-hidden="true">
        {TONE_GLYPH[tone]}
      </span>
      {children === undefined ? null : <span className="c10-lamp__word">{children}</span>}
    </span>
  );
}

/** A number as a segmented display: a ghost of lit-off segments behind the value. */
export function Seg({ value, size = 'm' }: { value: string; size?: 's' | 'm' | 'l' }) {
  return (
    <span className="c10-seg" data-size={size}>
      <span className="c10-seg__ghost" aria-hidden="true">
        {value.replace(/\d/g, '8')}
      </span>
      <span className="c10-seg__value">{value}</span>
    </span>
  );
}

/** A link to a prototype screen, or an inert item when the prototype lacks the page. */
export function PageLinkItem({
  item,
  href,
  className,
}: {
  item: PageLink;
  href: Href;
  className?: string;
}) {
  if (item.screen === null)
    return (
      <span className={`c10-link ${className ?? ''}`} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={`c10-link ${className ?? ''}`} to={href(item.screen)}>
      {item.label}
    </Link>
  );
}

/** The read-only crsp command that reads the same thing, as a console line. */
export function Cli({ cli, label }: { cli: string | null; label: string }) {
  if (!cli) return null;
  return (
    <code className="c10-cli" title={label}>
      <span aria-hidden="true">❯</span> {cli}
    </code>
  );
}

/** A meter: segmented cells that fill, an optional budget tick, and the words. */
export function Gauge({
  meter,
  budget,
  tone,
}: {
  meter: Meter;
  budget?: number;
  tone?: Tone | undefined;
}) {
  const v = meter.percent;
  return (
    <div className="c10-gauge" data-tone={tone}>
      <span className="c10-gauge__label">{meter.label}</span>
      <span
        className="c10-gauge__cells"
        role="meter"
        aria-label={meter.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v ?? undefined}
        aria-valuetext={meter.text}
        style={
          {
            '--v': `${v ?? 0}%`,
            ...(budget === undefined ? {} : { '--b': `${budget}%` }),
          } as CSSProperties
        }
      >
        {budget === undefined ? null : <span className="c10-gauge__tick" />}
      </span>
      <span className="c10-gauge__text">{meter.text}</span>
    </div>
  );
}

/** Slot lamps: one bulb per slot, lit when busy. */
export function SlotBulbs({
  used,
  total,
  word,
}: {
  used: number;
  total: number;
  word: string;
}) {
  return (
    <span className="c10-slots" role="img" aria-label={word}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} data-lit={i < used} aria-hidden="true">
          {i < used ? '●' : '○'}
        </span>
      ))}
    </span>
  );
}

const BARS = '▁▂▃▄▅▆▇█';

/** The count of a kind of job per quarter hour of the chart window, read from the chart's own spans. */
export function series(t: Timeline, kinds: readonly string[], buckets = 24): number[] {
  const size = t.windowMinutes / buckets;
  const out = new Array<number>(buckets).fill(0);
  for (const m of t.machines) {
    for (const slot of [...m.slots, m.waiting]) {
      for (const s of slot.spans) {
        const end = s.end ?? (s.kind === 'running' ? t.nowMinute : t.windowMinutes);
        for (let b = 0; b < buckets; b++) {
          const mid = b * size + size / 2;
          const inMain = kinds.includes(s.state) && mid >= s.start && mid < end;
          const inWait =
            s.waitFrom !== null &&
            kinds.includes('waiting') &&
            mid >= s.waitFrom &&
            mid < s.start;
          if (inMain || inWait) out[b] = (out[b] ?? 0) + 1;
        }
      }
    }
  }
  return out;
}

/** A trend line of block characters. The part after now is dim: it is a forecast. */
export function Spark({
  values,
  nowAt,
  max,
}: {
  values: readonly number[];
  nowAt: number;
  max?: number;
}) {
  const top = Math.max(1, max ?? Math.max(...values));
  const now = Math.round((nowAt / 1) * values.length);
  return (
    <span className="c10-spark" aria-hidden="true">
      {values.map((v, i) => (
        <span key={i} data-ahead={i >= now}>
          {BARS[Math.min(7, Math.round((v / top) * 7))]}
        </span>
      ))}
    </span>
  );
}

/** A panel: a thin console frame, a title strip with the count, and the command that reads it. */
export function Panel({
  head,
  id,
  cliLabel,
  tone,
  className,
  children,
  aside,
}: {
  head: Pick<SectionHead, 'title' | 'count' | 'cli' | 'hint'>;
  id: string;
  cliLabel: string;
  tone?: Tone;
  className?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section
      className={`c10-panel ${className ?? ''}`}
      aria-labelledby={id}
      data-tone={tone}
    >
      <header className="c10-panel__head">
        <h2 id={id}>
          {head.title}
          {head.count === null ? null : (
            <span className="c10-panel__count">{head.count}</span>
          )}
        </h2>
        {aside}
        <Cli cli={head.cli} label={cliLabel} />
      </header>
      {head.hint ? <p className="c10-panel__hint">{head.hint}</p> : null}
      <div className="c10-panel__body">{children}</div>
    </section>
  );
}

/** A real table that restacks on a phone: each cell carries its column label. */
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
    <table className={`c10-table ${className ?? ''}`}>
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
          <tr key={rowKey(i)} data-row data-tone={rowTone?.(i)}>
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

/** Chips: toggle buttons with the count and, when the command line has it, the command. */
export function Chips({
  label,
  chips,
  cliLabel,
}: {
  label: string;
  chips: readonly {
    id: string;
    label: string;
    count: number | null;
    current: boolean;
    cli: string | null;
  }[];
  cliLabel: string;
}) {
  return (
    <div role="group" aria-label={label} className="c10-chips">
      {chips.map((c) => (
        <span key={c.id} className="c10-chip">
          <button type="button" aria-pressed={c.current}>
            {c.label}
            {c.count === null ? null : <b>{c.count}</b>}
          </button>
          {c.cli ? (
            <code title={cliLabel}>
              <span aria-hidden="true">❯</span> {c.cli}
            </code>
          ) : null}
        </span>
      ))}
    </div>
  );
}

/** A segmented switch (aria-pressed buttons), for the real view switches. */
export function Switch({
  label,
  options,
}: {
  label: string;
  options: readonly { id: string; label: string; current: boolean }[];
}) {
  return (
    <div role="group" aria-label={label} className="c10-switch">
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.current}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
