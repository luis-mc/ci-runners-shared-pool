// The small parts of the Pixel layout: the 5 by 7 face, the sprites and the bot poses, the panel, the plate, the block
// meter, the state cell, the score tile and the table. Every colour is a --t-* variable (pixel.css). No word lives here.
import {
  Fragment,
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type {
  Column,
  JobState,
  Machine,
  Meter as MeterData,
  PageLink,
  Tone,
} from '../../data.ts';
import type { RunnerState } from '../../graphTypes.ts';
import { usePrefs } from '../../kit/theme.tsx';
import type { LayoutProps } from '../../screens.ts';
import {
  ADVANCE,
  GLYPH_ROWS,
  glyphCells,
  hasGlyph,
  spritePaths,
  type SpriteName,
} from './bitmaps.ts';

// ------------------------------------------------------------------------------------------------ width and scale

const PHONE = '(max-width: 719px)';
const subscribePhone = (cb: () => void) => {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const q = window.matchMedia(PHONE);
  q.addEventListener('change', cb);
  return () => q.removeEventListener('change', cb);
};
const phoneNow = () =>
  typeof window.matchMedia === 'function' && window.matchMedia(PHONE).matches;

/** True under 720 px: the phone form of a screen. One listener for every use. */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribePhone, phoneNow, () => false);
}

/** The text size setting moves the Pixel face by whole cells: under 90% one step down, from 125% one up. */
export function useScaleDelta(): number {
  const { textSize } = usePrefs();
  return textSize < 90 ? -1 : textSize >= 125 ? 1 : 0;
}

// ------------------------------------------------------------------------------------------------ the face

interface Run {
  known: boolean;
  text: string;
}

function runsOf(word: string): Run[] {
  const out: Run[] = [];
  for (const ch of word) {
    const known = hasGlyph(ch);
    const last = out[out.length - 1];
    if (last && last.known === known) last.text += ch;
    else out.push({ known, text: ch });
  }
  return out;
}

function pathOf(text: string): string {
  let d = '';
  let x0 = 0;
  for (const ch of text) {
    const rows = new Map<number, number[]>();
    for (const [x, y] of glyphCells(ch)) rows.set(y, [...(rows.get(y) ?? []), x]);
    for (const [y, xs] of rows) {
      let i = 0;
      while (i < xs.length) {
        let n = 1;
        while (xs[i + n] === xs[i]! + n) n += 1;
        d += `M${x0 + xs[i]!} ${y}h${n}v1h-${n}z`;
        i += n;
      }
    }
    x0 += ADVANCE;
  }
  return d;
}

function Word({ word, scale }: { word: string; scale: number }) {
  return (
    <span className="px-w" aria-hidden="true">
      {runsOf(word).map((r, i) =>
        r.known ? (
          <svg
            key={i}
            width={(r.text.length * ADVANCE - 1) * scale}
            height={GLYPH_ROWS * scale}
            viewBox={`0 0 ${r.text.length * ADVANCE - 1} ${GLYPH_ROWS}`}
            shapeRendering="crispEdges"
            fill="currentColor"
          >
            <path d={pathOf(r.text)} />
          </svg>
        ) : (
          <span
            key={i}
            className="px-u"
            style={{ fontSize: `${GLYPH_ROWS * scale + scale}px` }}
          >
            {r.text}
          </span>
        ),
      )}
    </span>
  );
}

/**
 * Text drawn in the 5 by 7 face. The real text sits in a visually hidden span (read, found and copied as text); the
 * drawing is hidden from assistive technology. `scale` is the size of a cell in CSS pixels, always a whole number.
 */
