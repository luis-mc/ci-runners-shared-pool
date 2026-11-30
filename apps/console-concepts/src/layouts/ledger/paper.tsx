// The paper of Ledger: a slip, an item with its dot leader, rules, a total, a stamp, a wide sheet and a table that
// restacks into items on a phone. No words here: every word is given by the caller from data.ts.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { MachineState } from '../../data.ts';
import type { LayoutProps } from '../../screens.ts';

/** What every slip needs from the page: the layout's props and a way to pin a row on the spike. */
export interface Pin {
  id: string;
  title: string;
  lines: readonly (readonly [string, string])[];
  open: { label: string; to: string } | null;
}
export interface LedgerCtx {
  props: LayoutProps;
  /** `HH:MM` of the data, for the foot lines. */
  time: string;
  pinned: Pin | null;
  pin: (p: Pin | null) => void;
}
export const Ctx = createContext<LedgerCtx | null>(null);
export function useLedger(): LedgerCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('no ledger context');
  return v;
}

/** The state classes of the layout; a state is always a glyph and a word too. */
export type Kind = 'ok' | 'info' | 'waiting' | 'problem' | 'note' | 'off' | 'plain';

export const KIND_OF_TONE = {
  ok: 'ok',
  info: 'info',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'info',
  money: 'ok',
} as const;

export const GLYPH: Record<string, string> = {
  running: '▶',
  starting: '◔',
  queued: '◷',
  reserved: '◷',
  succeeded: '✓',
  failed: '✗',
  timed_out: '✗',
  lost: '✗',
  cancelled: '⊘',
};
export const KIND_OF_JOB: Record<string, Kind> = {
  running: 'info',
  starting: 'info',
  queued: 'waiting',
  reserved: 'waiting',
  succeeded: 'ok',
  failed: 'problem',
  timed_out: 'problem',
  lost: 'problem',
  cancelled: 'off',
};
export const MACHINE_GLYPH: Record<MachineState, string> = {
  online: '✓',
  busy: '●',
  drained: '◌',
  offline: '○',
};
export const MACHINE_KIND: Record<MachineState, Kind> = {
  online: 'ok',
  busy: 'plain',
  drained: 'waiting',
  offline: 'off',
};

/** A state: its glyph, then its word. */
export function State({
  kind,
  glyph,
  children,
}: {
  kind: Kind;
  glyph: string;
  children: ReactNode;
}) {
  return (
    <span className="lg-state" data-kind={kind}>
      <span aria-hidden="true">{glyph}</span> {children}
    </span>
  );
}

/** A stamp: the real state word and its glyph, tilted. The word is shown in upper case by CSS. */
export function Stamp({
  kind,
  glyph,
  small,
  children,
}: {
  kind: Kind;
  glyph: string;
  small?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <span className="lg-stamp" data-kind={kind} data-small={small ? '' : undefined}>
      <span aria-hidden="true">{glyph}</span> {children}
    </span>
  );
}

/** The three rules of the roll, drawn with borders. */
export function Rule({ kind = 'single' }: { kind?: 'single' | 'double' | 'dots' }) {
  return <hr className="lg-rule" data-kind={kind} aria-hidden="true" />;
}

/** A total line: the double rule, then the label and its number. */
export function Total({
  label,
  value,
  big,
}: {
  label?: string | undefined;
  value: ReactNode;
  big?: boolean;
}) {
  return (
    <>
      <Rule kind="double" />
      <p className="lg-total" data-big={big ? '' : undefined}>
        {label ? <span>{label}</span> : null}
        <b key={String(value)} className="lg-total__n">
          {value}
        </b>
      </p>
    </>
  );
}

/** Name, dot leader, value on the right edge. */
export function Row({
  name,
  value,
  strong,
}: {
  name: ReactNode;
  value?: ReactNode;
  strong?: boolean;
}) {
  return (
    <span className="lg-row" data-strong={strong ? '' : undefined}>
      <span className="lg-row__name">{name}</span>
      {value === undefined || value === null ? null : (
        <>
          <i className="lg-lead" aria-hidden="true" />
          <span className="lg-row__val">{value}</span>
        </>
      )}
    </span>
  );
}

