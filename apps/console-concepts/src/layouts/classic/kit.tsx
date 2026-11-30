// Small parts of the Classic layout: the pane with its title in the border, the folded pane, meters, status marks,
// tiles, the command copy button, the action bar slot. They hold no words: every word is passed in from the data.
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { JobState, Meter, PageLink, Tile, Tone } from '../../data.ts';
import type { ConceptProps } from '../../screens.ts';
import { usePrefs } from '../../kit/theme.tsx';

export type Href = ConceptProps['href'];

// ---------------------------------------------------------------------------------------------- roles

/** The colour role of a tone (section 9 of the sheet: `info` is the running blue, `time` and `money` the pink). */
export type Role = 'ok' | 'note' | 'waiting' | 'problem' | 'text-2' | 'info' | 'text-3';

export const TONE_ROLE: Record<Tone, Role> = {
  ok: 'ok',
  info: 'note',
  warn: 'waiting',
  problem: 'problem',
  off: 'text-2',
  time: 'info',
  money: 'info',
};

export const TONE_GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '▶',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

export const JOB_GLYPH: Record<JobState, string> = {
  queued: '◷',
  reserved: '◆',
  starting: '◔',
  running: '▶',
  succeeded: '✓',
  failed: '✕',
  timed_out: '✕',
  lost: '✕',
  cancelled: '○',
};

