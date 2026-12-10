// LOOK223 (owner decision D366, 07 Dec): the ONE sort of every table (Table and GroupedTable). A sortable column
// always shows its mark, so a person sees which columns sort without trying: the column the rows are sorted by shows
// a solid ▲ (ascending) or ▼ (descending); every other sortable column a faded ↕. A column that does not sort shows
// none. The whole head cell is the button (aria-sort on the th; its name "Sort by Repository, ascending"); Enter and
// Space sort, hover and focus show the mark at full strength. At phone width, where the head row is hidden and the
// rows fold to cards, a compact "Sort: Started ▼" control opens the one picker sheet (PickerSheet) with the sortable
// columns and the direction. The table passes its columns and its sort; this part draws the marks and the sheet.
import { useState } from 'react';
import { Button } from './Button';
import { ChoiceField } from './Fields';
import { PickerSheet } from './PickerSheet';

/** The column the rows are sorted by and the direction: 1 ascending, -1 descending. */
export interface SortState {
  id: string;
  dir: 1 | -1;
}

/** The words of the sort (content.md, Sort words, LOOK223). */
export interface TableSortWords {
  /** The phone control and the sheet title. */
  sort: string;
  /** The spoken name of a head button: "Sort by Repository". */
  sortBy: (header: string) => string;
  ascending: string;
  descending: string;
  /** The field names in the sheet. */
  column: string;
  direction: string;
  /** The direction choices in the sheet. */
  up: string;
  down: string;
}

export const DEFAULT_TABLE_SORT_WORDS: TableSortWords = {
  sort: 'Sort',
  sortBy: (header) => `Sort by ${header}`,
  ascending: 'ascending',
  descending: 'descending',
  column: 'Sort by',
  direction: 'Direction',
  up: 'Ascending ▲',
  down: 'Descending ▼',
};

/** The marks: solid for the column the rows are sorted by, a faded ↕ for every other sortable column. */
export const SORT_MARK = { up: '▲', down: '▼', can: '↕' } as const;

/** A press on a head: the same column flips its direction, another column sorts ascending. */
export function nextSort(s: SortState | null, id: string): SortState {
  return s?.id === id ? { id, dir: s.dir === 1 ? -1 : 1 } : { id, dir: 1 };
}

/** The rows sorted by a sort value; without a sort (or a value) they keep their order. */
export function sortRows<R>(
  rows: readonly R[],
  get: ((row: R) => string | number) | undefined,
  dir: 1 | -1,
): readonly R[] {
  if (!get) return rows;
  return [...rows].sort((a, b) => {
    const x = get(a);
    const y = get(b);
    return (x < y ? -1 : x > y ? 1 : 0) * dir;
  });
}

/** The attributes of a head cell: a sortable column says its sort (aria-sort), a column that does not sort none. */
export function sortCellProps(
  sortable: boolean,
  id: string,
  sort: SortState | null,
): { 'aria-sort'?: 'ascending' | 'descending' | 'none'; 'data-sortable'?: true } {
  if (!sortable) return {};
  return {
    'aria-sort': sort?.id === id ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none',
    'data-sortable': true,
  };
}

/** The spoken name of a head button: "Sort by Repository", with ", ascending" when the rows are sorted by it. */
export function sortName(
  header: string,
  dir: 1 | -1 | undefined,
  words: TableSortWords = DEFAULT_TABLE_SORT_WORDS,
): string {
  const by = words.sortBy(header);
  return dir === undefined
    ? by
    : `${by}, ${dir === 1 ? words.ascending : words.descending}`;
}

/** The mark of a column: ▲ or ▼ when the rows are sorted by it, else the faded ↕. */
export function SortMark({ dir }: { dir: 1 | -1 | undefined }) {
  return (
    <span
      className="ds-table__sort-mark"
      data-active={dir !== undefined || undefined}
      aria-hidden="true"
    >
      {dir === 1 ? SORT_MARK.up : dir === -1 ? SORT_MARK.down : SORT_MARK.can}
    </span>
  );
}

/** The head of a sortable column: the whole cell is this button, the name then the mark. */
export function SortHead({
  header,
  id,
  sort,
  onSort,
  words = DEFAULT_TABLE_SORT_WORDS,
}: {
  header: string;
  id: string;
  sort: SortState | null;
  onSort: (next: SortState) => void;
  words?: TableSortWords | undefined;
}) {
  const dir = sort?.id === id ? sort.dir : undefined;
  return (
    <button
      type="button"
      className="ds-table__sort"
      aria-label={sortName(header, dir, words)}
      onClick={() => onSort(nextSort(sort, id))}
    >
      <span className="ds-table__sort-label">{header}</span>
      <SortMark dir={dir} />
    </button>
  );
}

/**
 * The phone sort (shown only where the head row is hidden: under 600 px for a table, under 700 px for a grouped
 * table): one compact button "Sort: Started ▼" that opens the picker sheet with the sortable columns and the direction.
 * Done sorts; Cancel leaves the sort as it was.
 */
export function SortControl({
  columns,
  sort,
  onSort,
  fold = 'table',
  words = DEFAULT_TABLE_SORT_WORDS,
}: {
  /** The sortable columns, in their order. */
  columns: readonly { id: string; header: string }[];
  sort: SortState | null;
  onSort: (next: SortState) => void;
  /** Which head row it stands in for: a table's (hidden under 600 px) or a grouped table's (under 700 px). */
  fold?: 'table' | 'grouped' | undefined;
  words?: TableSortWords | undefined;
}) {
  const [open, setOpen] = useState(false);
  const first = columns[0];
  const [pick, setPick] = useState<SortState | null>(null);
  if (!first) return null;
  const active = columns.find((c) => c.id === sort?.id);
  const draft = pick ?? sort ?? { id: first.id, dir: 1 };
  const start = () => {
    setPick(sort ?? { id: first.id, dir: 1 });
    setOpen(true);
  };
  return (
    <div className="ds-table-sort" data-fold={fold}>
      <Button onPress={start} expanded={open}>
        {active ? `${words.sort}: ${active.header} ` : `${words.sort} `}
        <SortMark dir={active ? sort?.dir : undefined} />
        {active ? (
          <span className="ds-visually-hidden">
            , {sort?.dir === 1 ? words.ascending : words.descending}
          </span>
        ) : null}
      </Button>
      {open ? (
        <PickerSheet
          title={words.sort}
          onCancel={() => setOpen(false)}
          onDone={() => {
            onSort(draft);
            setOpen(false);
          }}
        >
          <ChoiceField
            label={words.column}
            value={draft.id}
            choices={columns.map((c) => ({ value: c.id, label: c.header }))}
            onChange={(id) => setPick({ id, dir: draft.dir })}
          />
          <ChoiceField
            label={words.direction}
            value={draft.dir === 1 ? 'up' : 'down'}
            choices={[
              { value: 'up', label: words.up },
              { value: 'down', label: words.down },
            ]}
            onChange={(v) => setPick({ id: draft.id, dir: v === 'up' ? 1 : -1 })}
          />
        </PickerSheet>
      ) : null}
    </div>
  );
}