/** An item of a slip. A link or a button when it opens something: the whole line is the target. */
export function Item({
  name,
  value,
  detail,
  to,
  onClick,
  pressed,
  dim,
  strong = true,
  children,
}: {
  name: ReactNode;
  value?: ReactNode;
  detail?: ReactNode;
  to?: string | null;
  onClick?: () => void;
  pressed?: boolean;
  dim?: boolean;
  strong?: boolean;
  children?: ReactNode;
}) {
  const head = <Row name={name} value={value} strong={strong} />;
  const body = (
    <>
      {head}
      {detail ? <span className="lg-detail">{detail}</span> : null}
    </>
  );
  let target: ReactNode = <div className="lg-item__t">{body}</div>;
  if (to) {
    target = (
      <Link className="lg-item__t" to={to}>
        {body}
      </Link>
    );
  } else if (onClick) {
    target = (
      <button
        type="button"
        className="lg-item__t"
        aria-pressed={pressed}
        onClick={onClick}
      >
        {body}
      </button>
    );
  }
  return (
    <li
      className="lg-item"
      data-dim={dim ? '' : undefined}
      data-selected={pressed ? '' : undefined}
    >
      {target}
      {children}
    </li>
  );
}

export function Items({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className="lg-items" aria-label={label}>
      {children}
    </ul>
  );
}

/** The sentence of an empty list, centred between two dotted rules. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="lg-empty">
      <Rule kind="dots" />
      <p>{children}</p>
      <Rule kind="dots" />
    </div>
  );
}

/** The cli of a section: printed under the title; activating it copies it. */
export function Cli({ cli }: { cli: string | null | undefined }) {
  const { props } = useLedger();
  if (!cli) return null;
  return (
    <button
      type="button"
      className="lg-cli"
      title={props.ui.actions.copy}
      aria-label={`${props.ui.actions.copy}: ${cli}`}
      onClick={() => {
        void navigator.clipboard?.writeText(cli).catch(() => undefined);
      }}
    >
      {cli}
    </button>
  );
}

/** A slip: one section of the real page. */
export function Slip({
  id,
  n,
  title,
  count,
  cli,
  stamp,
  top,
  children,
  className,
}: {
  id: string;
  /** Printed before the title; the slip's order on the page is also kept by a CSS counter. */
  n?: string;
  title: string;
  count?: number | null;
  cli?: string | null;
  stamp?: ReactNode;
  top?: 'problem' | undefined;
  children: ReactNode;
  className?: string;
}) {
  const { time } = useLedger();
  return (
    <section
      className={`lg-slip ${className ?? ''}`}
      aria-labelledby={`${id}-h`}
      id={id}
      data-top={top}
      data-time={time}
      data-has-stamp={stamp ? '' : undefined}
    >
      <header className="lg-slip__head">
        <h2 id={`${id}-h`}>
          {n ? <span className="lg-no">{n} </span> : null}
          {title}
          {count === null || count === undefined ? null : (
            <span className="lg-count"> {count}</span>
          )}
        </h2>
        {stamp}
      </header>
      <Cli cli={cli} />
      <Rule />
      {children}
      <p className="lg-foot" aria-hidden="true" />
    </section>
  );
}

