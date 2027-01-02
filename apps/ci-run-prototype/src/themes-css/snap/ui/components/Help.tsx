// Components 64, 66 and 117 (LOOK44, LOOK47, LOOK132): the Help page parts. Job path: the parts a job passes through, in order.
// Term help: the word itself (dotted underline) opens a short answer and a link to the same card on the Help page.
// There is no separate ? box (UX-93). Component 117: the flow of boxes, the answer fold and the lead list of the four Help tabs. Pages pass data only (UX-2, UX-54).
import { Fragment, useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { usePopoverDismiss } from './Popover';

export interface JobPathPart {
  id: string;
  /** The part's name, one or two words: Run. */
  title: string;
  /** One short line under the name: one start of a workflow. */
  line: string;
  /** The group frame the part sits in. */
  group: string;
  /** A live example of the part, from real data when there is some: octo/app. It stands in for `line` (LOOK48). */
  example?: string | undefined;
}

export interface JobPathGroup {
  id: string;
  label: string;
}

/**
 * Component 64. The parts of a job's way as numbered boxes in two framed groups (On GitHub, In your pool), left to
 * right on a wide screen and top to bottom on a phone. With `onSelect` each box is a button; a lit part has the
 * selection fill. Without it the picture is read only (the first-run Overview).
 */
export function JobPath({
  label,
  parts,
  groups,
  lit,
  onSelect,
}: {
  label: string;
  parts: readonly JobPathPart[];
  groups: readonly JobPathGroup[];
  lit?: readonly string[] | undefined;
  onSelect?: ((id: string) => void) | undefined;
}) {
  return (
    <ol className="ds-jobpath" aria-label={label} data-layout-group>
      {groups.map((g) => (
        <li key={g.id} className="ds-jobpath__group" data-group={g.id}>
          <span className="ds-jobpath__label">{g.label}</span>
          <ol className="ds-jobpath__parts">
            {parts
              .map((p, i) => ({ p, n: i + 1 }))
              .filter(({ p }) => p.group === g.id)
              .map(({ p, n }) => {
                const inner = (
                  <>
                    <span className="ds-jobpath__n" aria-hidden="true">
                      {n}
                    </span>
                    <span className="ds-jobpath__title">{p.title}</span>
                    {p.example === undefined ? (
                      <span className="ds-jobpath__line">{p.line}</span>
                    ) : (
                      <span className="ds-jobpath__line" data-example title={p.example}>
                        {p.example}
                      </span>
                    )}
                  </>
                );
                const on = lit?.includes(p.id) || undefined;
                return (
                  <li
                    key={p.id}
                    id={`box-${p.id}`}
                    className="ds-jobpath__part"
                    data-lit={on}
                  >
                    {onSelect ? (
                      <button
                        type="button"
                        className="ds-jobpath__box"
                        aria-pressed={lit ? Boolean(on) : undefined}
                        onClick={() => onSelect(p.id)}
                      >
                        {inner}
                      </button>
                    ) : (
                      <div className="ds-jobpath__box">{inner}</div>
                    )}
                  </li>
                );
              })}
          </ol>
        </li>
      ))}
    </ol>
  );
}

export const TERM_HELP_WORDS = { more: 'More about this in Help' } as const;

/**
 * Component 66 (UX-93). The term itself is the trigger: the word is a button drawn as text with a dotted underline.
 * It opens a short answer in a popover (a bottom sheet on a phone) with a link to the same card on the Help page.
 * A press, Enter and Space open it; hover shows a short tip. Escape and a press outside close it (LOOK30).
 */
export function TermHelp({
  term,
  answer,
  to,
  children,
}: {
  /** The word it explains: Slots. The popover is titled with it. */
  term: string;
  /** One or two short sentences. */
  answer: ReactNode;
  /** The Help card of the term: `/help#q-slot`. */
  to: string;
  /** The words shown as the trigger when the page says the term in other words (`Slots in use`). Default: `term`. */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { buttonRef, panelRef } = usePopoverDismiss(open, () => setOpen(false));
  return (
    <span className="ds-termhelp">
      <button
        ref={buttonRef}
        type="button"
        className="ds-termhelp__button"
        data-term-help
        title={`What does ${term} mean?`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        {children ?? term}
      </button>
      {open ? (
        <div
          ref={panelRef}
          id={id}
          className="ds-popover ds-termhelp__panel"
          role="group"
          aria-label={term}
        >
          <strong className="ds-strong">{term}</strong>
          <p className="ds-text">{answer}</p>
          <Link to={to} className="ds-link" onClick={() => setOpen(false)}>
            {TERM_HELP_WORDS.more}
          </Link>
        </div>
      ) : null}
    </span>
  );
}

export interface HelpFlowBox {
  title: string;
  text: string;
  /** The box where the job runs: the done edge. */
  end?: boolean | undefined;
  /** A box where the job may stop and wait: the needs-you edge. */
  stop?: boolean | undefined;
}

/**
 * Component 117. A short flow of boxes with an arrow between them: a title and one line in each. The last box
 * of a way that ends well is `end`; a box where a job may wait is `stop`. Boxes wrap on a phone. Read as a list.
 */
export function HelpFlow({
  label,
  boxes,
}: {
  label: string;
  boxes: readonly HelpFlowBox[];
}) {
  return (
    <div className="ds-helpflow" role="list" aria-label={label} data-layout-group>
      {boxes.map((b, i) => (
        <Fragment key={b.title}>
          {i ? (
            <span className="ds-helpflow__arrow" aria-hidden="true">
              →
            </span>
          ) : null}
          <div
            className="ds-helpflow__box"
            role="listitem"
            data-end={b.end || undefined}
            data-stop={b.stop || undefined}
          >
            <b>{b.title}</b>
            {b.text}
          </div>
        </Fragment>
      ))}
    </div>
  );
}

/** Component 117. One answer of Help as a fold (the native details look, UX-49): the question, then its content. */
export function HelpAnswer({
  question,
  open = false,
  children,
}: {
  question: string;
  open?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <details className="ds-details ds-helpanswer" open={open}>
      <summary>{question}</summary>
      {children}
    </details>
  );
}

/** Component 117. A plain list of short lines; each starts with its word in bold. Items may carry a link. */
export function HelpList({
  label,
  items,
  columns = false,
}: {
  label?: string | undefined;
  items: readonly { lead?: string | undefined; text: ReactNode }[];
  /** Fall in columns on a wide screen (the glossary). */
  columns?: boolean | undefined;
}) {
  return (
    <ul className="ds-helplist" aria-label={label} data-columns={columns || undefined}>
      {items.map((it, i) => (
        <li key={i}>
          {it.lead ? <b>{it.lead}</b> : null}
          {it.lead ? ': ' : null}
          {it.text}
        </li>
      ))}
    </ul>
  );
}

/** Component 117. A muted line under a pane's picture or list: the live line (`Right now ...`) and `Also: ...`. */
export function HelpNote({ children }: { children: ReactNode }) {
  return (
    <p className="ds-text ds-helpnote" data-tone="muted">
      {children}
    </p>
  );
}
