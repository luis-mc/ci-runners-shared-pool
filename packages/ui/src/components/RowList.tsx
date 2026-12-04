// Component 109: row list (LOOK127). The one list of rows that each open a page: More analytics, the Settings groups,
// Advanced, More setup. The title is above, the value or one-line summary under it, a quiet "Open ›" at the end.
// Apps pass data; the part draws the rows with the open row (component in Rows.tsx) and never takes a class.
import { useNavigate } from 'react-router-dom';
import { OpenRow } from './Rows';

export interface RowItem {
  key: string;
  title: string;
  /** The value or the one-line summary, on its own line under the title. */
  line: string;
  /** The quiet note at the end; `Open` when left out (a content word the page passes for another language). */
  aside?: string | undefined;
  /** The page the row opens. */
  to: string;
}

export function RowList({
  items,
  openWord = 'Open',
}: {
  items: readonly RowItem[];
  /** The word at the end of a row that gives no `aside` of its own. */
  openWord?: string | undefined;
}) {
  const navigate = useNavigate();
  return (
    <div className="ds-stack ds-row-list" data-gap="tight" data-layout-group>
      {items.map((i) => (
        <OpenRow
          key={i.key}
          title={i.title}
          line={i.line}
          aside={i.aside ?? openWord}
          onOpen={() => void navigate(i.to)}
        />
      ))}
    </div>
  );
}
