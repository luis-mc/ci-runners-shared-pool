// Concept 09, Command Deck: small shared parts inside this folder only (tone, meter, panel, restacking table).
import type { CSSProperties, ReactNode } from 'react';
import type { JobState, MachineState, Severity, Ui } from '../../data.ts';

export type Tone = 'done' | 'needs-you' | 'problem' | 'note' | 'quiet';

export const JOB_GLYPH: Record<JobState, [string, Tone]> = {
  queued: ['◌', 'quiet'],
  running: ['▶', 'note'],
  succeeded: ['✓', 'done'],
  failed: ['✕', 'problem'],
  cancelled: ['⊘', 'quiet'],
};

export const MACHINE_GLYPH: Record<MachineState, [string, Tone]> = {
  online: ['●', 'done'],
  busy: ['◐', 'note'],
  drained: ['‖', 'needs-you'],
  offline: ['▲', 'needs-you'],
};

export const SEVERITY_GLYPH: Record<Severity, [string, Tone]> = {
  problem: ['✕', 'problem'],
  'needs-you': ['▲', 'needs-you'],
  note: ['◆', 'note'],
};

/** A state: always a glyph and a word, the tone only colours them. */
export function State({
  glyph,
  tone,
  children,
  live,
}: {
  glyph: string;
  tone: Tone;
  children: ReactNode;
  live?: boolean | undefined;
}) {
  return (
    <span className={`c09-state c09-state--${tone}${live ? ' c09-state--live' : ''}`}>
      <span className="c09-state__glyph" aria-hidden="true">
        {glyph}
      </span>
      <span>{children}</span>
    </span>
  );
}

/** A thin bar: the value as a CSS variable, an optional budget tick. Text next to it carries the number. */
export function Meter({
  pct,
  budget,
  tone = 'quiet',
}: {
  pct: number;
  budget?: number | undefined;
  tone?: Tone | undefined;
}) {
  const vars = {
    '--c09-pct': `${Math.min(100, Math.max(0, pct))}%`,
    ...(budget === undefined ? {} : { '--c09-budget': `${budget}%` }),
  } as CSSProperties;
  return (
    <span className={`c09-meter c09-meter--${tone}`} style={vars} aria-hidden="true">
      <span className="c09-meter__fill" />
      {budget === undefined ? null : <span className="c09-meter__tick" />}
    </span>
  );
}

/** A panel of the deck: a focus-able section with a heading line, no outline until it has focus. */
export function Panel({
  id,
  title,
  glyph,
  count,
  tone,
  aside,
  wide,
  children,
}: {
  id: string;
  title: string;
  glyph: string;
  count?: number | string | undefined;
  tone?: Tone | undefined;
  aside?: ReactNode | undefined;
  wide?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`c09-panel${tone ? ` c09-panel--${tone}` : ''}${wide ? ' c09-panel--wide' : ''}`}
      aria-labelledby={`${id}-h`}
      tabIndex={0}
      data-c09-panel=""
    >
      <div className="c09-panel__head">
        <h2 id={`${id}-h`} className="c09-panel__title">
          <span className="c09-panel__glyph" aria-hidden="true">
            {glyph}
          </span>
          {title}
          {count === undefined ? null : <span className="c09-panel__count">{count}</span>}
        </h2>
        {aside ? <div className="c09-panel__aside">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** A label/value row list. */
export function Facts({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="c09-facts">
      {rows.map(([k, v]) => (
        <div key={k} className="c09-facts__row">
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface Col<T> {
  key: string;
  label: string;
  cell: (row: T) => ReactNode;
  num?: boolean | undefined;
  /** The first column: a row header. */
  head?: boolean | undefined;
  /** Hidden from the restacked phone card (still in the table). */
  wideOnly?: boolean | undefined;
}

/** A real table that restacks into label/value cards on a narrow screen. */
export function Table<T>({
  caption,
  cols,
  rows,
  rowKey,
  rowTone,
}: {
  caption: string;
  cols: readonly Col<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  rowTone?: (row: T) => Tone | undefined;
}) {
  return (
    <table className="c09-table">
      <caption className="kit-sr">{caption}</caption>
      <thead>
        <tr>
          {cols.map((c) => (
            <th key={c.key} scope="col" className={c.num ? 'c09-num' : undefined}>
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const t = rowTone?.(r);
          return (
            <tr key={rowKey(r)} className={t ? `c09-row--${t}` : undefined}>
              {cols.map((c) =>
                c.head ? (
                  <th key={c.key} scope="row" data-label={c.label}>
                    {c.cell(r)}
                  </th>
                ) : (
                  <td
                    key={c.key}
                    data-label={c.label}
                    className={
                      [c.num ? 'c09-num' : '', c.wideOnly ? 'c09-wide-only' : '']
                        .join(' ')
                        .trim() || undefined
                    }
                  >
                    {c.cell(r)}
                  </td>
                ),
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The page filter (`/`): a real search field, a clear button, and the count it shows. */
export function Filter({
  ui,
  label,
  placeholder,
  value,
  onChange,
  shown,
  total,
}: {
  ui: Ui;
  label: string;
  placeholder?: string | undefined;
  value: string;
  onChange: (v: string) => void;
  shown: number;
  total: number;
}) {
  return (
    <div className={`c09-filter${value ? ' c09-filter--on' : ''}`} role="search">
      <label className="c09-filter__label" htmlFor="c09-filter">
        <kbd aria-hidden="true">/</kbd>
        <span>{label}</span>
      </label>
      <input
        id="c09-filter"
        className="c09-filter__input"
        type="search"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('');
            e.currentTarget.blur();
          }
        }}
      />
      <span className="c09-filter__count" aria-live="polite">
        {shown} / {total}
      </span>
      {value ? (
        <button
          type="button"
          className="c09-btn c09-btn--quiet"
          onClick={() => onChange('')}
        >
          {ui.actions.clear}
        </button>
      ) : null}
    </div>
  );
}

export const has = (needle: string, ...hay: (string | null | undefined)[]) => {
  const n = needle.trim().toLowerCase();
  if (!n) return true;
  return hay.some((h) => (h ?? '').toLowerCase().includes(n));
};
