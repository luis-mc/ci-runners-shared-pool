// Concept 05 parts: the one data table every screen is made of, plus filter chips, the strip and the action bar.
// Words come from ConceptProps (data.ts); this file holds glyphs and numbers only.
import { useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Ui } from '../../data.ts';

export type Tone = 'done' | 'needs-you' | 'problem' | 'note' | 'muted';

export const GLYPH: Record<Tone, string> = {
  done: '●',
  'needs-you': '▲',
  problem: '✕',
  note: '◐',
  muted: '◌',
};

export interface Col<T> {
  id: string;
  label: string;
  /** Right-aligned tabular numbers. */
  num?: boolean;
  /** Long text that may wrap; other cells stay on one line. */
  wrap?: boolean;
  /** A sort key; without it the column is not sortable. */
  sort?: (r: T) => string | number;
  cell: (r: T) => ReactNode;
}

interface TableProps<T> {
  /** The id of the heading that names the table. */
  labelledBy: string;
  ui: Ui;
  rows: readonly T[];
  /** The first column: the human name, a row header. */
  name: Col<T>;
  cols: readonly Col<T>[];
  rowKey: (r: T) => string;
  tone: (r: T) => Tone;
  /** Show the column chooser. */
  chooser?: boolean;
  /** Columns hidden to begin with. */
  hidden?: readonly string[];
  selected?: string | null;
  onSelect?: (key: string | null) => void;
  /** What shows when there is no row. */
  empty: string;
  defaultSort?: { id: string; dir: 1 | -1 };
}

export function DataTable<T>(p: TableProps<T>) {
  const uid = useId();
  const [hidden, setHidden] = useState<readonly string[]>(p.hidden ?? []);
  const [sort, setSort] = useState<{ id: string; dir: 1 | -1 } | null>(
    p.defaultSort ?? null,
  );
  const all = useMemo(() => [p.name, ...p.cols], [p.name, p.cols]);
  const shown = p.cols.filter((c) => !hidden.includes(c.id));
  const rows = useMemo(() => {
    const col = sort ? all.find((c) => c.id === sort.id) : undefined;
    if (!sort || !col?.sort) return p.rows;
    const key = col.sort;
    return [...p.rows].sort((a, b) => {
      const x = key(a);
      const y = key(b);
      const r =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : `${x}`.localeCompare(`${y}`);
      return r * sort.dir;
    });
  }, [p.rows, sort, all]);

  const header = (c: Col<T>) => {
    const on = sort?.id === c.id;
    const th = (
      <th
        key={c.id}
        scope="col"
        className={c.num ? 'c05-num' : undefined}
        aria-sort={on ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
      >
        {c.sort ? (
          <button
            type="button"
            className="c05-sorter"
            onClick={() =>
              setSort(
                on ? { id: c.id, dir: sort.dir === 1 ? -1 : 1 } : { id: c.id, dir: 1 },
              )
            }
          >
            {c.label}
            <span aria-hidden="true" className="c05-caret">
              {on ? (sort.dir === 1 ? '▲' : '▼') : ''}
            </span>
          </button>
        ) : (
          c.label
        )}
      </th>
    );
    return th;
  };

  return (
    <div className="c05-tablewrap">
      <div className="c05-tools">
        {p.chooser ? (
          <div className="c05-chips" role="group" aria-labelledby={`${uid}-cols`}>
            <span id={`${uid}-cols`} className="c05-toolglyph" aria-hidden="true">
              ▤
            </span>
            {p.cols.map((c) => {
              const on = !hidden.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className="c05-chip"
                  aria-pressed={on}
                  onClick={() =>
                    setHidden(on ? [...hidden, c.id] : hidden.filter((h) => h !== c.id))
                  }
                >
                  <span aria-hidden="true">{on ? '☑' : '☐'}</span> {c.label}
                </button>
              );
            })}
          </div>
        ) : null}
        <label className="c05-sortpick">
          <span aria-hidden="true">⇅</span>
          <select
            value={sort?.id ?? ''}
            onChange={(e) =>
              setSort(e.target.value ? { id: e.target.value, dir: sort?.dir ?? 1 } : null)
            }
          >
            <option value="">{p.ui.actions.sort}</option>
            {all
              .filter((c) => c.sort)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
          </select>
        </label>
      </div>
      <table className="c05-table" aria-labelledby={p.labelledBy}>
        <thead>
          <tr>
            <th scope="col" className="c05-tonecol">
              <span className="kit-sr">{p.ui.columns.status}</span>
            </th>
            {header(p.name)}
            {shown.map(header)}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr className="c05-emptyrow">
              <td colSpan={shown.length + 2}>{p.empty}</td>
            </tr>
          ) : (
            rows.map((r) => {
              const key = p.rowKey(r);
              const t = p.tone(r);
              const sel = p.selected === key;
              return (
                <tr
                  key={key}
                  className={`c05-row c05-tone-${t}`}
                  data-selected={sel || undefined}
                >
                  <td className="c05-tonecol" data-label="">
                    {p.onSelect ? (
                      <button
                        type="button"
                        className="c05-pick"
                        aria-pressed={sel}
                        aria-labelledby={`${uid}-${key}`}
                        onClick={() => p.onSelect?.(sel ? null : key)}
                      >
                        <span aria-hidden="true">{GLYPH[t]}</span>
                      </button>
                    ) : (
                      <span aria-hidden="true" className="c05-glyph">
                        {GLYPH[t]}
                      </span>
                    )}
                  </td>
                  <th scope="row" id={`${uid}-${key}`}>
                    {p.name.cell(r)}
                  </th>
                  {shown.map((c) => (
                    <td
                      key={c.id}
                      data-label={c.label}
                      className={
                        [c.num ? 'c05-num' : '', c.wrap ? 'c05-wrap' : '']
                          .join(' ')
                          .trim() || undefined
                      }
                    >
                      {c.cell(r)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export interface Chip {
  id: string;
  label: string;
}

/** One line of filter chips; the active one is reverse video with a mark. */
export function Chips({
  chips,
  value,
  onChange,
  labelledBy,
}: {
  chips: readonly Chip[];
  value: string;
  onChange: (id: string) => void;
  labelledBy: string;
}) {
  return (
    <div className="c05-chips" role="group" aria-labelledby={labelledBy}>
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="c05-chip"
          aria-pressed={value === c.id}
          onClick={() => onChange(c.id)}
        >
          <span aria-hidden="true">{value === c.id ? '◉' : '○'}</span> {c.label}
        </button>
      ))}
    </div>
  );
}

/** One line of numbers above a table: label over value, no boxes. */
export function Strip({
  items,
}: {
  items: readonly (readonly [string, string, (Tone | undefined)?])[];
}) {
  return (
    <dl className="c05-strip">
      {items.map(([k, v, t]) => (
        <div key={k} className={t ? `c05-tone-${t}` : undefined}>
          <dt>{k}</dt>
          <dd>
            {t ? (
              <span aria-hidden="true" className="c05-glyph">
                {GLYPH[t]}{' '}
              </span>
            ) : null}
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The bottom bar: a count on the left, the page actions on the right. */
export function ActionBar({ count, children }: { count: string; children?: ReactNode }) {
  return (
    <div className="c05-bar">
      <span className="c05-bar-count">{count}</span>
      <div className="c05-bar-actions">{children}</div>
    </div>
  );
}