export function PixelText({
  text,
  scale,
  phone,
  className,
}: {
  text: string;
  scale: number;
  /** The scale on a phone; default one step lower for scale 3 and over. */
  phone?: number;
  className?: string;
}) {
  const isPhone = usePhone();
  const delta = useScaleDelta();
  const base = isPhone ? (phone ?? (scale >= 3 ? scale - 1 : scale)) : scale;
  const s = Math.max(2, base + delta);
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  return (
    <span className={`px-text ${className ?? ''}`} style={{ '--s': s } as never}>
      <span className="px-sr">{text}</span>
      {words.map((w, i) => (
        <Word key={`${w}-${i}`} word={w} scale={s} />
      ))}
    </span>
  );
}

// ------------------------------------------------------------------------------------------------ sprites and bots

/** One sprite at `size` px (8 cells; size is 16, 24, 32 or 64). Ink 1 is currentColor, ink 2 is --t-bg-0. */
export function Sprite({
  name,
  size = 16,
  className,
}: {
  name: SpriteName;
  size?: 16 | 24 | 32 | 64;
  className?: string;
}) {
  const p = useMemo(() => spritePaths(name), [name]);
  return (
    <svg
      className={`px-sprite ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path d={p.ink} fill="currentColor" />
      <path d={p.second} fill="var(--t-bg-0)" />
    </svg>
  );
}

export type Pose =
  | 'work'
  | 'start'
  | 'wait'
  | 'problem'
  | 'done'
  | 'failed'
  | 'idle'
  | 'off'
  | 'paused'
  | 'load';

/** A bot in a pose. `work` and `load` play two frames while the thing it shows is live (still under reduced motion). */
export function Bot({
  pose,
  size = 16,
  spark = false,
}: {
  pose: Pose;
  size?: 16 | 24 | 32 | 64;
  spark?: boolean;
}) {
  const two = pose === 'work' ? (['bot-work-a', 'bot-work-b'] as const) : null;
  const load = pose === 'load' ? (['bot-load-a', 'bot-load-b'] as const) : null;
  const pair = two ?? load;
  return (
    <span className="px-bot" data-size={size} data-pose={pose} aria-hidden="true">
      {pair ? (
        <>
          <Sprite name={pair[0]} size={size} className="px-frame px-frame--a" />
          <Sprite name={pair[1]} size={size} className="px-frame px-frame--b" />
        </>
      ) : (
        <Sprite name={`bot-${pose}` as SpriteName} size={size} />
      )}
      {spark || pose === 'failed' ? (
        <Sprite name="spark" size={16} className="px-spark" />
      ) : null}
    </span>
  );
}

// ------------------------------------------------------------------------------------------------ states

export type Role = 'ok' | 'note' | 'waiting' | 'problem' | 'info' | 'muted' | 'off';

export interface Look {
  pose: Pose;
  glyph: string;
  role: Role;
}

export function jobLook(s: JobState): Look {
  switch (s) {
    case 'queued':
    case 'reserved':
      return { pose: 'wait', glyph: '◷', role: 'waiting' };
    case 'starting':
      return { pose: 'start', glyph: '▸', role: 'note' };
    case 'running':
      return { pose: 'work', glyph: '●', role: 'ok' };
    case 'succeeded':
      return { pose: 'done', glyph: '✓', role: 'ok' };
    case 'failed':
      return { pose: 'failed', glyph: '✗', role: 'problem' };
    case 'timed_out':
    case 'lost':
      return { pose: 'problem', glyph: '✗', role: 'problem' };
    case 'cancelled':
      return { pose: 'idle', glyph: '⊘', role: 'muted' };
  }
}

export function machineLook(m: Pick<Machine, 'state' | 'overBudget'>): Look {
  if (m.state === 'offline') return { pose: 'off', glyph: '○', role: 'off' };
  if (m.state === 'drained') return { pose: 'wait', glyph: '◷', role: 'waiting' };
  if (m.overBudget) return { pose: 'problem', glyph: '✗', role: 'problem' };
  if (m.state === 'busy') return { pose: 'work', glyph: '●', role: 'ok' };
  return { pose: 'done', glyph: '✓', role: 'ok' };
}

export function toneLook(t: Tone): Look {
  switch (t) {
    case 'ok':
    case 'money':
      return { pose: 'done', glyph: '✓', role: 'ok' };
    case 'info':
      return { pose: 'work', glyph: '●', role: 'ok' };
    case 'warn':
      return { pose: 'wait', glyph: '◷', role: 'waiting' };
    case 'problem':
      return { pose: 'problem', glyph: '✗', role: 'problem' };
    case 'off':
      return { pose: 'off', glyph: '○', role: 'off' };
    case 'time':
      return { pose: 'idle', glyph: '·', role: 'muted' };
  }
}

export function runnerLook(s: RunnerState): Look {
  switch (s) {
    case 'busy':
      return { pose: 'work', glyph: '●', role: 'ok' };
    case 'starting':
      return { pose: 'start', glyph: '▸', role: 'note' };
    case 'offline':
      return { pose: 'off', glyph: '○', role: 'off' };
    case 'failed':
      return { pose: 'failed', glyph: '✗', role: 'problem' };
    case 'idle':
      return { pose: 'idle', glyph: '·', role: 'muted' };
  }
}

/** A state: the pose, a text glyph and the word, in that order. The word is always shown; colour is the fourth. */
export function StateCell({
  look,
  word,
  size = 16,
  chip = false,
  tint = false,
}: {
  look: Look;
  word: ReactNode;
  size?: 16 | 24 | 32;
  /** A chip leaves the pose out. */
  chip?: boolean;
  /** The tinted background behind the state cell. */
  tint?: boolean;
}) {
  return (
    <span
      className="px-state"
      data-role={look.role}
      data-tint={tint ? 'true' : undefined}
    >
      {chip ? null : <Bot pose={look.pose} size={size} />}
      <span className="px-glyph" aria-hidden="true">
        {look.glyph}
      </span>
      <span className="px-state__word">{word}</span>
    </span>
  );
}

// ------------------------------------------------------------------------------------------------ plates and links

/** A pressable plate: a button, or a link when `to` is given. Pressed in = current. */
export function Plate({
  children,
  pressed,
  current,
  primary,
  danger,
  to,
  disabled,
  busy,
  small,
  onClick,
  label,
  controls,
  expanded,
  type = 'button',
  className,
}: {
  children: ReactNode;
  pressed?: boolean;
  current?: boolean;
  primary?: boolean;
  danger?: boolean;
  to?: string | null;
  disabled?: boolean;
  busy?: boolean;
  small?: boolean;
  onClick?: () => void;
  label?: string | undefined;
  controls?: string;
  expanded?: boolean;
  type?: 'button' | 'submit';
  className?: string;
}) {
  const cls = `px-plate px-cut ${className ?? ''}`;
  const common = {
    className: cls,
    'data-primary': primary ? 'true' : undefined,
    'data-danger': danger ? 'true' : undefined,
    'data-small': small ? 'true' : undefined,
    'data-pressed': pressed || current ? 'true' : undefined,
    'aria-label': label,
  };
  if (to && !disabled)
    return (
      <Link {...common} to={to} aria-current={current ? 'page' : undefined}>
        {children}
      </Link>
    );
  return (
    <button
      {...common}
      type={type}
      disabled={disabled}
      aria-disabled={disabled ? 'true' : undefined}
      aria-busy={busy ? 'true' : undefined}
      aria-pressed={pressed === undefined ? undefined : pressed}
      aria-controls={controls}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A link of the data to a prototype screen: a plate-less text link, or an inert word when the page does not exist. */
export function PageLinkItem({
  item,
  href,
  className,
}: {
  item: PageLink;
  href: LayoutProps['href'];
  className?: string;
}) {
  if (item.screen === null)
    return (
      <span className={`px-link ${className ?? ''}`} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={`px-link ${className ?? ''}`} to={href(item.screen)}>
      {item.label}
    </Link>
  );
}

/** A `crsp` command as a chip: `> crsp machine list`. With `copy` it has the Copy button. */
export function CliChip({
  cli,
  copy,
  label,
}: {
  cli: string | null;
  copy?: string;
  label?: string;
}) {
  if (!cli) return null;
  return (
    <span className="px-cli">
      <code>
        <span aria-hidden="true">{'> '}</span>
        {cli}
      </code>
      {copy ? (
        <button
          type="button"
          className="px-cli__copy"
          aria-label={`${copy}: ${cli}`}
          onClick={() => {
            try {
              void navigator.clipboard?.writeText(cli);
            } catch {
              /* the page works without the clipboard */
            }
          }}
        >
          {label ?? copy}
        </button>
      ) : null}
    </span>
  );
}

// ------------------------------------------------------------------------------------------------ panels

export type Edge = 'waiting' | 'problem' | 'info' | 'note' | 'ok';

/** A panel: stepped corners, a 2 px edge, a hard shadow. Its head is one line: title, count, command chip, action. */
export function Panel({
  id,
  title,
  count,
  cli,
  edge,
  actions,
  hint,
  level = 2,
  children,
  className,
  lead,
  fold,
}: {
  id: string;
  title: string;
  count?: number | null;
  cli?: string | null;
  edge?: Edge | undefined;
  actions?: ReactNode;
  hint?: string | null;
  level?: 2 | 3;
  children: ReactNode;
  className?: string;
  /** A small node before the title (a bot). */
  lead?: ReactNode;
  /** A folding panel: the title is a button; the body shows only while open. */
  fold?: { open: boolean; toggle?: () => void };
}) {
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <section
      className={`px-panel px-cut ${className ?? ''}`}
      data-edge={edge}
      aria-labelledby={id}
    >
      <header className="px-panel__head">
        {lead}
        <H id={id} className="px-panel__title">
          {fold ? (
            <button
              type="button"
              className="px-fold"
              aria-expanded={fold.open}
              aria-controls={`${id}-body`}
              onClick={fold.toggle}
            >
              <span aria-hidden="true">{fold.open ? '▾ ' : '▸ '}</span>
              <PixelText text={title} scale={2} />
              {count === null || count === undefined ? null : (
                <span className="px-panel__count">
                  <PixelText text={String(count)} scale={2} />
                </span>
              )}
            </button>
          ) : (
            <>
              <PixelText text={title} scale={2} />
              {count === null || count === undefined ? null : (
                <span className="px-panel__count">
                  <PixelText text={String(count)} scale={2} />
                </span>
              )}
            </>
          )}
        </H>
        <CliChip cli={cli ?? null} />
        {actions ? <div className="px-panel__actions">{actions}</div> : null}
      </header>
      {!fold || fold.open ? (
        <>
          {hint ? <p className="px-hint">{hint}</p> : null}
          <div className="px-panel__body" id={`${id}-body`}>
            {children}
          </div>
        </>
      ) : null}
    </section>
  );
}

/** A panel without a head: the frame around a shared part, which has its own title. */
export function Frame({
  children,
  edge,
  className,
}: {
  children: ReactNode;
  edge?: Edge | undefined;
  className?: string;
}) {
  return (
    <div className={`px-panel px-cut px-frame ${className ?? ''}`} data-edge={edge}>
      <div className="px-panel__body">{children}</div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ meters and tiles

/** A block meter: ten cells of `█` and `░`, a budget mark, then the words. Over its budget it turns to the problem role. */
export function BlockMeter({
  meter,
  budget,
  over,
  full,
}: {
  meter: MeterData;
  /** The budget in percent: a `▏` mark at its cell. */
  budget?: number;
  over?: boolean;
  /** Show the whole label instead of its first word. */
  full?: boolean;
}) {
  const filled = meter.percent === null ? 0 : Math.round(meter.percent / 10);
  const mark = budget === undefined ? -1 : Math.min(9, Math.round(budget / 10));
  return (
    <div className="px-meter" data-over={over ? 'true' : undefined}>
      <span className="px-meter__label">
        {full ? meter.label : meter.label.split(' ')[0]}
      </span>
      <span className="px-meter__cells" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} data-mark={i === mark ? 'true' : undefined}>
            {i < filled ? '█' : '░'}
          </i>
        ))}
      </span>
      <span className="px-meter__text">
        {over ? <span aria-hidden="true">✗ </span> : null}
        {meter.text}
      </span>
    </div>
  );
}

export const TONE_ROLE: Record<Tone, Role> = {
  ok: 'ok',
  info: 'note',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'info',
  money: 'ok',
};

/** A score tile: the label in capitals, the value in the 5 by 7 face, the note and the link under it. */
export function ScoreTile({
  label,
  value,
  unit,
  note,
  tone,
  link,
  href,
}: {
  label: string;
  value: string;
  unit: string | null;
  note: string | null;
  tone: Tone;
  link: PageLink | null;
  href: LayoutProps['href'];
}) {
  return (
    <div className="px-tile px-cut" data-role={TONE_ROLE[tone]}>
      <span className="px-tile__label">{label}</span>
      <span className="px-tile__value">
        <PixelText text={value} scale={4} />
        {unit ? <span className="px-tile__unit">{unit}</span> : null}
      </span>
      {note ? <span className="px-tile__note">{note}</span> : null}
      {link ? <PageLinkItem item={link} href={href} className="px-tile__link" /> : null}
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ tables

export interface TableRow {
  key: string;
  cells: readonly ReactNode[];
  /** A full-width line under the row (the open Why). */
  extra?: ReactNode;
}

/**
 * A real table with `th scope`. On a narrow panel it restacks to one record per row (the name line, then a label and a
 * value for each other cell): the label comes from the column head through `data-label`.
 */
export function DataTable({
  caption,
  columns,
  rows,
  numeric = [],
  className,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly TableRow[];
  /** Ids of right-aligned columns. */
  numeric?: readonly string[];
  className?: string;
}) {
  return (
    <table className={`px-table ${className ?? ''}`}>
      <caption className="px-sr">{caption}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th
              key={c.id}
              scope="col"
              data-num={numeric.includes(c.id) ? 'true' : undefined}
            >
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <Fragment key={r.key}>
            <tr data-extra={r.extra ? 'true' : undefined}>
              {r.cells.map((cell, j) => {
                const col = columns[j];
                const num = col && numeric.includes(col.id) ? 'true' : undefined;
                return j === 0 ? (
                  <th key={col?.id ?? j} scope="row" data-num={num}>
                    {cell}
                  </th>
                ) : (
                  <td key={col?.id ?? j} data-label={col?.label} data-num={num}>
                    {cell}
                  </td>
                );
              })}
            </tr>
            {r.extra ? (
              <tr className="px-extra">
                <td colSpan={columns.length}>{r.extra}</td>
              </tr>
            ) : null}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

// ------------------------------------------------------------------------------------------------ pinned actions

/** The slot in the foot where a pinned bar (the primary button on a phone, the save bar, the action bar) is drawn. */
export const PinContext = createContext<HTMLElement | null>(null);

export function Pinned({ children }: { children: ReactNode }) {
  const el = useContext(PinContext);
  return el ? createPortal(children, el) : null;
}

/** A folding panel body: a head button that opens and closes it. */
export function useFold(initial: boolean): [boolean, () => void] {
  const [open, setOpen] = useState(initial);
  return [open, () => setOpen((o) => !o)];
}

/** A pixel tick box: a plain 16 px square, `✓` when checked. */
export function Tick({
  checked,
  disabled,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange?: (v: boolean) => void;
  label: ReactNode;
  id: string;
}) {
  return (
    <label className="px-tick" htmlFor={id} data-disabled={disabled ? 'true' : undefined}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
      />
      <span className="px-tick__box" aria-hidden="true">
        {checked ? '✓' : ''}
      </span>
      <span className="px-tick__label">{label}</span>
    </label>
  );
}
