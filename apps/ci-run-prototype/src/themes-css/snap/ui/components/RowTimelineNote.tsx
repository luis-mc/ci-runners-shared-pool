// LOOK347: a row under a timeline row that holds a message or a loading note while the row's children are read (the steps
// of a job). The prototype's page wrote the row's class itself; this part owns it so a page passes only the content.
import type { ReactNode } from 'react';

export function RowTimelineNote({ children }: { children: ReactNode }) {
  return <li className="ds-row-timeline__open">{children}</li>;
}
