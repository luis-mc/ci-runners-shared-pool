// LOOK211: the layout of the details that open under a table row (Runs, Jobs, History, a repository's runs): the facts first,
// then the timeline or the next block, with one gap; the facts wrap (a one-line table must not keep them on one line).
// It replaces the prototype's `p-detail207`. The page passes the blocks as children.
import type { ReactNode } from 'react';

export function RowDetail({ children }: { children: ReactNode }) {
  return <div className="ds-row-detail">{children}</div>;
}
