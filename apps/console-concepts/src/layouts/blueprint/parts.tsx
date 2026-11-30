// Blueprint: the small drawing parts. A detail (the one section pattern), a dimension line, a callout, a state mark,
// a table. They hold no words: every word comes from the data and `ui`.
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Chip, Column, Meter, PageLink, Tile, Tone } from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';

export type Href = ConceptProps['href'];

export const GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '▶',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

const TONE_ROLE: Record<Tone, string> = {
  ok: 'ok',
  info: 'info',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'info',
  money: 'ok',
};

/** A state: the glyph, then the word. Colour is never alone. */
export function St({
  tone,
  glyph,
  children,
}: {
  tone: Tone;
  glyph?: string;
  children: ReactNode;
}) {
  return (
    <span className="bp-st" data-tone={TONE_ROLE[tone]}>
      <span aria-hidden="true">{glyph ?? GLYPH[tone]}</span> {children}
    </span>
  );
}

/** A link to a prototype screen, or an inert dashed item where the prototype has no such page. */
export function Go({
  item,
  href,
  className,
}: {
  item: PageLink;
  href: Href;
  className?: string | undefined;
}) {
  if (item.screen === null)
    return (
      <span className={`bp-inert ${className ?? ''}`} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={`bp-link ${className ?? ''}`} to={href(item.screen)}>
      {item.label}
    </Link>
  );
}

/** The command of a section: a dashed chip with the prompt; the label is for assistive tech. */
export function Cli({ cli, label }: { cli: string | null | undefined; label: string }) {
  if (!cli) return null;
  return (
    <span className="bp-cli">
      <span aria-hidden="true">❯</span> <code aria-label={`${label}: ${cli}`}>{cli}</code>
    </span>
  );
}

/**
 * A detail: the one section pattern. The number circle comes from a CSS counter (decoration), then a leader line, the
 * title as a real heading, the leader to the count, the command, and what the section puts at the right (`aside`).
 */
export function Detail({
  id,
  title,
  count,
  cli,
  cliLabel,
  state,
  aside,
  level = 2,
  className,
  children,
}: {
  id: string;
  title: string;
  count?: number | string | null;
  cli?: string | null;
  cliLabel: string;
  state?: { tone: Tone; glyph: string; word: string } | null;
  aside?: ReactNode;
  level?: 2 | 3;
  className?: string | undefined;
  children: ReactNode;
}) {
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <section
      className={`bp-detail ${className ?? ''}`}
      aria-labelledby={id}
      data-state={state ? TONE_ROLE[state.tone] : undefined}
      data-level={level}
    >
      <div className="bp-dhead">
        <H id={id} className="bp-dtitle">
          {title}
        </H>
        {state ? (
          <span className="bp-dstate" data-tone={TONE_ROLE[state.tone]}>
            <span aria-hidden="true">{state.glyph}</span> {state.word}
          </span>
        ) : null}
        <span className="bp-leader" aria-hidden="true" />
        {count === null || count === undefined ? null : (
          <span className="bp-dcount">{count}</span>
        )}
        <Cli cli={cli} label={cliLabel} />
        {aside ? <span className="bp-daside">{aside}</span> : null}
      </div>
      <div className="bp-dbody">{children}</div>
    </section>
  );
}

/**
 * A dimension line: end ticks, a thick part for the value ending in an arrow head, a thin part for the rest, and the
 * budget as a dash-dot tick. `percent` is the value of a whole; the words are written by the caller at the right.
 */
export function Dim({
  percent,
  budget,
  over,
  label,
  text,
  className,
}: {
  percent: number | null;
  budget?: number | null | undefined;
  over?: boolean | undefined;
  label?: string;
  text?: string;
  className?: string;
}) {
  const v = Math.max(0, Math.min(100, percent ?? 0));
  const style = {
    '--v': `${v}%`,
    ...(budget === null || budget === undefined ? {} : { '--b': `${budget}%` }),
  } as CSSProperties;
  return (
    <span
      className={`bp-dim ${className ?? ''}`}
      data-over={over ? 'true' : undefined}
      data-unknown={percent === null ? 'true' : undefined}
      role={label ? 'img' : undefined}
      aria-label={label ? `${label}: ${text ?? ''}` : undefined}
      aria-hidden={label ? undefined : true}
      style={style}
    >
      <span className="bp-dim__tick" />
      <span className="bp-dim__line">
        <span className="bp-dim__thick" />
        {budget === null || budget === undefined ? null : (
          <span className="bp-dim__budget" />
        )}
      </span>
      <span className="bp-dim__tick" />
    </span>
  );
}