/** A glyph and a word in a colour role. Colour is never alone. */
export function Mark({
  role,
  glyph,
  children,
}: {
  role: Role;
  glyph: string;
  children?: ReactNode;
}) {
  return (
    <span className="cl-mark" data-role={role}>
      <span aria-hidden="true">{glyph}</span>
      {children === undefined ? null : <span> {children}</span>}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------- action bar

const ActionSlot = createContext<HTMLElement | null>(null);
export const ActionSlotProvider = ActionSlot.Provider;

/** Content for the fixed action bar above the foot bar. */
export function ActionBar({ children }: { children: ReactNode }) {
  const slot = useContext(ActionSlot);
  return slot ? createPortal(children, slot) : null;
}

// ---------------------------------------------------------------------------------------------- command

/** Copy a command; the button keeps its word. */
export function useCopy(text: string): () => void {
  return () => {
    try {
      void navigator.clipboard?.writeText(text);
    } catch {
      /* clipboard may be blocked: nothing to do in the prototype */
    }
  };
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const copy = useCopy(text);
  return (
    <button type="button" className="cl-btn cl-btn--text" onClick={copy}>
      {label}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- pane

export interface PaneProps {
  /** The pane number, 1 to 9. */
  n?: number;
  title: string;
  count?: number | null;
  /** The read-only command; it copies on click. */
  cli?: string | null;
  cliLabel?: string;
  hint?: string | null;
  /** `lead`: a coloured border (waiting or problem). Others have the divider colour. */
  tone?: 'waiting' | 'problem' | undefined;
  /** Controls at the right end of the head. */
  actions?: ReactNode;
  /** A folded pane: one line with this summary; the person opens it. */
  fold?: { summary: string; open?: boolean } | undefined;
  id?: string;
  className?: string;
  children?: ReactNode;
}

const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

export function Pane({
  n,
  title,
  count,
  cli,
  hint,
  tone,
  actions,
  fold,
  id,
  className,
  children,
}: PaneProps) {
  const auto = useId();
  const hid = `${id ?? auto}-h`;
  const [open, setOpen] = useState(fold?.open ?? false);
  const num = n === undefined ? null : (SUP[n] ?? String(n));
  const heading = (
    <>
      {num ? (
        <span className="cl-pane__n" aria-hidden="true">
          {num}
        </span>
      ) : null}
      <span className="cl-pane__title">{title}</span>
      {count === null || count === undefined ? null : (
        <span className="cl-pane__count">{count}</span>
      )}
    </>
  );
  if (fold && !open)
    return (
      <section
        className={`cl-fold ${className ?? ''}`}
        data-pane={n}
        aria-labelledby={hid}
      >
        <h2 id={hid} className="cl-fold__h" tabIndex={-1}>
          <button
            type="button"
            className="cl-fold__b"
            aria-expanded="false"
            onClick={() => setOpen(true)}
          >
            <span aria-hidden="true">▸</span>
            {heading}
            <span className="cl-fold__sum">{fold.summary}</span>
          </button>
        </h2>
      </section>
    );
  return (
    <section
      className={`cl-pane ${className ?? ''}`}
      data-tone={tone}
      data-pane={n}
      aria-labelledby={hid}
    >
      <div className="cl-pane__head">
        <h2 id={hid} className="cl-pane__h" tabIndex={-1}>
          {fold ? (
            <button
              type="button"
              className="cl-fold__x"
              aria-expanded="true"
              onClick={() => setOpen(false)}
            >
              <span aria-hidden="true">▾</span>
              {heading}
            </button>
          ) : (
            heading
          )}
        </h2>
        <span className="cl-pane__tools">
          {actions}
          {cli ? <CliText cli={cli} /> : null}
        </span>
      </div>
      {hint ? <p className="cl-hint">{hint}</p> : null}
      {children}
    </section>
  );
}

/** A command as it sits in a border: `❯ crsp job list`, copied on click. */
export function CliText({ cli }: { cli: string }) {
  const copy = useCopy(cli);
  return (
    <button type="button" className="cl-cli" onClick={copy} title={cli}>
      <span className="cl-prompt" aria-hidden="true">
        ❯
      </span>{' '}
      {cli}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- meters

/** Ten cells: full `█` or `⣿` in the tone colour, empty `▒` or `⣀`, a half cell `▌` for half or more of a cell. */
export function Meter10({ m, short }: { m: Meter; short?: string }) {
  const { graphs } = usePrefs();
  const p = m.percent;
  if (p === null)
    return (
      <span className="cl-meter" data-role="waiting">
        {short ? <span className="cl-meter__l">{short}</span> : null}
        <Mark role="waiting" glyph="◷">
          {m.text}
        </Mark>
      </span>
    );
  const cells = Math.max(0, Math.min(10, p / 10));
  const full = Math.floor(cells);
  const half = cells - full >= 0.5;
  const role: Role = p > 100 ? 'problem' : p >= 85 ? 'waiting' : 'ok';
  const f = graphs === 'dotted' ? '⣿' : '█';
  const e = graphs === 'dotted' ? '⣀' : '▒';
  const h = graphs === 'dotted' ? '⣤' : '▌';
  return (
    <span className="cl-meter" data-role={role}>
      {short ? <span className="cl-meter__l">{short}</span> : null}
      <span className="cl-meter__bar" role="img" aria-label={`${m.label} ${m.text}`}>
        <span className="cl-meter__full">{f.repeat(full)}</span>
        {half ? <span className="cl-meter__full">{h}</span> : null}
        <span className="cl-meter__empty">{e.repeat(10 - full - (half ? 1 : 0))}</span>
      </span>
      {m.text ? <span className="cl-meter__t">{m.text}</span> : null}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------- tiles

export function PageLinkText({ item, href }: { item: PageLink; href: Href }) {
  if (item.screen === null)
    return (
      <span className="cl-inert" aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className="cl-link" to={href(item.screen)}>
      {item.label}
    </Link>
  );
}

export function TileRow({
  tiles,
  href,
  className,
}: {
  tiles: readonly Tile[];
  href: Href;
  className?: string;
}) {
  return (
    <ul className={`cl-tiles ${className ?? ''}`}>
      {tiles.map((t) => {
        const body = (
          <>
            <span className="cl-tile__l">
              <span aria-hidden="true">{TONE_GLYPH[t.tone]}</span> {t.label}
            </span>
            <span className="cl-tile__v">
              {t.value}
              {t.unit ? <span className="cl-tile__u"> {t.unit}</span> : null}
            </span>
            {t.note ? <span className="cl-tile__n">{t.note}</span> : null}
          </>
        );
        const link = t.link;
        return (
          <li key={t.id} className="cl-tile" data-role={TONE_ROLE[t.tone]}>
            {link && link.screen ? (
              <Link className="cl-tile__a" to={href(link.screen)} aria-label={link.label}>
                {body}
              </Link>
            ) : (
              <div className="cl-tile__a">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Press a digit to move focus to the heading of the pane with that number. */
export function usePaneKeys(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(input|textarea|select)$/i.test(t.tagName)) return;
      if (!/^[1-9]$/.test(e.key)) return;
      const h = document.querySelector<HTMLElement>(`[data-pane="${e.key}"] h2`);
      if (h) {
        e.preventDefault();
        e.stopPropagation(); // the pane number wins over the review bar's screen keys
        h.focus();
        h.scrollIntoView({ block: 'center' });
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}

// ---------------------------------------------------------------------------------------------- machine states

/** The glyph and colour role of a machine state word (section 9). The word itself comes from `ui.machineState`. */
export function machineMark(
  word: string,
  words: Record<'online' | 'busy' | 'drained' | 'offline', string>,
): { glyph: string; role: Role } {
  if (word === words.busy) return { glyph: '▶', role: 'note' };
  if (word === words.online) return { glyph: '✓', role: 'ok' };
  if (word === words.drained) return { glyph: '◷', role: 'waiting' };
  return { glyph: '○', role: 'text-3' };
}

/** A real table that restacks on a phone: each cell carries its column head as `data-label`. */
export function DataTable({
  caption,
  columns,
  rows,
  className,
}: {
  caption: string;
  columns: readonly { id: string; label: string }[];
  rows: readonly { key: string; cells: ReactNode[]; bar?: boolean; extra?: ReactNode }[];
  className?: string;
}) {
  return (
    <table className={`cl-table ${className ?? ''}`}>
      <caption className="cl-sr">{caption}</caption>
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
        {rows.map((r) => (
          <FragmentRows key={r.key} columns={columns} row={r} />
        ))}
      </tbody>
    </table>
  );
}

function FragmentRows({
  columns,
  row,
}: {
  columns: readonly { id: string; label: string }[];
  row: { cells: ReactNode[]; bar?: boolean; extra?: ReactNode };
}) {
  return (
    <>
      <tr data-bar={row.bar ? 'true' : undefined}>
        {row.cells.map((cell, j) =>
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
      {row.extra ? (
        <tr className="cl-table__extra" data-bar={row.bar ? 'true' : undefined}>
          <td colSpan={columns.length}>{row.extra}</td>
        </tr>
      ) : null}
    </>
  );
}
