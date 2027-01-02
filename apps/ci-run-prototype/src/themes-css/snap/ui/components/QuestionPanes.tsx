// Component 126: question panes (LOOK149, prototype `p-three`). The three questions of Analytics side by side, one above
// the other on a phone: each a titled pane with its count. Built on the pane columns (component 116) and the pane
// (component 8): the grid, the gaps and the "never wider than its share" rules are theirs.
import type { ReactNode } from 'react';
import { Pane } from './Pane';
import { PaneColumns } from './PaneColumns';

export interface QuestionPane {
  /** The question: `Slower?`. */
  title: string;
  count?: number | undefined;
  children: ReactNode;
}

export function QuestionPanes({ panes }: { panes: readonly QuestionPane[] }) {
  return (
    <PaneColumns columns={3}>
      {panes.map((p) => (
        <Pane key={p.title} title={p.title} count={p.count}>
          {p.children}
        </Pane>
      ))}
    </PaneColumns>
  );
}
