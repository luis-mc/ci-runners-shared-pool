// LOOK204 (moved into the shared UI by LOOK211): the one filter bar of every list page (component 11's filter bar, compact). One row on a wide screen: the
// search, then each filter as a short name beside its box ("Repository [Every repository]") or as chips when it has
// three answers or fewer, then "2 filters on" and Clear, then the count. It wraps only when the row does not fit
// (360 and 393 px). No pane around it: it is one control row high. Built from shared parts (ListToolbar, SearchBar,
// Chips, Button, ds-input); the console can port it as is. Styles: `ds-filter-bar` in components.css.
// LOOK221 (D362): at phone width (under 700 px) the bar folds to one line: a Filters button with the number of filters
// on ("Filters · 2") and the count, then the values that are on as small chips that each remove their filter. The
// button opens the controls in place (a disclosure: aria-expanded, focus moves in and back, Escape closes) with Clear
// all and Done. Folded by default; the open state outlives a data refresh, a remount of the same list and the page's own
// reload for a new build, for as long as the tab stays open.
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
import { Chip, Chips, ListToolbar, SearchBar } from './Controls';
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

/** Open or folded per list (page address + list name), kept while the tab is open: a refresh never folds it, and the
 * reload the console makes for a new build keeps it (the tab's session storage; blocked storage keeps it in memory). */
const openMemory = {
  map: new Map<string, boolean>(),
  get(key: string): boolean | undefined {
    const kept = this.map.get(key);
    if (kept !== undefined) return kept;
    try {
      const saved = window.sessionStorage.getItem(`crsp.filters-open ${key}`);
      return saved === null ? undefined : saved === '1';
    } catch {
      return undefined;
    }
  },
  set(key: string, open: boolean): void {
    this.map.set(key, open);
    try {
      window.sessionStorage.setItem(`crsp.filters-open ${key}`, open ? '1' : '0');
    } catch {
      // Storage is blocked: the list keeps it for this visit only.
    }
  },
};

/** CRSP742 (UX-11): a bar with more filters than this keeps the first ones in the row and folds the rest behind
 * "More filters". Every list uses the same number. */
export const FILTERS_IN_ROW = 3;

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
  kind?: 'select' | 'chips' | 'toggle' | undefined;
  /** For toggles: toggles that follow each other with the same group name stand under ONE small name ("Motion"), as the
   * other filters stand under theirs. LOOK318. */
  group?: string | undefined;
}
/* LOOK314 (D549): `toggle` is ONE button with a count: `options[0]` is its answer (value, label, count); pressed it sets the
   filter to that value, pressed again clears it. For a view that has one thing to narrow to ("Failed 3"). */

/** LOOK318 (owner 11 Dec): the count at the end of the row ("22 jobs") shows only when it says something the highlighted
 * chip does not: it is left out when its number is the number on the chip that is lit ("Running 22", or "All 22"). */
export function visibleCount(
  count: string | undefined,
  filters: readonly FilterDef[],
): string | undefined {
  if (!count) return undefined;
  const lead = /^\s*(\d+)\b/.exec(count)?.[1];
  if (lead === undefined) return count;
  const lit = filters.flatMap((f) => {
    if (f.kind !== 'chips' && f.kind !== 'toggle') return [];
    if (f.value) {
      const n = f.options.find((o) => o.value === f.value)?.count;
      return n === undefined ? [] : [String(n)];
    }
    if (f.kind === 'toggle') return [];
    const m = f.allLabel ? /(\d+)\s*$/.exec(f.allLabel)?.[1] : undefined;
    return m === undefined ? [] : [m];
  });
  return lit.includes(lead) ? undefined : count;
}

export interface FilterBarProps {
  /** LOOK318: leave out the count when it only repeats the number on the lit chip (`visibleCount`). Off by default so a
   * screen that already draws the count keeps it; the console port turns it on per screen. */
  dedupeCount?: boolean | undefined;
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
  /** The page's own choices that belong in the same row (a view switch, Group by). On a phone they stay on the
   * folded line, after the count. */
  extra?: ReactNode;
  /** The words of the folded phone bar; the defaults are the content.md words. */
  words?: FilterBarWords | undefined;
  /** CRSP770 (owner 08 Dec): false keeps every filter in the row on a wide screen, no "More filters" (the Pool Runs
   * and Jobs lists: State, Repository, Machine, Runner). Default true: more than three fold (D369). */
  fold?: boolean | undefined;
  /** A phone's folded bar remembers if it is open under the address and the list name; pages of one area whose bar is
   * the same one (Analytics: the Range) pass one name here, so it stays open from page to page. */
  openKey?: string | undefined;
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
    <KeptSearch
      value={search.value}
      onChange={search.onChange}
      label={search.label}
      placeholder={search.placeholder}
      autoFocus={search.autoFocus}
    />
  ) : null;
}

