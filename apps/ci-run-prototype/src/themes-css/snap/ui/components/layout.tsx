// Layout primitives. Apps pass data and children; they never write a class or a style (UX-2, R6.8).
import { useState, type ReactNode } from 'react';
import { Pane } from './Pane';
import { CommandLine } from './FrameExtras';
import { LIVE_WORDS } from './Live';
import { usePopoverDismiss } from './Popover';
import { SummaryItems, type SummaryItem } from './SummaryLine';

type Gap = 'tight' | 'normal' | 'loose';
/** A Stack also has the gap between the sections of a page: 32 px, `--ds-space-6` (LOOK16, D35). */
type StackGap = Gap | 'section';

export function Stack({
  children,
  gap = 'normal',
  as: Tag = 'div',
}: {
  children: ReactNode;
  gap?: StackGap | undefined;
  as?: 'div' | 'section' | undefined;
}) {
  return (
    <Tag className="ds-stack" data-gap={gap} data-layout-group>
      {children}
    </Tag>
  );
}

/** A row that wraps. With `fixed` (LOOK314) the row never changes its arrangement: one line on a wide screen, two equal
 * columns on a phone, whatever buttons are in it (a page header's action row). */
export function Cluster({
  children,
  gap = 'normal',
  end = false,
  fixed = false,
}: {
  children: ReactNode;
  gap?: Gap | undefined;
  end?: boolean | undefined;
  fixed?: boolean | undefined;
}) {
  return (
    <div
      className="ds-cluster"
      data-gap={gap}
      data-end={end || undefined}
      data-fixed={fixed || undefined}
      data-layout-group
    >
      {children}
    </div>
  );
}

/** LOOK314: the place of an action that is there only in some states (Debug shell). The action fills it when it exists; when it
 * does not, the place stays empty at the same size, so the buttons beside it never move and the row never changes height.
 * The empty place is not drawn for a screen reader. */
export function ActionSlot({
  children,
  reserve,
}: {
  children?: ReactNode;
  /** The action's label: the empty place is as wide as a button with this label would be, in every theme. */
  reserve: string;
}) {
  return (
    <span
      className="ds-action-slot"
      data-empty={children ? undefined : ''}
      aria-hidden={children ? undefined : true}
    >
      {children ?? (
        <span className="ds-button ds-action-slot__ghost">{reserve}</span>
      )}
    </span>
  );
}

/** Component 43: a form's short fields in equal columns, as many as fit (UX-10, UX-15, UX-16). */
export function FieldGrid({ children }: { children: ReactNode }) {
  return (
    <div className="ds-field-grid" data-layout-group>
      {children}
    </div>
  );
}

export function Text({
  children,
  tone,
  mono,
}: {
  children: ReactNode;
  tone?: 'muted' | undefined;
  mono?: boolean | undefined;
}) {
  return (
    <p className="ds-text" data-tone={tone} data-mono={mono || undefined}>
      {children}
    </p>
  );
}

export function Strong({ children }: { children: ReactNode }) {
  return <strong className="ds-strong">{children}</strong>;
}

export function Code({ children }: { children: ReactNode }) {
  return <code className="ds-code">{children}</code>;
}

/** A titled part of a page: a pane (component 8). The title is a level-2 heading; a hint is a note inside the pane. */
export function Section({
  title,
  children,
  hint,
  actions,
  count,
}: {
  title: string;
  children: ReactNode;
  hint?: string | undefined;
  /** Buttons for the whole section, drawn in the pane's top border line. */
  actions?: ReactNode | undefined;
  count?: number | undefined;
}) {
  return (
    <Pane title={title} count={count} actions={actions}>
      {hint ? <Text tone="muted">{hint}</Text> : null}
      {children}
    </Pane>
  );
}

/** The live mark of a page header's title line (LOOK222): a dot and the time of the last change. The full sentence is its
 * tooltip; the accessible name starts with the visible word and time (axe label-content-name-mismatch); a press (a tap on a phone) shows it under the title line until a press outside or Escape. */
export interface PageLive {
  /** The time of the last change: "08:02". */
  at: string;
  /** The full sentence: "Live. Last change 08:02, from the runner (GitHub confirms in a few seconds)." */
  text: string;
  /** The word before the time on a wide screen; a phone shows the dot and the time only. Default `live`. */
  word?: string | undefined;
}

/** D508 (10 Dec): the top bar owns the live mark. The shell draws this one mark in the top bar's live slot on every page
 * (the time of the last live event, or paused); a page no longer draws its own (`PageHeader`'s `live` is not drawn). */
