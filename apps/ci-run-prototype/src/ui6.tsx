// LOOK122: small shared bits of the redesigned pages: the way back (breadcrumb and back link), a busy line, a stepper.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Button, Status, type StatusKind } from '@crsp/ui';

/** Where you are: the page's parent as a link, then this page; and one back link. Every sub-page has one. */
export function Crumbs({ trail, here }: { trail: readonly { to: string; label: string }[]; here: string }) {
  const last = trail[trail.length - 1];
  return (
    <nav aria-label="Where you are" className="p-crumbs">
      {trail.map((t) => (
        <span key={t.to}>
          <Link className="ds-link" to={t.to}>
            {t.label}
          </Link>{' '}
          ›{' '}
        </span>
      ))}
      <span aria-current="page">{here}</span>
      {last ? (
        <>
          {' '}
          <span aria-hidden="true">·</span>{' '}
          <Link className="ds-link" to={last.to}>
            ← Back to {last.label}
          </Link>
        </>
      ) : null}
    </nav>
  );
}

/** A line with a state word and the rest of the sentence. */
export function Line({ kind, word, children }: { kind: StatusKind; word: string; children: ReactNode }) {
  return (
    <li>
      <Status kind={kind} word={word} /> {children}
    </li>
  );
}

/** The small bar of one task in progress: a line of text and a filled bar by percent. */
export function Bar({ pct, label }: { pct: number; label: string }) {
  return <progress className="p-bar" max={100} value={pct} aria-label={label} />;
}

export { Button };