/** A toggle (LOOK318): one chip of the lit-chip family with a visible mark (drawn by the chip's CSS: a check when on, an empty circle when off), so
 * the state never rests on colour alone; it says `aria-pressed`. */
function ToggleChip({
  f,
  onChange,
}: {
  f: FilterDef;
  onChange: FilterBarProps['onChange'];
}) {
  const o = f.options[0];
  if (!o) return null;
  const on = f.value !== '';
  return (
    <Chip
      pressed={on}
      count={o.count}
      toggle
      onPress={() => onChange(f.id, on ? '' : o.value)}
    >
      {o.label}
    </Chip>
  );
}

/** The toggles from `i` on that share the group name of the one at `i`. */
function toggleRun(filters: readonly FilterDef[], i: number): FilterDef[] {
  const run: FilterDef[] = [];
  for (let j = i; j < filters.length; j++) {
    const g = filters[j];
    if (!g || g.kind !== 'toggle' || g.group !== filters[i]?.group) break;
    run.push(g);
  }
  return run;
}

function FilterControls({
  filters,
  onChange,
}: Pick<FilterBarProps, 'filters' | 'onChange'>) {
  return (
    <>
      {filters.map((f, i) =>
        f.kind === 'toggle' && f.options[0] && f.group ? (
          filters[i - 1]?.kind === 'toggle' &&
          filters[i - 1]?.group === f.group ? null : (
            <span key={f.id} className="ds-filter" data-group="toggle">
              <span className="ds-filter__name" aria-hidden="true">
                {f.group}
              </span>
              <span className="ds-chips" role="group" aria-label={f.group}>
                {toggleRun(filters, i).map((g) => (
                  <ToggleChip key={g.id} f={g} onChange={onChange} />
                ))}
              </span>
            </span>
          )
        ) : f.kind === 'toggle' && f.options[0] ? (
          <ToggleChip key={f.id} f={f} onChange={onChange} />
        ) : f.kind === 'chips' ? (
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
  const { label, filters, onChange, search, extra, fold = true } = props;
  const count = props.dedupeCount ? visibleCount(props.count, filters) : props.count;
  const { on, clear } = useFilterControls(props);
  const rowMax = fold ? FILTERS_IN_ROW : filters.length;
  const [open, setOpen] = useState(false);
  const panel = useId();
  const inRow = filters.length > rowMax ? filters.slice(0, rowMax) : filters;
  const folded = filters.length > rowMax ? filters.slice(rowMax) : [];
  const foldedOn = folded.filter((f) => f.value && f.allLabel !== undefined).length;
  return (
    <div className="ds-filter-bar">
      <ListToolbar
        label={label}
        search={search ? <SearchSlot search={search} /> : undefined}
        filters={
          <>
            <FilterControls filters={inRow} onChange={onChange} />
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
          <FilterControls filters={folded} onChange={onChange} />
        </div>
      ) : null}
    </div>
  );
}

/** A phone (under 700 px): one folded line, the controls open in place under it. */
function PhoneFilterBar(props: FilterBarProps) {
  const { label, filters, onChange, search, extra } = props;
  const count = props.dedupeCount ? visibleCount(props.count, filters) : props.count;
  const words = props.words ?? DEFAULT_FILTER_BAR_WORDS;
  const { optional, on, clear } = useFilterControls(props);
  const panelId = useId();
  const key =
    props.openKey ??
    `${typeof window === 'undefined' ? '' : window.location.pathname} ${label}`;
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

/** One filter that is on, as a small chip that turns it off (the one `Chip`, LOOK226). */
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
    <Chip removes clip name={name} tip={text} onPress={onPress}>
      {text}
    </Chip>
  );
}
