// Component 8: the pane. A box border with the title cut into the top border, ┤ Title 3 ├, optional actions in one
// row at the bottom, and a focus ring on the border while focus is inside. Every titled part of a page is a pane
// (UX-10, UX-51). Apps pass data and children; they never write a class or a style (UX-2, R6.8).
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { PanelTone } from './Panel';
import { ClampText } from './ShortText';

/** The pane numbers a frame can key: 1 to 9 (a layout's number keys move focus to the pane with that number). */
export type PaneNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
const SUPERSCRIPT = ['', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'] as const;

/** A folded pane: its title and one summary line; the person opens the body (component 47). */
export interface PaneFold {
  summary: string;
  /** Open on first draw; the person's own choice wins after that. */
  open?: boolean | undefined;
}

export function Pane({
  title,
  count,
  to,
  actions,
  level = 2,
  children,
  footer,
  id,
  machine,
  cli,
  number,
  fold,
  tone,
  bare = false,
  plain = false,
}: {
  title: string;
  /** The frame without a drawn title: the title names the region for a screen reader only (a page whose header already
   * says it, such as Shared services; CRSP767). */
  bare?: boolean | undefined;
  /** The content of a tab: no frame, no title and no padding; the tab names it (LOOK311, D545). The title still names the region. */
  plain?: boolean | undefined;
  /** A number shown after the title, as in ┤ Machines 3 ├. */
  count?: number | undefined;
  /** Makes the title a link (a card that opens a screen). */
  to?: string | undefined;
  /** Buttons for the pane as a whole: one row at the pane bottom, right-aligned (UX-69). */
  actions?: ReactNode | undefined;
  /** The heading level of the title: 2 for a section of a page, 3 inside a card grid. */
  level?: 2 | 3 | undefined;
  children: ReactNode;
  footer?: ReactNode | undefined;
  /** An address on the page: a link can end in `#id` (the Help cards). */
  id?: string | undefined;
  /** The title is a machine name: in the Terminal theme it is bold and coloured (CRSP300). */
  machine?: boolean | undefined;
  /** The command that reads what the pane shows, as text in the head: `crsp job list` (read only; the Command echo copies it). */
  cli?: string | undefined;
  /** The key of the pane, 1 to 9, drawn as a small raised digit before the title; the layout's number keys use it. */
  number?: PaneNumber | undefined;
  /** The body is folded to one summary line until the person opens it. */
  fold?: PaneFold | undefined;
  /** The colour of the border and the title, in every theme. The state is always also in words inside (CORE-5). */
  tone?: PanelTone | undefined;
}) {
  const [open, setOpen] = useState(fold?.open ?? false);
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <section
      id={id}
      className="ds-pane"
      aria-label={title}
      data-actions={actions ? true : undefined}
      data-tone={tone}
      data-pane={number}
      data-fold={fold ? (open ? 'open' : 'closed') : undefined}
      data-bare={bare || plain || undefined}
      data-plain={plain || undefined}
    >
      {bare || plain ? null : (
        <Heading className="ds-pane__title" data-machine={machine || undefined}>
          {number === undefined ? null : (
            <span className="ds-pane__number" aria-hidden="true">
              {SUPERSCRIPT[number]}
            </span>
          )}
          <ClampText text={title}>
            {to ? (
              <Link to={to} className="ds-link">
                {title}
              </Link>
            ) : (
              title
            )}
          </ClampText>
          {count === undefined ? null : <span className="ds-pane__count">{count}</span>}
        </Heading>
      )}
      {cli ? (
        <code className="ds-pane__cli">
          <span aria-hidden="true">❯</span> {cli}
        </code>
      ) : null}
      {fold ? (
        <details
          className="ds-details ds-pane__fold"
          open={open}
          onToggle={(e) => setOpen(e.currentTarget.open)}
        >
          <summary>{fold.summary}</summary>
          {/* #429: a closed fold draws no body; some layouts style the body so the browser kept showing it. */}
          {open ? <div className="ds-pane__body">{children}</div> : null}
        </details>
      ) : (
        <div className="ds-pane__body">{children}</div>
      )}
      {actions ? <div className="ds-pane__actions">{actions}</div> : null}
      {footer ? <div className="ds-pane__footer">{footer}</div> : null}
    </section>
  );
}
