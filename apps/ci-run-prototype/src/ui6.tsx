// LOOK122: small shared bits of the redesigned pages: the way back (breadcrumb and back link), a busy line, a stepper.
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, OpenRow, Status, type StatusKind } from '@crsp/ui';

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

export interface RowItem {
  key: string;
  title: string;
  /** The value or the one-line summary, on its own line under the title. */
  line: string;
  aside?: string;
  to: string;
}

/** The one list of rows that open a page: More analytics, Settings groups, Advanced, More setup. Title above, value under it. */
export function RowList({ items }: { items: readonly RowItem[] }) {
  const nav = useNavigate();
  return (
    <div className="ds-stack p-rowlist" data-gap="tight">
      {items.map((i) => (
        <OpenRow key={i.key} title={i.title} line={i.line} aside={i.aside ?? 'Open'} onOpen={() => void nav(i.to)} />
      ))}
    </div>
  );
}
