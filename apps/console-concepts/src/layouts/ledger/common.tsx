// What the screens of Ledger share: the letterhead, the columns of slips, the live wrapper and small helpers.
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PartsLive, type PartEnv } from '../../parts/index.ts';
import type { LayoutProps } from '../../screens.ts';
import { Stamp, useLedger } from './paper.tsx';

export const envOf = (p: LayoutProps): PartEnv => p;

/** The letterhead on the roll: the page title, its lead, the trail, the date, a dotted rule. */
export function Letterhead({ line }: { line?: ReactNode }) {
  const { props } = useLedger();
  const { data, ui, nav, screen } = props;
  const head = data.pages[screen];
  return (
    <header className="lg-letter">
      <h1>{head.title}</h1>
      {head.lead ? <p className="lg-letter__lead">{head.lead}</p> : null}
      {nav.trail.length > 0 ? (
        <nav aria-label={ui.shell.youAreHere}>
          <ol className="lg-trail">
            {nav.trail.map((c, i) => (
              <li key={`${c.label}-${i}`}>
                {i > 0 ? (
                  <span aria-hidden="true"> {ui.shell.placeSeparator} </span>
                ) : null}
                {c.href ? (
                  <Link to={c.href}>{c.label}</Link>
                ) : (
                  <span aria-current={i === nav.trail.length - 1 ? 'page' : undefined}>
                    {c.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      {line ? <p className="lg-letter__line">{line}</p> : null}
      <p className="lg-letter__date">
        {ui.asOfLabel} {data.asOf}
      </p>
    </header>
  );
}

/** A group of slips in columns: more width means more slips, never a wider slip. The roll is column one. */
export function Cols({ children }: { children: ReactNode }) {
  return <div className="lg-cols">{children}</div>;
}

/** The screens that move wrap their parts in one clock. */
export function Live({ children }: { children: ReactNode }) {
  const { props } = useLedger();
  return <PartsLive env={envOf(props)}>{children}</PartsLive>;
}

/** The count of what needs the user, as a stamp. */
export function NeedsStamp() {
  const { props } = useLedger();
  return (
    <Stamp kind="waiting" glyph="◷">
      {props.ui.shell.needsYou}
    </Stamp>
  );
}

export function ProblemStamp({ word }: { word?: string }) {
  const { props } = useLedger();
  return (
    <Stamp kind="problem" glyph="✗">
      {word ?? props.ui.severity.problem}
    </Stamp>
  );
}

export function NoteStamp({ small }: { small?: boolean | undefined }) {
  const { props } = useLedger();
  return (
    <Stamp kind="note" glyph="●" small={small}>
      {props.ui.severity.note}
    </Stamp>
  );
}

/** A list of fragments with keys, for small repeated strips. */
export function Keyed({ items }: { items: readonly ReactNode[] }) {
  return (
    <>
      {items.map((x, i) => (
        <Fragment key={i}>{x}</Fragment>
      ))}
    </>
  );
}
