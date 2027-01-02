// Component 38: the command palette (UX-31, UX-57). `placement: dialog` is the list the shell shows inside its
// dialog (the same search box over a filtered list as SearchList). `placement: inline` is a command line that sits
// in the frame: a combobox with the list open under it. Typing filters, Down and Up move, Enter chooses, Escape
// closes. `nodes` are the things of the pool (a machine, a runner, a slot, a job): they are found by name and by
// their hint, and a result says what it is in a quiet word.
import { useId, useMemo, useRef, useState } from 'react';
import { CaretInput } from './CaretInput';
import { SearchList, type SearchListItem } from './SearchList';

export type PaletteKind = 'command' | 'node';

export interface PaletteItem extends SearchListItem {
  /** A command runs; a node opens the page of the thing. Default `command`. */
  kind?: PaletteKind | undefined;
}

export const PALETTE_WORDS = {
  kind: { command: 'command', node: 'node' },
  empty: 'Nothing matches. Clear the search to see everything.',
  hint: 'Type to search. Down and Up move. Enter chooses. Escape closes.',
} as const;

const match = (it: PaletteItem, needle: string): boolean =>
  needle === '' ||
  it.label.toLowerCase().includes(needle) ||
  (it.hint ?? '').toLowerCase().includes(needle);

export interface CommandPaletteProps {
  /** The name of the search box. */
  label: string;
  /** The areas and commands. */
  commands: readonly PaletteItem[];
  /** The things of the pool, found by name. */
  nodes?: readonly PaletteItem[] | undefined;
  /** Called with the id and kind of the chosen result. */
  onPick: (id: string, kind: PaletteKind) => void;
  /** `dialog` (default) lists inside the shell's overlay; `inline` is a command line in the frame. */
  placement?: 'dialog' | 'inline' | undefined;
  empty?: string | undefined;
  max?: number | undefined;
  autoFocus?: boolean | undefined;
}

export function CommandPalette({
  label,
  commands,
  nodes = [],
  onPick,
  placement = 'dialog',
  empty = PALETTE_WORDS.empty,
  max = 12,
  autoFocus = false,
}: CommandPaletteProps) {
  const all = useMemo<PaletteItem[]>(
    () => [
      ...commands.map((c) => ({ ...c, kind: 'command' as const })),
      ...nodes.map((n) => ({ ...n, kind: 'node' as const })),
    ],
    [commands, nodes],
  );
  const kindOf = (id: string): PaletteKind =>
    all.find((i) => i.id === id)?.kind ?? 'command';
  if (placement === 'dialog') {
    // The node search matches the hint too, so the dialog list is the same set with the kind in the hint.
    const items = all.map((i) => ({
      id: i.id,
      label: i.label,
      hint: [i.hint, PALETTE_WORDS.kind[i.kind ?? 'command']].filter(Boolean).join(' '),
    }));
    return (
      <SearchList
        items={items}
        label={label}
        empty={empty}
        max={max}
        autoFocus={autoFocus}
        onPick={(id) => onPick(id, kindOf(id))}
      />
    );
  }
  return (
    <InlinePalette
      label={label}
      all={all}
      onPick={onPick}
      empty={empty}
      max={max}
      autoFocus={autoFocus}
    />
  );
}

function InlinePalette({
  label,
  all,
  onPick,
  empty,
  max,
  autoFocus,
}: {
  label: string;
  all: readonly PaletteItem[];
  onPick: (id: string, kind: PaletteKind) => void;
  empty: string;
  max: number;
  autoFocus: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const needle = q.trim().toLowerCase();
  const shown = all.filter((i) => match(i, needle)).slice(0, max);
  const at = Math.min(active, Math.max(0, shown.length - 1));

  const choose = (it: PaletteItem | undefined) => {
    if (!it) return;
    onPick(it.id, it.kind ?? 'command');
    setOpen(false);
    setQ('');
    setActive(0);
  };

  return (
    <div className="ds-palette" data-placement="inline" data-layout-group>
      <CaretInput
        ref={input}
        className="ds-input"
        type="text"
        autoComplete="off"
        autoFocus={autoFocus}
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && shown[at] ? `${id}-o${at}` : undefined}
        placeholder={label}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive(Math.min(shown.length - 1, at + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive(Math.max(0, at - 1));
          } else if (e.key === 'Enter' && open) {
            e.preventDefault();
            choose(shown[at]);
          } else if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
        }}
      />
      {open ? (
        shown.length === 0 ? (
          <p className="ds-text" role="status">
            {empty}
          </p>
        ) : (
          <ul id={`${id}-list`} className="ds-results" role="listbox" aria-label={label}>
            {shown.map((it, i) => (
              <li
                key={`${it.kind}:${it.id}`}
                id={`${id}-o${i}`}
                role="option"
                aria-selected={i === at}
                data-kind={it.kind}
              >
                <button
                  type="button"
                  className="ds-results__item"
                  data-active={i === at || undefined}
                  tabIndex={-1}
                  // The input keeps focus: a press must not blur it before the click lands.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(it)}
                >
                  {it.label}
                  <span className="ds-results__hint">
                    {' '}
                    {[it.hint, PALETTE_WORDS.kind[it.kind ?? 'command']]
                      .filter(Boolean)
                      .join(' ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}