/** A meter drawn as a dimension line, its label at the left and its words at the right. */
export function Meas({
  meter,
  budget,
  over,
  budgetText,
}: {
  meter: Meter;
  budget?: number | null | undefined;
  over?: boolean | undefined;
  budgetText?: string | undefined;
}) {
  return (
    <div className="bp-meas">
      <span className="bp-meas__l">{meter.label}</span>
      <Dim
        percent={meter.percent}
        budget={budget}
        over={over}
        label={meter.label}
        text={meter.text}
      />
      <span className="bp-meas__n">{meter.text}</span>
      {budgetText ? <span className="bp-meas__b">{budgetText}</span> : null}
    </div>
  );
}

/** One callout of the dimension strip: label, number, and a line the width of the cell. The whole callout is the link. */
export function Callouts({ tiles, href }: { tiles: readonly Tile[]; href: Href }) {
  return (
    <ul className="bp-callouts">
      {tiles.map((t) => {
        const body = (
          <>
            <span className="bp-callout__l">{t.label}</span>
            <span className="bp-callout__n">
              <strong key={t.value}>{t.value}</strong>
              {t.unit ? <span className="bp-callout__u"> {t.unit}</span> : null}
            </span>
            {t.note ? <span className="bp-callout__note">{t.note}</span> : null}
            <span className="bp-callout__dim" key={`d-${t.value}`} aria-hidden="true">
              <i />
              <b />
              <i />
            </span>
          </>
        );
        return (
          <li key={t.id} className="bp-callout" data-tone={TONE_ROLE[t.tone]}>
            {t.link && t.link.screen ? (
              <Link to={href(t.link.screen)} title={t.link.label}>
                {body}
              </Link>
            ) : (
              <div title={t.link?.label}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Chips: filter toggles. Dashed at rest, solid and filled when on; the command is the title. */
export function Chips({ label, chips }: { label: string; chips: readonly Chip[] }) {
  return (
    <div role="group" aria-label={label} className="bp-chips">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="bp-chip"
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

/** A segmented switch of two or three cells. */
export function Seg({
  label,
  options,
  onPick,
}: {
  label: string;
  options: readonly { id: string; label: string; current: boolean }[];
  onPick?: (id: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="bp-seg">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className="bp-seg__b"
          aria-pressed={o.current}
          onClick={() => onPick?.(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A real table: caption, headers, a header cell per row. Restacks on a phone (see the CSS). */
export function Table({
  caption,
  columns,
  rows,
  rowKey,
  rowProps,
  labelled,
  className,
  itemMarks,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly ReactNode[][];
  rowKey: (i: number) => string;
  rowProps?: (i: number) => { 'data-tone'?: string | undefined };
  /** Column ids whose name shows before the value on a phone. */
  labelled?: readonly string[];
  className?: string | undefined;
  /** A parts-list mark `(1)` before each row. */
  itemMarks?: boolean;
}) {
  return (
    <table className={`bp-table ${className ?? ''}`}>
      <caption className="bp-sr">{caption}</caption>
      <thead>
        <tr>
          {itemMarks ? <th scope="col" className="bp-mark-h" /> : null}
          {columns.map((c) => (
            <th key={c.id} scope="col" data-col={c.id}>
              <span className={c.id.startsWith('~') ? 'bp-sr' : undefined}>
                {c.label}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((cells, i) => (
          <tr key={rowKey(i)} {...(rowProps?.(i) ?? {})}>
            {itemMarks ? (
              <td className="bp-mark" aria-hidden="true">
                ({i + 1})
              </td>
            ) : null}
            {cells.map((cell, j) => {
              const col = columns[j];
              const lab = col && labelled?.includes(col.id) ? col.label : undefined;
              return j === 0 ? (
                <th key={col?.id ?? j} scope="row" data-col={col?.id}>
                  {cell}
                </th>
              ) : (
                <td key={col?.id ?? j} data-col={col?.id} data-label={lab}>
                  {cell}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The state of a machine as a word and glyph. */
export function machineTone(state: string): Tone {
  return state === 'offline' ? 'off' : state === 'drained' ? 'warn' : 'ok';
}
