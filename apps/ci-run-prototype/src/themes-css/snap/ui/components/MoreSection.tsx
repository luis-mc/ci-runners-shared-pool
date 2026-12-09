// Component 136 (CRSP724): the "More" section at the end of a CRSP, Pool or Setup page. One collapsed section that holds the
// features the page has no place for in the new layout, so nothing shipped is lost. Closed by default; the page passes
// the content. It is one shared part: no page draws its own "More".
import type { ReactNode } from 'react';

export function MoreSection({
  title = 'More',
  children,
}: {
  /** The words on the closed section; "More" unless the page says what is inside. */
  title?: string | undefined;
  children: ReactNode;
}) {
  // CRSP738: the disclosure is the outer element and the named region is its body, so the closed section is a fold of
  // the page (like every Disclosure) and not a page section outside a pane (Look Option B).
  return (
    <details className="ds-details ds-disclosure ds-more">
      <summary>{title}</summary>
      <section className="ds-disclosure__body" aria-label={title}>
        {children}
      </section>
    </details>
  );
}
