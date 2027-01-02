// Component 138: card lines (CRSP767, prototype `overview205.tsx`, owner 08 Dec 2026). The compact insides of an
// overview card, one inline line per fact as the review build draws them: never a small-caps label stacked over a
// value with a rule at its left (that is the fact grid of a thing's own page, component 107).
// - CountLine: the key numbers of a card on one line, number bold: `5 running · 1 failing · 1 waiting`.
// - QuietLine: one short muted sentence: `5 of 5 online, 4 of 20 slots busy.`
// - InlineFacts: named rows, the name in a column and its part (a bar, a spark, a meter, a link) beside it.
// - StateLines: rows of a state word in a left column and a link (it wraps under itself) on the right.
// - UnitBlocks: one block per thing (a machine): a head line with its state, an aside on the right (its slots), and a
//   second line of inline meters; a thin rule between blocks.
// Data in: the page passes words and parts; the layout, the gaps and the colours come from here (tokens only).
import { Fragment, type ReactNode } from 'react';

export interface CountItem {
  /** The number, drawn bold. */
  count: number | string;
  /** The words after it: `running`, `failed, last hour`. */
  word: string;
  /** Colour only when it matters, and only when the count is above zero. */
  tone?: 'warning' | 'danger' | undefined;
}

/** The key numbers of a card on one line; the words carry the meaning, never a colour alone (CORE-5). */
export function CountLine({ items }: { items: readonly CountItem[] }) {
  return (
    <p className="ds-count-line">
      {items.map((i, at) => (
        <Fragment key={i.word}>
          {at ? <span aria-hidden="true"> · </span> : null}
          <span
            className="ds-count-line__item"
            data-tone={i.tone && i.count !== 0 && i.count !== '0' ? i.tone : undefined}
          >
            <strong className="ds-count-line__n">{i.count}</strong> {i.word}
          </span>
        </Fragment>
      ))}
    </p>
  );
}

/** One short muted line of a card. */
export function QuietLine({ children }: { children: ReactNode }) {
  return <p className="ds-quiet-line">{children}</p>;
}

/** Named rows of one part each: the name in a column, the part on the same line beside it. */
export function InlineFacts({
  items,
}: {
  items: readonly { name: string; value: ReactNode }[];
}) {
  return (
    <dl className="ds-inline-facts">
      {items.map((i) => (
        <div key={i.name} className="ds-inline-facts__row">
          <dt className="ds-inline-facts__name">{i.name}</dt>
          <dd className="ds-inline-facts__value">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface StateLine {
  key: string;
  /** The state, in the left column: a Status (`▶ running`). */
  state: ReactNode;
  /** The thing, on the right: a link that wraps under itself. */
  body: ReactNode;
}

/** Rows of a state word on the left and the thing it is about on the right; no bullets, no rules. */
export function StateLines({
  label,
  items,
}: {
  label: string;
  items: readonly StateLine[];
}) {
  return (
    <ul className="ds-state-lines" aria-label={label}>
      {items.map((i) => (
        <li key={i.key} className="ds-state-lines__row">
          <span className="ds-state-lines__state">{i.state}</span>
          <span className="ds-state-lines__body">{i.body}</span>
        </li>
      ))}
    </ul>
  );
}

export interface UnitBlock {
  key: string;
  /** The first line: the name (a link) and its state. */
  head: ReactNode;
  /** On the right of the first line: the slots of a machine. */
  aside?: ReactNode | undefined;
  /** The second line, muted: inline meters (`CPU ▮▮▯▯▯ 34%  Memory …`). */
  line?: ReactNode | undefined;
}

/** One block per thing with a thin rule between blocks. */
export function UnitBlocks({
  label,
  items,
}: {
  label: string;
  items: readonly UnitBlock[];
}) {
  return (
    <ul className="ds-unit-blocks" aria-label={label}>
      {items.map((i) => (
        <li key={i.key} className="ds-unit-blocks__item">
          <span className="ds-unit-blocks__head">{i.head}</span>
          {i.aside ? <span className="ds-unit-blocks__aside">{i.aside}</span> : null}
          {i.line ? <span className="ds-unit-blocks__line">{i.line}</span> : null}
        </li>
      ))}
    </ul>
  );
}