/** A wide sheet: straight edges, feed holes in the margins. It spans every column. */
export function Wide({
  id,
  title,
  count,
  cli,
  actions,
  children,
}: {
  id: string;
  title?: string;
  count?: number | null;
  cli?: string | null;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="lg-wide" aria-labelledby={title ? `${id}-h` : undefined} id={id}>
      {title || actions ? (
        <header className="lg-wide__head">
          {title ? (
            <h2 id={`${id}-h`}>
              {title}
              {count === null || count === undefined ? null : (
                <span className="lg-count"> {count}</span>
              )}
            </h2>
          ) : null}
          <Cli cli={cli} />
          {actions ? <div className="lg-wide__actions">{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** Tear-off tabs: the state chips. One may be pressed. */
export function Tabs({
  label,
  tabs,
  value,
  onPick,
}: {
  label: string;
  tabs: readonly { id: string; label: string; count?: number | null }[];
  value: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="lg-tabs">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className="lg-tab"
          aria-pressed={t.id === value}
          onClick={() => onPick(t.id)}
        >
          {t.label}
          {t.count === null || t.count === undefined ? '' : ` ${t.count}`}
        </button>
      ))}
    </div>
  );
}

/** A real table that restacks into items on a phone (the cell label is printed from `data-label`). */
export function Grid({
  caption,
  columns,
  rows,
  rowKey,
  selected,
  stack,
}: {
  stack?: boolean;
  caption: string;
  columns: readonly { id: string; label: string }[];
  rows: readonly { cells: readonly ReactNode[]; mark?: string }[];
  rowKey: (i: number) => string;
  selected?: string | null | undefined;
}) {
  return (
    <table className="lg-table" data-stack={stack ? '' : undefined}>
      <caption className="lg-sr">{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.id} scope="col">
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={rowKey(i)} data-selected={selected === rowKey(i) ? '' : undefined}>
            {r.cells.map((cell, j) =>
              j === 0 ? (
                <th key={columns[j]?.id ?? j} scope="row" data-label={columns[j]?.label}>
                  {cell}
                </th>
              ) : (
                <td key={columns[j]?.id ?? j} data-label={columns[j]?.label}>
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Block meter: filled and empty cells, an optional budget mark `│`, and the numbers printed after it. */
export function Blocks({
  percent,
  mark,
  cells = 8,
  over,
}: {
  percent: number | null;
  mark?: number;
  cells?: number;
  over?: boolean;
}) {
  const full = percent === null ? 0 : Math.round((Math.min(percent, 100) / 100) * cells);
  const m = mark === undefined ? -1 : Math.min(cells, Math.round((mark / 100) * cells));
  const out: ReactNode[] = [];
  for (let i = 0; i <= cells; i += 1) {
    if (i === m) out.push(<span key={`m${i}`}>│</span>);
    if (i < cells) out.push(i < full ? '▓' : '░');
  }
  return (
    <span className="lg-blocks" data-over={over ? '' : undefined} aria-hidden="true">
      {out.map((x, i) => (typeof x === 'string' ? <span key={i}>{x}</span> : x))}
    </span>
  );
}

/** Slot cells: `■` busy, `□` free. */
export function Slots({ used, total }: { used: number; total: number }) {
  return (
    <span className="lg-slots" aria-hidden="true">
      {'■'.repeat(Math.min(used, total))}
      <span>{'□'.repeat(Math.max(0, total - used))}</span>
    </span>
  );
}

/** A button or a link that looks like one. */
export function Btn({
  to,
  onClick,
  primary,
  danger,
  disabled,
  type = 'button',
  children,
}: {
  to?: string | null;
  onClick?: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
  children: ReactNode;
}) {
  const cls = `lg-btn${primary ? ' lg-btn--primary' : ''}${danger ? ' lg-btn--danger' : ''}`;
  if (to && !disabled)
    return (
      <Link className={cls} to={to}>
        {children}
      </Link>
    );
  return (
    <button
      type={type}
      className={cls}
      disabled={disabled}
      aria-disabled={disabled ? 'true' : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A text link to a prototype page, or an inert item when the prototype has none. */
export function PageLink({
  item,
  href,
}: {
  item: { label: string; screen: Parameters<LayoutProps['href']>[0] | null };
  href: LayoutProps['href'];
}) {
  if (item.screen === null)
    return (
      <span className="lg-link" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="lg-link" to={href(item.screen)}>
      {item.label}
    </Link>
  );
}

/** A local on/off state. */
export function useFlag(start = false): [boolean, () => void] {
  const [v, set] = useState(start);
  return [v, () => set((x) => !x)];
}
