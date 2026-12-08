// LOOK204 (moved into the shared UI by LOOK211): the one filter bar of every list page (component 11's filter bar, compact). One row on a wide screen: the
// search, then each filter as a short name beside its box ("Repository [Every repository]") or as chips when it has
// three answers or fewer, then "2 filters on" and Clear, then the count. It wraps only when the row does not fit
// (360 and 393 px). No pane around it: it is one control row high. Built from shared parts (ListToolbar, SearchBar,
// Chips, Button, ds-input); the console can port it as is. Styles: `ds-filter-bar` in components.css.
import { useId, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from './Button';
import { Chips, ListToolbar, SearchBar } from './Controls';
import { SelectField } from './Fields';

export interface FilterChoice {
  value: string;
  label: string;
  /** How many items have this answer: shown in the chip, or after the name in a box ("Builds (12)"). */
  count?: number | undefined;
}

export interface FilterDef {
  /** The key the page reads back in `onChange` (and usually the address parameter, `?machine=`). */
  id: string;
  /** The short name beside the box: "Repository". */
  label: string;
  value: string;
  options: readonly FilterChoice[];
  /** The choice that shows every item: "Every repository" (a box) or "All" (chips). Left out, one answer is always
   * chosen (Compare: the repository): the filter has no empty choice and never counts as "on". */
  allLabel?: string | undefined;
  /** `chips` for three or four short answers (Result: All, Passed, Failed, Cancelled); a box otherwise (default),
   * and always a box when the answers are long words ("Medium (16 to 63 GB)"). */
  kind?: 'select' | 'chips' | undefined;
}

/** CRSP742 (UX-11): a bar with more filters than this keeps the first ones in the row and folds the rest behind
 * "More filters". Every list uses the same number. */
export const FILTERS_IN_ROW = 3;

export interface FilterBarProps {
  /** The name of the list it filters, for screen readers: "Runs". */
  label: string;
  filters: readonly FilterDef[];
  onChange: (id: string, value: string) => void;
  search?:
    | {
        value: string;
        onChange: (v: string) => void;
        label: string;
        placeholder?: string;
        /** Focus starts in the box when the page opens (component 67: the first act on a list is to search). */
        autoFocus?: boolean;
      }
    | undefined;
  /** A short count at the end: "12 runs". */
  count?: string | undefined;
  /** The page's own choices that belong in the same row (a view switch, Group by). */
  extra?: ReactNode;
}

/**
 * The values of a FilterBar kept in the address (`?state=waiting&machine=rpi5`), so a link opens the page filtered and
 * a reload keeps it. `also` runs on every change to adjust other values (choosing a machine drops a runner not on it).
 */
export function useQueryFilters(
  ids: readonly string[],
  also?: (next: URLSearchParams, id: string, value: string) => void,
): [Record<string, string>, (id: string, value: string) => void] {
  const [p, setP] = useSearchParams();
  // CRSP738: two changes before the next render (a fast typist) must both land. The address of the last render can be
  // a change behind, so each change starts from the one it sent last until a render shows the address again.
  const shown = useRef(p);
  const sent = useRef<URLSearchParams | null>(null);
  if (shown.current !== p) {
    shown.current = p;
    sent.current = null;
  }
  const values: Record<string, string> = {};
  for (const id of ids) values[id] = p.get(id) ?? '';
  const set = (id: string, value: string) => {
    const n = new URLSearchParams(sent.current ?? shown.current);
    if (value) n.set(id, value);
    else n.delete(id);
    also?.(n, id, value);
    sent.current = n;
    setP(n, { replace: true });
  };
  return [values, set];
}

/**
 * CRSP738: the search box holds what was typed itself. A page keeps the search in the address (`useQueryFilters`),
 * which changes a render or more later; a box drawn only from it is put back between two fast keys and loses letters.
 * A value the page passes is taken when it is not one the box sent itself: a Clear, Back or a link.
 */
function KeptSearch({
  value,
  onChange,
  label,
  placeholder,
  autoFocus = false,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  placeholder?: string | undefined;
  autoFocus?: boolean | undefined;
}) {
  const [text, setText] = useState(value);
  const [sent, setSent] = useState<readonly string[]>([]);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    const mine = sent.indexOf(value);
    if (mine === -1) {
      setText(value);
      setSent([]);
    } else setSent(sent.slice(mine + 1));
  }
  return (
    <SearchBar
      value={text}
      onChange={(v) => {
        setText(v);
        setSent((old) => [...old, v]);
        onChange(v);
      }}
      label={label}
      placeholder={placeholder}
      autoFocus={autoFocus}
    />
  );
}

