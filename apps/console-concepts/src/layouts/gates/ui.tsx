// Gate Board: the small parts of the frame and the screens (panel, folded panel, counter bar, state words, page link,
// primary button, foot slots). Words come from data.ts; nothing here writes one.
import { createContext, useContext, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { PageLink, Tile, Tone } from '../../data.ts';
import type { P } from './trace.tsx';

// ---------------------------------------------------------------------------------------------- foot slots

interface Slots {
  primary: HTMLElement | null;
  foot: HTMLElement | null;
}
export const SlotsContext = createContext<Slots>({ primary: null, foot: null });

/** The primary action: in the tool line on a wide window, in a bar above the command line on a phone. */
export function Primary({
  children,
  to,
  onClick,
  disabled,
  title,
  busy,
}: {
  children: ReactNode;
  to?: string | null;
  onClick?: () => void;
  disabled?: boolean;
  title?: string;
  busy?: boolean;
}) {
  const { primary } = useContext(SlotsContext);
  const make = (cls: string) =>
    to && !disabled ? (
      <Link className={`gb-btn gb-btn--primary ${cls}`} to={to}>
        {children}
      </Link>
    ) : (
      <button
        type="button"
        className={`gb-btn gb-btn--primary ${cls}`}
        disabled={disabled || !onClick}
        aria-busy={busy ? 'true' : undefined}
        title={title}
        onClick={onClick}
      >
        {children}
      </button>
    );
  return (
    <>
      {make('gb-primary--tool')}
      {primary ? createPortal(make('gb-primary--bar'), primary) : null}
    </>
  );
}

/** Something that takes the place of the command line (the save bar, the selection bar). */
export function FootBar({ children }: { children: ReactNode }) {
  const { foot } = useContext(SlotsContext);
  return foot
    ? createPortal(<div className="gb-foot__custom">{children}</div>, foot)
    : null;
}

// ---------------------------------------------------------------------------------------------- words and glyphs

export const TONE_ROLE: Record<Tone, string> = {
  ok: 'ok',
  info: 'note',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'info',
  money: 'ok',
};

const TONE_MARK: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

/** A state as glyph and word, in its colour (a table cell or a line). */
export function State({
  tone,
  glyph,
  children,
}: {
  tone: Tone;
  glyph?: string | undefined;
  children: ReactNode;
}) {
  return (
    <span className="gb-state" data-tone={TONE_ROLE[tone]}>
      <span aria-hidden="true">{glyph ?? TONE_MARK[tone]}</span> {children}
    </span>
  );
}

export const JOB_GLYPH: Record<string, string> = {
  queued: '◷',
  reserved: '◆',
  starting: '◔',
  running: '●',
  succeeded: '✓',
  failed: '✕',
  timed_out: '✕',
  lost: '✕',
  cancelled: '○',
};

/** The glyph and the tone of a machine state word of `ui.machineState`. */
export function machineMark(p: P, word: string): { glyph: string; tone: Tone } {
  const entry = Object.entries(p.ui.machineState).find(([, w]) => w === word)?.[0];
  switch (entry) {
    case 'online':
      return { glyph: '✓', tone: 'ok' };
    case 'busy':
      return { glyph: '▶', tone: 'info' };
    case 'drained':
      return { glyph: '◷', tone: 'warn' };
    default:
      return { glyph: '○', tone: 'off' };
  }
}

// ---------------------------------------------------------------------------------------------- links

/** A link to a screen, or an inert word when the prototype has no such page. */
export function PageLinkItem({
  item,
  p,
  className,
}: {
  item: PageLink;
  p: P;
  className?: string;
}) {
  if (!item.screen)
    return (
      <span
        className={`gb-link gb-link--off ${className ?? ''}`}
        aria-disabled="true"
        title={p.ui.shell.notBuilt}
      >
        {item.label}
      </span>
    );
  return (
    <Link className={`gb-link ${className ?? ''}`} to={p.href(item.screen)}>
      {item.label}
    </Link>
  );
}

/** A plain button that is a link to a screen (or inert). */
export function LinkButton({
  item,
  p,
  className,
}: {
  item: PageLink;
  p: P;
  className?: string;
}) {
  if (!item.screen)
    return (
      <button
        type="button"
        className={`gb-btn ${className ?? ''}`}
        disabled
        title={p.ui.shell.notBuilt}
      >
        {item.label}
      </button>
    );
  return (
    <Link className={`gb-btn ${className ?? ''}`} to={p.href(item.screen)}>
      {item.label}
    </Link>
  );
}

// ---------------------------------------------------------------------------------------------- panels

export function Panel({
  id,
  title,
  count,
  cli,
  hint,
  alert,
  flush,
  tools,
  className,
  children,
}: {
  id: string;
  title: ReactNode;
  count?: number | string | null;
  cli?: string | null;
  hint?: string | null;
  alert?: 'waiting' | 'problem' | false | undefined;
  flush?: boolean;
  tools?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <section
      className={`gb-panel ${className ?? ''}`}
      aria-labelledby={`${id}-h`}
      data-alert={alert || undefined}
      data-flush={flush ? 'true' : undefined}
    >
      <header className="gb-panel__head">
        <h2 id={`${id}-h`} className="gb-panel__t">
          {title}
          {count !== null && count !== undefined ? (
            <span className="gb-panel__n"> {count}</span>
          ) : null}
        </h2>
        {tools ? <div className="gb-panel__tools">{tools}</div> : null}
        {cli ? (
          <span className="gb-cli-text">
            <span aria-hidden="true">❯</span> {cli}
          </span>
        ) : null}
      </header>
      <div className="gb-panel__body">
        {hint ? <p className="gb-hint">{hint}</p> : null}
        {children}
      </div>
    </section>
  );
}

/** A section that is empty, or that a shared part already shows: one line that opens in place. */
export function Folded({
  id,
  title,
  count,
  summary,
  children,
}: {
  id: string;
  title: string;
  count: number | null;
  summary?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="gb-folded" aria-labelledby={`${id}-h`} data-open={open}>
      <h2 id={`${id}-h`} className="gb-folded__h">
        <button
          type="button"
          className="gb-folded__b"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => setOpen((o) => !o)}
        >
          <span aria-hidden="true">{open ? '▾' : '▸'}</span>
          <span className="gb-panel__t">{title}</span>
          {count !== null ? <span className="gb-panel__n">{count}</span> : null}
          {summary ? <span className="gb-folded__s">{summary}</span> : null}
        </button>
      </h2>
      {open ? (
        <div id={`${id}-body`} className="gb-folded__body">
          {children}
        </div>
      ) : null}
    </section>
  );
}

