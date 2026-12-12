// Component 7: buttons. One look per kind. A button that starts work is not pressable while it runs and says
// so (UX-13). A blocked action says why next to it (UX-38). Never a plain link as an action (UX-8).
import { useContext, useId, type ReactNode } from 'react';
import { FormOwnerContext } from './ActionBar';
import { Link } from 'react-router-dom';

export type ButtonKind = 'primary' | 'default' | 'stop' | 'danger';

export interface ButtonProps {
  children: ReactNode;
  onPress?: (() => void) | undefined;
  kind?: ButtonKind | undefined;
  /** The request is open: the button locks and shows `busyLabel`. */
  busy?: boolean | undefined;
  busyLabel?: string | undefined;
  /** Why the button is disabled (UX-38). Shown beside the button. */
  reason?: string | undefined;
  disabled?: boolean | undefined;
  submit?: boolean | undefined;
  title?: string | undefined;
  /** What part this is in a shared flow (stop, back, other, or primary for the wizard's own primary drawn as a default button); read by the wizard harness. */
  part?: 'stop' | 'back' | 'pause' | 'other' | 'primary' | undefined;
  /** The reason is the one line that says what the page waits for (UX-38). */
  reasonIsWait?: boolean | undefined;
  /** The reason is read out (aria-describedby) but not drawn: a steady disabled state such as "Nothing has changed yet.". */
  reasonQuiet?: boolean | undefined;
  /** The id of a line on the page that says what the button waits for (a busy button points at it). */
  describedBy?: string | undefined;
  /** This button shows or hides the region `controls` (a disclosure button): sets aria-expanded and aria-controls. */
  expanded?: boolean | undefined;
  controls?: string | undefined;
  /** A toggle button: sets aria-pressed (the timeline's Auto, UX-98). */
  pressed?: boolean | undefined;
}

export function Button({
  children,
  onPress,
  kind = 'default',
  busy = false,
  busyLabel,
  reason,
  disabled = false,
  submit = false,
  title,
  part,
  reasonIsWait = false,
  reasonQuiet = false,
  describedBy,
  expanded,
  controls,
  pressed,
}: ButtonProps) {
  const reasonId = useId();
  const formOwner = useContext(FormOwnerContext);
  const locked = disabled || busy;
  const showReason = Boolean(reason) && disabled && !busy;
  return (
    <span className="ds-button-wrap">
      <button
        type={submit ? 'submit' : 'button'}
        form={submit ? formOwner : undefined}
        className="ds-button"
        data-kind={kind}
        data-primary={kind === 'primary' || undefined}
        data-busy={busy || undefined}
        disabled={locked}
        aria-busy={busy || undefined}
        aria-describedby={showReason ? reasonId : describedBy}
        aria-expanded={expanded}
        aria-controls={controls}
        aria-pressed={pressed}
        title={title}
        data-part={part}
        onClick={onPress}
      >
        {busy ? (busyLabel ?? 'Working') : children}
      </button>
      {showReason ? (
        <span
          id={reasonId}
          className={
            reasonQuiet ? 'ds-button-reason ds-visually-hidden' : 'ds-button-reason'
          }
          data-wait={reasonIsWait || undefined}
        >
          {reason}
        </span>
      ) : null}
    </span>
  );
}

/** A link that goes to a page and looks like a button (the screen's way to Open something). */
export function LinkButton({
  to,
  children,
  kind = 'default',
}: {
  to: string;
  children: ReactNode;
  kind?: ButtonKind | undefined;
}) {
  return (
    <Link to={to} className="ds-button" data-kind={kind} data-button role="button">
      {children}
    </Link>
  );
}

/** A link inside text that goes to a page. Information, not an action (UX-8). */
export function TextLink({
  to,
  children,
  external = false,
}: {
  to: string;
  children: ReactNode;
  /** CRSP724: `to` is an address on another site (GitHub): it opens in a new tab, marked as such for a screen reader. */
  external?: boolean | undefined;
}) {
  if (external)
    return (
      <a className="ds-link" href={to} target="_blank" rel="noopener noreferrer">
        {children}
        <span aria-label=" (opens in a new tab)"> ↗</span>
      </a>
    );
  return (
    <Link to={to} className="ds-link">
      {children}
    </Link>
  );
}

/** A button that opens an address on another site in a new tab (the run on GitHub). */
export function ExternalButton({
  href,
  children,
  kind = 'default',
  onOpen,
}: {
  href: string;
  children: ReactNode;
  kind?: ButtonKind | undefined;
  /** Called when the link is pressed, for a page that waits for the person to come back. */
  onOpen?: (() => void) | undefined;
}) {
  return (
    <a
      href={href}
      className="ds-button"
      data-kind={kind}
      data-button
      role="button"
      target="_blank"
      rel="noopener noreferrer"
      onClick={onOpen}
    >
      {children}
    </a>
  );
}