function Select({ f, onChange }: { f: FilterDef; onChange: (v: string) => void }) {
  const choices = [
    ...(f.allLabel === undefined ? [] : [{ value: '', label: f.allLabel }]),
    ...f.options.map((o) => ({
      value: o.value,
      label: o.count === undefined ? o.label : `${o.label} (${o.count})`,
    })),
  ];
  return (
    <span className="ds-filter" data-on={f.value && f.allLabel ? true : undefined}>
      <span className="ds-filter__name" aria-hidden="true">
        {f.label}
      </span>
      <SelectField
        compact
        label={f.label}
        value={f.value}
        choices={choices}
        onChange={onChange}
      />
    </span>
  );
}

export function FilterBar({
  label,
  filters,
  onChange,
  search,
  count,
  extra,
}: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const inRow =
    filters.length > FILTERS_IN_ROW ? filters.slice(0, FILTERS_IN_ROW) : filters;
  const folded = filters.length > FILTERS_IN_ROW ? filters.slice(FILTERS_IN_ROW) : [];
  const foldedOn = folded.filter((f) => f.value && f.allLabel !== undefined).length;
  const renderFilter = (f: FilterDef) =>
    f.kind === 'chips' ? (
      <span key={f.id} className="ds-filter" data-on={f.value ? true : undefined}>
        <span className="ds-filter__name" aria-hidden="true">
          {f.label}
        </span>
        <Chips<string>
          label={f.label}
          value={f.value}
          allLabel={f.allLabel}
          options={f.options.map((o) =>
            o.count === undefined
              ? { value: o.value, label: o.label }
              : { value: o.value, label: o.label, count: o.count },
          )}
          onChange={(v) => onChange(f.id, v)}
        />
      </span>
    ) : (
      <Select key={f.id} f={f} onChange={(v) => onChange(f.id, v)} />
    );
  const optional = filters.filter((f) => f.allLabel !== undefined);
  const on = optional.filter((f) => f.value).length + (search?.value ? 1 : 0);
  const clear = () => {
    for (const f of optional) if (f.value) onChange(f.id, '');
    if (search?.value) search.onChange('');
  };
  return (
    <div className="ds-filter-bar">
      <ListToolbar
        label={label}
        search={
          search ? (
            <KeptSearch
              value={search.value}
              onChange={search.onChange}
              label={search.label}
              placeholder={search.placeholder}
              autoFocus={search.autoFocus}
            />
          ) : undefined
        }
        filters={
          <>
            {inRow.map(renderFilter)}
            {folded.length > 0 ? (
              <Button expanded={open} controls={panel} onPress={() => setOpen(!open)}>
                {foldedOn > 0 ? `More filters · ${foldedOn}` : 'More filters'}
              </Button>
            ) : null}
            {extra}
          </>
        }
        selection={
          on > 0 ? (
            <span className="ds-filter-bar__on">
              <span className="ds-filter-bar__count">
                {on} {on === 1 ? 'filter' : 'filters'} on
              </span>
              <Button onPress={clear}>Clear</Button>
            </span>
          ) : undefined
        }
        count={count}
      />
      {folded.length > 0 && open ? (
        <div
          id={panel}
          className="ds-filter-bar__folded"
          role="group"
          aria-label="More filters"
        >
          {folded.map(renderFilter)}
        </div>
      ) : null}
    </div>
  );
}
