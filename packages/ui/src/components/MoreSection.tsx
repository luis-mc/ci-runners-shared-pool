// Component 136 (CRSP724): the "More" section at the end of a CRSP, Pool or Setup page. One collapsed section that holds the
// features the page has no place for in the new layout, so nothing shipped is lost. Closed by default; the page passes
// the content. It is one shared part: no page draws its own "More".
import type { ReactNode } from 'react';
import { Disclosure } from './Rows';

export function MoreSection({
  title = 'More',
  children,
}: {
  /** The words on the closed section; "More" unless the page says what is inside. */
  title?: string | undefined;
  children: ReactNode;
}) {
  return (
    <section className="ds-more" aria-label={title}>
      <Disclosure summary={title}>{children}</Disclosure>
    </section>
  );
}
