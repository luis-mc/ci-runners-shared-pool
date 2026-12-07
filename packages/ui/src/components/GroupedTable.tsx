// LOOK220 (D361): rows grouped under a header row (jobs under their run). ONE part for every list of jobs and runs: a
// real table at desktop width (the group's facts and the item's facts in their own columns, item rows indented under
// their group row), and at phone width (<= 699 px) a card of at most two lines per row:
//   line 1  the state mark, the name (the row's ONE link, in the text colour, cut with an ellipsis) and the key number
//           at the right end; a group row has its open/close button after it;
//   line 2  the other facts, muted, separated by ' · '.
// The whole row is the target: a press anywhere on it opens its page (`to`). Every other fact is plain text. The state
// word is left out when every row of a kind has one state (the mark stays, the word is kept for a screen reader), and
// it is never shown on a phone (UX-58: the glyph and colour, with the word for a screen reader).
import {
  Fragment,
  useId,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from './Button';
import { HScroll } from './HScroll';
import { useKeyHints } from './KeyHints';
import { Pane } from './Pane';
import { Status, type StatusKind } from './Status';
import {
  SortControl,
  SortHead,
  sortCellProps,
  sortRows,
  type SortState,
  type TableSortWords,
} from './TableSort';

/** What one kind of row (the group row, the item row) is: its state, its name, its page and its spoken name. */
export interface GroupRowKind<R> {
  key: (row: R) => string;
  status: (row: R) => { kind: StatusKind; word: string };
  /** The row's one link text: the run's title, the job's name. */
  name: (row: R) => string;
  /** The page the row opens. */
  to: (row: R) => string;
  /** The row's spoken name: "web e2e (shard 1 of 12), running, 2 min 57 s, on GameRoomPC pool-5". */
  label: (row: R) => string;
}

/**
 * One column of a grouped table. `role: 'status'` holds the state mark, `role: 'name'` the row's link (both rows fill
 * them from their kind); any other column gives `group` and/or `item` cells (a cell left out is empty).
 * At phone width a cell is on `groupLine` / `itemLine` (1 or 2), or left out; `end` puts a line 1 cell at its right.
 */
export interface GroupColumn<G, T> {
  id: string;
  header: string;
  role?: 'status' | 'name' | undefined;
  group?: ((g: G) => ReactNode) | undefined;
  item?: ((row: T) => ReactNode) | undefined;
  groupLine?: 1 | 2 | undefined;
  itemLine?: 1 | 2 | undefined;
  end?: true | undefined;
  /** A text column that takes the free width (a name, a repository). */
  grow?: true | undefined;
  /** Free text (a reason) that wraps in its cell instead of staying on one line. */
  wrap?: true | undefined;
  /**
   * A sort value of a group (LOOK223): the column sorts the groups by it, the item rows keep their order under their
   * group. A column without one does not sort and shows no mark.
   */
  sort?: ((g: G) => string | number) | undefined;
}

const isEmpty = (n: ReactNode): boolean =>
  n === null || n === undefined || n === false || n === '';

/** Every row of the list has the same state word: the word is left out on screen (kept for a screen reader). */
function oneState<R>(rows: readonly R[], kind: GroupRowKind<R>): boolean {
  const words = new Set(rows.map((r) => kind.status(r).word));
  return words.size <= 1;
}

export function GroupedTable<G, T>({
  caption,
  title,
  columns,
  groups,
  items,
  group,
  item,
  countLabel,
  open: openFirst = true,
  sortStart,
  sortWords,
}: {
  caption: string;
  /** Draws the table inside a pane with this title and the group count. */
  title?: string | undefined;
  columns: readonly GroupColumn<G, T>[];
  /** The groups in their order (newest start first). */
  groups: readonly G[];
  /** The item rows of a group, in their order. */
  items: (g: G) => readonly T[];
  group: GroupRowKind<G>;
  item: GroupRowKind<T>;
  /** The words of a group's open/close button: "3 jobs". */
  countLabel: (n: number) => string;
  /** Groups start open (a live list) or closed (a list of runs). */
  open?: boolean | undefined;
  /** The sort the groups already have (newest start first): its head shows ▲ or ▼. */
  sortStart?: SortState | undefined;
  /** The words of the sort; the shared defaults are content.md's (LOOK223). */
  sortWords?: TableSortWords | undefined;
}) {
  const base = useId();
  const navigate = useNavigate();
  // The groups the person flipped from the start state.
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const flip = (key: string) =>
    setFlipped((o) => {
      const n = new Set(o);
      if (!n.delete(key)) n.add(key);
      return n;
    });
  useKeyHints(
    groups.length > 0
      ? [
          { keys: 'j / k', does: 'Move' },
          { keys: 'Enter', does: 'Open' },
        ]
      : [],
  );
  const [sortBy, setSortBy] = useState<SortState | null>(sortStart ?? null);
  const sortable = columns.filter((c) => c.sort);
  const sortCol = columns.find((c) => c.id === sortBy?.id);
  const shown = sortBy ? sortRows(groups, sortCol?.sort, sortBy.dir) : groups;
  const allItems = groups.flatMap((g) => items(g));
  const groupOne = oneState(groups, group);
  const itemOne = oneState(allItems, item);

  /** The row is the target: a press anywhere on it (not on its link or button, which act themselves) opens its page. */
  const rowProps = (to: string) => ({
    'data-list-row': true,
    tabIndex: 0,
    onClick: (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('a, button')) void navigate(to);
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' && e.target === e.currentTarget) void navigate(to);
    },
  });

  function cells<R>(
    row: R,
    kind: GroupRowKind<R>,
    which: 'group' | 'item',
    one: boolean,
  ): ReactNode {
    const facts: ReactNode[] = [];
    const tds = columns.map((c) => {
      const line = which === 'group' ? c.groupLine : c.itemLine;
      let node: ReactNode;
      if (c.role === 'status') {
        const s = kind.status(row);
        node = <Status kind={s.kind} word={s.word} iconOnly={one} />;
      } else if (c.role === 'name') {
        node = (
          <Link className="ds-link" to={kind.to(row)} title={kind.name(row)}>
            {kind.name(row)}
          </Link>
        );
      } else {
        const fn = which === 'group' ? c.group : c.item;
        node = fn ? (fn as unknown as (r: R) => ReactNode)(row) : null;
      }
      const empty = isEmpty(node);
      if (line === 2 && !empty) facts.push(node);
      const slot =
        c.role === 'status'
          ? 'mark'
          : c.role === 'name'
            ? 'name'
            : c.end && line === 1
              ? 'end'
              : undefined;
      return (
        <td
          key={c.id}
          data-role={c.role}
          data-line={empty ? undefined : (line ?? (c.role ? 1 : undefined))}
          data-slot={empty ? undefined : slot}
          data-grow={c.grow || undefined}
          data-wrap={c.wrap || undefined}
          data-end={c.end || undefined}
        >
          {node}
        </td>
      );
    });
    // Phone line 2: the facts in one cell, ' · ' between them, cut with an ellipsis (each fact keeps its own column on
    // a wide screen, where this cell is not drawn). The row's label already says them to a screen reader.
    tds.push(
      <td key="facts" data-facts aria-hidden="true">
        {facts.map((f, i) => (
          <Fragment key={i}>
            {i ? ' · ' : ''}
            {f}
          </Fragment>
        ))}
      </td>,
    );
    return tds;
  }

  const table = (
    <>
      {sortable.length > 0 && groups.length > 1 ? (
        <SortControl
          columns={sortable}
          sort={sortBy}
          onSort={setSortBy}
          fold="grouped"
          words={sortWords}
        />
      ) : null}
      <HScroll label={`${caption}, scroll sideways`}>
        <div className="ds-table-frame">
          <table className="ds-table" data-grouped>
            <caption className="ds-visually-hidden">{caption}</caption>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th
                    key={c.id}
                    scope="col"
                    data-role={c.role}
                    data-end={c.end || undefined}
                    {...sortCellProps(Boolean(c.sort), c.id, sortBy)}
                  >
                    {c.sort ? (
                      <SortHead
                        header={c.header}
                        id={c.id}
                        sort={sortBy}
                        onSort={setSortBy}
                        words={sortWords}
                      />
                    ) : c.role === 'status' ? (
                      <span className="ds-visually-hidden">{c.header}</span>
                    ) : (
                      c.header
                    )}
                  </th>
                ))}
                <th scope="col" className="ds-table__action">
                  <span className="ds-visually-hidden">{countLabel(2)}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((g) => {
                const key = group.key(g);
                const rows = items(g);
                const isOpen = openFirst !== flipped.has(key);
                const ids = rows.map((r) =>
                  `${base}-${key}-${item.key(r)}`.replace(/\s+/g, '_'),
                );
                return (
                  <Fragment key={key}>
                    <tr
                      data-row="group"
                      aria-label={group.label(g)}
                      {...rowProps(group.to(g))}
                    >
                      {cells(g, group, 'group', groupOne)}
                      <td className="ds-table__action" data-toggle>
                        {rows.length ? (
                          <Button
                            onPress={() => flip(key)}
                            expanded={isOpen}
                            controls={isOpen ? ids.join(' ') : undefined}
                          >
                            {countLabel(rows.length)}
                            <span className="ds-visually-hidden">: {group.name(g)}</span>
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                    {isOpen
                      ? rows.map((r, i) => (
                          <tr
                            key={item.key(r)}
                            id={ids[i]}
                            data-row="item"
                            aria-label={item.label(r)}
                            {...rowProps(item.to(r))}
                          >
                            {cells(r, item, 'item', itemOne)}
                            <td className="ds-table__action" data-empty />
                          </tr>
                        ))
                      : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </HScroll>
    </>
  );
  return title ? (
    <Pane title={title} count={groups.length}>
      {table}
    </Pane>
  ) : (
    table
  );
}
