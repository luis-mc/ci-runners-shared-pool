// The Info tab of a run and of a job (LOOK311, D541, D542): one layout for both. Short groups side by side on a wide screen
// (PaneColumns), one above the other on a phone; each group is a titled pane of aligned label and value rows
// (InlineFacts), or a part of its own (a table). The page passes data only. Order: Outcome, Timing, Where it ran, Dependencies.
import type { ReactNode } from 'react';
import { InlineFacts } from './CardLines';
import { Pane } from './Pane';
import { PaneColumns } from './PaneColumns';
import { Stack } from './layout';

export interface InfoGroup {
  title: string;
  /** Aligned label and value rows. A group with none and no `part` is left out. */
  items?: readonly { name: string; value: ReactNode }[] | undefined;
  /** A part that draws its own pane (a table); it takes the group's place. */
  part?: ReactNode | undefined;
}

export function InfoPanel({ groups }: { groups: readonly InfoGroup[] }) {
  // Short groups share the columns and are as tall as the tallest of their row; a group that holds a table takes the full width, between them.
  const out: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = (key: string) => {
    if (run.length > 0) out.push(<PaneColumns key={key}>{run}</PaneColumns>);
    run = [];
  };
  for (const g of groups) {
    if (g.part) {
      flush(`before-${g.title}`);
      out.push(<div key={g.title}>{g.part}</div>);
    } else if (g.items && g.items.length > 0) {
      run.push(
        <Pane key={g.title} title={g.title}>
          <InlineFacts items={g.items} />
        </Pane>,
      );
    }
  }
  flush('last');
  return (
    <div className="ds-info-panel">
      <Stack>{out}</Stack>
    </div>
  );
}