/** A bar of counters in one panel: label, value and glyph, then the note. */
export function Counters({ tiles, p }: { tiles: readonly Tile[]; p: P }) {
  return (
    <ul className="gb-counters" style={{ '--n': tiles.length } as React.CSSProperties}>
      {tiles.map((t) => {
        const glyph = t.id === 'running' ? '▶' : t.id === 'no-runner' ? '✕' : undefined;
        const body = (
          <>
            <span className="gb-counter__l">{t.label}</span>
            <span className="gb-counter__v">
              <span aria-hidden="true">{glyph ?? TONE_MARK[t.tone]}</span> {t.value}
              {t.unit ? <span className="gb-counter__u"> {t.unit}</span> : null}
            </span>
            {t.note ? <span className="gb-counter__note">{t.note}</span> : null}
          </>
        );
        return (
          <li key={t.id} className="gb-counter" data-tone={TONE_ROLE[t.tone]}>
            {t.link?.screen ? (
              <Link to={p.href(t.link.screen)} title={t.link.label}>
                {body}
              </Link>
            ) : (
              <span>{body}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Text toggles with counts (the state filters). */
export function Toggles({
  label,
  chips,
}: {
  label: string;
  chips: readonly { id: string; label: string; count: number | null; current: boolean }[];
}) {
  const [on, setOn] = useState(chips.find((c) => c.current)?.id ?? chips[0]?.id);
  return (
    <div role="group" aria-label={label} className="gb-toggles">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="gb-toggle"
          aria-pressed={on === c.id}
          onClick={() => setOn(c.id)}
        >
          {c.label}
          {c.count !== null ? <span className="gb-toggle__n"> {c.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** A two or three part segmented control: square, the chosen part with a tick. */
export function Segmented({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: string; label: string }[];
  value: string;
  onChange?: (id: string) => void;
}) {
  const [local, setLocal] = useState(value);
  const cur = onChange ? value : local;
  return (
    <div role="group" aria-label={label} className="gb-seg">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className="gb-seg__b"
          aria-pressed={cur === o.id}
          onClick={() => (onChange ? onChange(o.id) : setLocal(o.id))}
        >
          {cur === o.id ? <span aria-hidden="true">✓ </span> : null}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The wide table of a screen: a real table; on a phone each row is a block that names its columns. */
export function Table({
  caption,
  columns,
  rows,
  className,
}: {
  caption: string;
  columns: readonly { id: string; label: string; num?: boolean }[];
  rows: readonly { id: string; tone?: string | undefined; cells: readonly ReactNode[] }[];
  className?: string;
}) {
  return (
    <table className={`gb-table ${className ?? ''}`}>
      <caption className="gb-sr">{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.id} scope="col" data-num={c.num ? 'true' : undefined}>
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} data-tone={r.tone}>
            {r.cells.map((cell, i) => (
              <td
                key={columns[i]?.id ?? i}
                data-label={columns[i]?.label}
                data-num={columns[i]?.num ? 'true' : undefined}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
