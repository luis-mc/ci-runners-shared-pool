// LOOK204 (moved into the shared UI by LOOK211): the one filter bar of every list page (component 11's filter bar, compact). One row on a wide screen: the
// search, then each filter as a short name beside its box ("Repository [Every repository]") or as chips when it has
// three answers or fewer, then "2 filters on" and Clear, then the count. It wraps only when the row does not fit
// (360 and 393 px). No pane around it: it is one control row high. Built from shared parts (ListToolbar, SearchBar,
// Chips, Button, ds-input); the console can port it as is. Styles: `ds-filter-bar` in components.css.
// LOOK221 (D362): at phone width (under 700 px) the bar folds to one line: a Filters button with the number of filters
// on ("Filters · 2") and the count, then the values that are on as small chips that each remove their filter. The
// button opens the controls in place (a disclosure: aria-expanded, focus moves in and back, Escape closes) with Clear
// all and Done. Folded by default; the open state outlives a data refresh (and a remount of the same list) until reload.
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from './Button';
import { Chips, ListToolbar, SearchBar } from './Controls';
import { usePhone } from './Shell';

/** The words of the folded phone bar (content.md "Filter bar phone words, LOOK221"). */
export interface FilterBarWords {
  filters: string;
  /** The button with n filters on: "Filters · 2". */
  filtersOn: (n: number) => string;
  clearAll: string;
  /** Why Clear all is off, read out only. */
  nothingToClear: string;
  done: string;
  /** The group name of the chips of the filters that are on. */
  active: string;
  /** The read-out name of a chip's remove action: "Remove Repository: api". */
  remove: (what: string) => string;
  /** The chip of the search words: "Search: api". */
  searchChip: (q: string) => string;
}

export const DEFAULT_FILTER_BAR_WORDS: FilterBarWords = {
  filters: 'Filters',
  filtersOn: (n) => `Filters · ${n}`,
  clearAll: 'Clear all',
  nothingToClear: 'No filter is on.',
  done: 'Done',
  active: 'Filters on',
  remove: (what) => `Remove ${what}`,
  searchChip: (q) => `Search: ${q}`,
};

/** Open or folded per list (page address + list name), kept while the app runs: a refresh never folds it. */
const openMemory = new Map<string, boolean>();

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
      }
    | undefined;
  /** A short count at the end: "12 runs". */
  count?: string | undefined;
  /** The page's own choices that belong in the same row (a view switch, Group by). On a phone they stay on the
   * folded line, after the count. */
  extra?: ReactNode;
  /** The words of the folded phone bar; the defaults are the content.md words. */
  words?: FilterBarWords | undefined;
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
  const values: Record<string, string> = {};
  for (const id of ids) values[id] = p.get(id) ?? '';
  const set = (id: string, value: string) =>
    setP(
      (old) => {
        const n = new URLSearchParams(old);
        if (value) n.set(id, value);
        else n.delete(id);
        also?.(n, id, value);
        return n;
      },
      { replace: true },
    );
  return [values, set];
}

function Select({ f, onChange }: { f: FilterDef; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <span className="ds-filter" data-on={f.value && f.allLabel ? true : undefined}>
      <label className="ds-filter__name" htmlFor={id}>
        {f.label}
      </label>
      <select
        id={id}
        className="ds-input ds-filter__box"
        value={f.value}
        title={f.options.find((o) => o.value === f.value)?.label ?? f.allLabel ?? f.label}
        onChange={(e) => onChange(e.target.value)}
      >
        {f.allLabel === undefined ? null : <option value="">{f.allLabel}</option>}
        {f.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.count === undefined ? o.label : `${o.label} (${o.count})`}
          </option>
        ))}
      </select>
    </span>
  );
}

function valueLabel(f: FilterDef): string {
  return f.options.find((o) => o.value === f.value)?.label ?? f.value;
}

/** The one filter bar: a control row on a wide screen, one folded line on a phone (LOOK221). */
export function FilterBar(props: FilterBarProps) {
  const phone = usePhone();
  return phone ? <PhoneFilterBar {...props} /> : <WideFilterBar {...props} />;
}

function useFilterControls({ filters, onChange, search }: FilterBarProps) {
  const optional = filters.filter((f) => f.allLabel !== undefined);
  const on = optional.filter((f) => f.value).length + (search?.value ? 1 : 0);
  const clear = () => {
    for (const f of optional) if (f.value) onChange(f.id, '');
    if (search?.value) search.onChange('');
  };
  return { optional, on, clear };
}