export function TopLiveMark({ live }: { live: PageLive }) {
  const [open, setOpen] = useState(false);
  const { buttonRef, panelRef } = usePopoverDismiss<HTMLButtonElement, HTMLSpanElement>(
    open,
    () => setOpen(false),
  );
  const mark = (
    <span className="ds-page-header__live">
      <button
        ref={buttonRef}
        type="button"
        className="ds-page-header__live-mark ds-header__live-chip"
        aria-label={`${live.word ?? LIVE_WORDS.live} ${live.at}. ${live.text}`}
        aria-expanded={open}
        title={live.text}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="ds-page-header__live-dot" aria-hidden="true">
          ●
        </span>{' '}
        <span className="ds-page-header__live-word" aria-hidden="true">
          {live.word ?? LIVE_WORDS.live}
        </span>{' '}
        <span aria-hidden="true">{live.at}</span>
      </button>
      {open ? (
        <span ref={panelRef} className="ds-page-header__live-text" role="status">
          {live.text}
        </span>
      ) : null}
    </span>
  );
  return mark;
}

/** LOOK222: the one control row of a page top: its segmented choices, then its filter part, then the result count at the
 * end. It wraps on a phone; a segmented choice in it is the compact size. `PageHeader` draws it under the title line; a
 * page with section tabs draws it under the tabs, for the open tab. */
export function PageControls({
  children,
  count,
}: {
  children?: ReactNode;
  /** The result count at the end ("11 runs"), when the filter part does not show it. */
  count?: string | undefined;
}) {
  return (
    <div className="ds-page-controls" data-layout-group>
      {children}
      {count ? <span className="ds-page-controls__count">{count}</span> : null}
    </div>
  );
}

/** Component 1: the headline, an optional line, and the page's one primary action. The action sits at the end of the title row, right-aligned; its optional `hint` is one muted line right-aligned under it and never widens the slot, so a page that swaps the action for another (Stop new jobs, Resume) keeps its header height (LOOK32, UX-3). With `facts` the title line also carries the page's counts (LOOK222, CRSP745). */
export function PageHeader({
  title,
  lead,
  action,
  hint,
  cli,
  facts,
  controls,
  count,
}: {
  title: string;
  lead?: string | undefined;
  /** The page's `crsp` command, shown as a prompt line where the frame shows command lines (`FrameExtras`). */
  cli?: string | undefined;
  action?: ReactNode | undefined;
  hint?: string | undefined;
  /** LOOK222 (D363): the page's counts on the title line, muted ` · ` between them; a tone only on a count that means
   * a state (waiting, failed). Replaces a summary sentence. */
  facts?: readonly SummaryItem[] | undefined;
  /** Not drawn since D508: the top bar owns the live mark (`TopLiveMark`, drawn by the shell). Kept so pages compile. */
  live?: PageLive | undefined;
  /** LOOK222: the one control row under the title: the page's segmented choices and its filter part, in that order.
   * It wraps on a phone; a segmented choice in it is the compact size. */
  controls?: ReactNode | undefined;
  /** The result count at the end of the control row ("11 runs"), when the filter part does not show it. */
  count?: string | undefined;
}) {
  const line = facts && facts.length > 0;
  return (
    <header className="ds-page-header" data-compact={controls || line ? '' : undefined}>
      <div className="ds-page-header__text">
        {line ? (
          <div className="ds-page-header__line">
            <h1 className="ds-h1">{title}</h1>
            {facts && facts.length > 0 ? (
              <p className="ds-page-header__facts">
                <SummaryItems items={facts} />
              </p>
            ) : null}
          </div>
        ) : (
          <h1 className="ds-h1">{title}</h1>
        )}
        {lead ? <p className="ds-page-header__lead">{lead}</p> : null}
        <CommandLine cli={cli} />
      </div>
      {action ? (
        <div className="ds-page-header__action">
          {action}
          {hint ? <p className="ds-page-header__hint">{hint}</p> : null}
        </div>
      ) : null}
      {controls || count ? <PageControls count={count}>{controls}</PageControls> : null}
    </header>
  );
}

/** The page body of a screen: one stack. The default is the full wide frame, from the title's left edge to the frame's right edge; `narrow` is for sign-in and other auth flows only (UX-69); `compact` is for the small window the tray opens (TRAY4): narrow, with its own gutter, because no shell frame is around it. */
export function Page({
  children,
  frame = 'wide',
}: {
  children: ReactNode;
  frame?: 'compact' | 'narrow' | 'wide' | undefined;
}) {
  return (
    <div className="ds-page" data-frame={frame} data-layout-group>
      {children}
    </div>
  );
}

/** A plain list of short lines. */
export function BulletList({
  items,
  label,
}: {
  items: readonly ReactNode[];
  label?: string;
}) {
  return (
    <ul className="ds-list" aria-label={label}>
      {items.map((i, n) => (
        <li key={typeof i === 'string' ? i : n}>{i}</li>
      ))}
    </ul>
  );
}