function SearchSlot({ search }: Pick<FilterBarProps, 'search'>) {
  return search ? (
    <SearchBar
      value={search.value}
      onChange={search.onChange}
      label={search.label}
      placeholder={search.placeholder}
    />
  ) : null;
}

function FilterControls({
  filters,
  onChange,
}: Pick<FilterBarProps, 'filters' | 'onChange'>) {
  return (
    <>
      {filters.map((f) =>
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
        ),
      )}
    </>
  );
}

/** A wide screen (700 px and more): one control row, unchanged since LOOK204. */
function WideFilterBar(props: FilterBarProps) {
  const { label, filters, onChange, search, count, extra } = props;
  const { on, clear } = useFilterControls(props);
  return (
    <div className="ds-filter-bar">
      <ListToolbar
        label={label}
        search={search ? <SearchSlot search={search} /> : undefined}
        filters={
          <>
            <FilterControls filters={filters} onChange={onChange} />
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
    </div>
  );
}

/** A phone (under 700 px): one folded line, the controls open in place under it. */
function PhoneFilterBar(props: FilterBarProps) {
  const { label, filters, onChange, search, count, extra } = props;
  const words = props.words ?? DEFAULT_FILTER_BAR_WORDS;
  const { optional, on, clear } = useFilterControls(props);
  const panelId = useId();
  const key = `${typeof window === 'undefined' ? '' : window.location.pathname} ${label}`;
  const [open, setOpenState] = useState(() => openMemory.get(key) ?? false);
  const toggleRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const setOpen = (next: boolean) => {
    openMemory.set(key, next);
    moved.current = true;
    setOpenState(next);
  };
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const target = open
      ? panelRef.current?.querySelector<HTMLElement>(
          'input, select, button, [tabindex]:not([tabindex="-1"])',
        )
      : toggleRef.current?.querySelector<HTMLElement>('button');
    target?.focus();
  }, [open]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    e.preventDefault();
    setOpen(false);
  };
  const fixed = filters.filter((f) => f.allLabel === undefined && f.value);
  const chips = optional.filter((f) => f.value);
  const showChips =
    !open && (chips.length > 0 || fixed.length > 0 || Boolean(search?.value));
  return (
    <div className="ds-filter-bar" data-phone data-open={open || undefined}>
      <div
        className="ds-filter-bar__line"
        role="group"
        aria-label={`${label} toolbar`}
        data-layout-group
      >
        <span ref={toggleRef} className="ds-filter-bar__toggle">
          <Button expanded={open} controls={panelId} onPress={() => setOpen(!open)}>
            {on > 0 ? words.filtersOn(on) : words.filters}
          </Button>
        </span>
        {count ? <span className="ds-list-toolbar__count">{count}</span> : null}
        {extra}
      </div>
      {showChips ? (
        <div
          className="ds-filter-bar__chips"
          role="group"
          aria-label={words.active}
          data-layout-group
        >
          {fixed.map((f) => (
            <span key={f.id} className="ds-filter-bar__fixed">
              {`${f.label}: ${valueLabel(f)}`}
            </span>
          ))}
          {search?.value ? (
            <RemoveChip
              text={words.searchChip(search.value)}
              name={words.remove(words.searchChip(search.value))}
              onPress={() => search.onChange('')}
            />
          ) : null}
          {chips.map((f) => {
            const text = `${f.label}: ${valueLabel(f)}`;
            return (
              <RemoveChip
                key={f.id}
                text={text}
                name={words.remove(text)}
                onPress={() => onChange(f.id, '')}
              />
            );
          })}
        </div>
      ) : null}
      <div
        id={panelId}
        ref={panelRef}
        className="ds-filter-bar__panel"
        role="group"
        aria-label={words.filters}
        hidden={!open}
        onKeyDown={onKeyDown}
      >
        {open ? (
          <>
            <SearchSlot search={search} />
            <FilterControls filters={filters} onChange={onChange} />
            <div className="ds-filter-bar__foot">
              <Button
                onPress={clear}
                disabled={on === 0}
                reason={words.nothingToClear}
                reasonQuiet
              >
                {words.clearAll}
              </Button>
              <Button kind="primary" onPress={() => setOpen(false)}>
                {words.done}
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** One filter that is on, as a small chip that turns it off. */
function RemoveChip({
  text,
  name,
  onPress,
}: {
  text: string;
  name: string;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      className="ds-chip ds-filter-bar__chip"
      aria-label={name}
      onClick={onPress}
    >
      {text}
      <span className="ds-filter-bar__x" aria-hidden="true">
        ×
      </span>
    </button>
  );
}
