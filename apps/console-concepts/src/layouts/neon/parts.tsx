// Neon: the small parts every screen uses. A state is a glyph, a word from the data and a colour role (`data-r`);
// the colours live in the CSS files and come only from the --t-* variables. Words come from `ui` and the page data.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type {
  Chip as ChipData,
  Column,
  JobState,
  Meter as MeterData,
  PageLink,
  SectionHead,
  Tile,
  Tone,
} from '../../data.ts';
import { usePrefs } from '../../kit/theme.tsx';
import type { LayoutProps } from '../../screens.ts';

export type P = LayoutProps;

/** A colour role of the theme: the state colours and the quiet ones. */
export type Role = 'ok' | 'waiting' | 'problem' | 'note' | 'info' | 'off' | 'offline';

const TONE_ROLE: Record<Tone, Role> = {
  ok: 'ok',
  info: 'note',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'info',
  money: 'ok',
};

const TONE_GLYPH: Record<Tone, string> = {
  ok: '✓',
  info: '●',
  warn: '◷',
  problem: '✕',
  off: '○',
  time: '◔',
  money: '$',
};

export const roleOf = (t: Tone): Role => TONE_ROLE[t];
export const glyphOf = (t: Tone): string => TONE_GLYPH[t];

const JOB_STATE: Record<JobState, { role: Role; glyph: string }> = {
  queued: { role: 'waiting', glyph: '◷' },
  reserved: { role: 'waiting', glyph: '◆' },
  starting: { role: 'info', glyph: '◔' },
  running: { role: 'note', glyph: '●' },
  succeeded: { role: 'ok', glyph: '✓' },
  failed: { role: 'problem', glyph: '✕' },
  timed_out: { role: 'problem', glyph: '✕' },
  lost: { role: 'problem', glyph: '✕' },
  cancelled: { role: 'off', glyph: '○' },
};

export const jobRole = (s: JobState): Role => JOB_STATE[s].role;

/** The role and glyph of a machine state word (the words of `ui.machineState`). */
export function machineState(word: string, ui: P['ui']): { role: Role; glyph: string } {
  if (word === ui.machineState.offline) return { role: 'offline', glyph: '○' };
  if (word === ui.machineState.drained) return { role: 'waiting', glyph: '◷' };
  if (word === ui.machineState.busy) return { role: 'note', glyph: '▶' };
  return { role: 'ok', glyph: '✓' };
}

// ---------------------------------------------------------------------------------------------- chips

export function StateChip({
  role,
  glyph,
  live,
  children,
}: {
  role: Role;
  glyph: string;
  /** The work that runs now: its halo breathes (M3). */
  live?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <span className="nn-chip" data-r={role} data-live={live ? 'true' : undefined}>
      <span className="nn-glyph" aria-hidden="true">
        {glyph}
      </span>
      <span className="nn-chip__t">{children}</span>
    </span>
  );
}

/** A job state chip. Only a running job may breathe, and `glow` says which ones do (twelve at most in a list). */
export function JobChip({
  state,
  word,
  glow,
}: {
  state: JobState;
  word: string;
  glow?: boolean | undefined;
}) {
  const s = JOB_STATE[state];
  return (
    <StateChip role={s.role} glyph={s.glyph} live={glow && state === 'running'}>
      {word}
    </StateChip>
  );
}

export function ToneChip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <StateChip role={roleOf(tone)} glyph={glyphOf(tone)}>
      {children}
    </StateChip>
  );
}

export function Count({ n, role }: { n: number | string; role?: Role | undefined }) {
  return (
    <span className="nn-count" data-r={role}>
      {n}
    </span>
  );
}

/** A live number: when the value changes it ticks once (M8); on the first draw it is still. */
export function Tick({ v }: { v: string }) {
  const prev = useRef(v);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (prev.current !== v) {
      prev.current = v;
      setN((x) => x + 1);
    }
  }, [v]);
  return (
    <span key={n} className={n > 0 ? 'nn-tickn' : undefined}>
      {v}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------- buttons

/** Copy a command. The clipboard may be blocked in a preview; the click then does nothing. */
export function CmdChip({ cli, label }: { cli: string | null; label: string }) {
  if (!cli) return null;
  return (
    <button
      type="button"
      className="nn-cmd"
      title={label}
      onClick={() => {
        try {
          void navigator.clipboard?.writeText(cli);
        } catch {
          // The clipboard is not available here.
        }
      }}
    >
      <span aria-hidden="true">❯</span> {cli}
    </button>
  );
}

type BtnKind = 'primary' | 'plain' | 'text' | 'danger';

export function GoLink({
  item,
  href,
  kind = 'text',
  arrow = true,
}: {
  item: PageLink;
  href: P['href'];
  kind?: BtnKind;
  arrow?: boolean;
}) {
  const cls = `nn-btn nn-btn--${kind}`;
  if (item.screen === null)
    return (
      <span className={cls} aria-disabled="true">
        {item.label}
      </span>
    );
  return (
    <Link className={cls} to={href(item.screen)}>
      {item.label}
      {arrow ? (
        <>
          {' '}
          <span aria-hidden="true">→</span>
        </>
      ) : null}
    </Link>
  );
}

export function Btn({
  kind = 'plain',
  children,
  ...rest
}: {
  kind?: BtnKind;
  children: ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`nn-btn nn-btn--${kind}`}>
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------------------------- cards

type Head = Pick<SectionHead, 'title'> & Partial<SectionHead>;

/** The colour of a card: fixed by what the card is about (design/neon.md, 3, card colours). */
export type CardTone = 'accent' | 'note' | 'ok' | 'info' | 'waiting' | 'problem';

export function Card({
  head,
  id,
  cliLabel,
  tone = 'accent',
  controls,
  children,
  className,
  hideHint,
}: {
  head: Head;
  id: string;
  cliLabel: string;
  tone?: CardTone;
  controls?: ReactNode;
  children: ReactNode;
  className?: string;
  hideHint?: boolean;
}) {
  return (
    <section
      className={`nn-card${className ? ` ${className}` : ''}`}
      data-a={tone}
      aria-labelledby={id}
    >
      <header className="nn-card__head">
        <h2 id={id}>{head.title}</h2>
        {head.count == null ? null : <Count n={head.count} />}
        <span className="nn-card__ctl">
          {controls}
          <CmdChip cli={head.cli ?? null} label={cliLabel} />
        </span>
      </header>
      {head.hint && !hideHint ? <p className="nn-hint">{head.hint}</p> : null}
      {children}
    </section>
  );
}

/** A folded card: one line, opens in place. */
export function Folded({
  head,
  id,
  summary,
  children,
  open,
}: {
  head: Head;
  id: string;
  summary: ReactNode;
  children: ReactNode;
  open?: boolean;
}) {
  return (
    <details className="nn-folded" open={open}>
      <summary id={id}>
        <span className="nn-folded__mark" aria-hidden="true">
          ▸
        </span>
        <span className="nn-folded__title">{head.title}</span>
        {head.count == null ? null : <Count n={head.count} />}
        <span className="nn-folded__sum">{summary}</span>
      </summary>
      <div className="nn-folded__body">{children}</div>
    </details>
  );
}

/** A lit sign: a tone, a label, a big numeral, a link as an outlined pill. `once` lights the tiles one after another. */
export function KeyTile({
  tile,
  href,
  role,
  live,
  index,
  once,
  words,
}: {
  tile: Tile;
  href: P['href'];
  role?: Role | undefined;
  /** It counts what runs now: its halo breathes. */
  live?: boolean | undefined;
  index?: number | undefined;
  once?: boolean | undefined;
  /** The value is words (the repositories page): flat and smaller. */
  words?: boolean | undefined;
}) {
  const r = role ?? roleOf(tile.tone);
  const glyph =
    tile.id === 'running'
      ? '▶'
      : tile.id === 'starting'
        ? '◔'
        : tile.id === 'queued'
          ? '◷'
          : glyphOf(tile.tone);
  return (
    <div
      className="nn-tile"
      data-r={r}
      data-live={live ? 'true' : undefined}
      data-once={once ? 'true' : undefined}
      data-words={words ? 'true' : undefined}
      style={{ '--i': index ?? 0 } as CSSProperties}
    >
      <span className="nn-tile__label">
        <span className="nn-glyph" aria-hidden="true">
          {glyph}
        </span>{' '}
        {tile.label}
      </span>
      <span className="nn-tile__value">
        <strong>
          <Tick v={tile.value} />
        </strong>
        {tile.unit ? <span className="nn-tile__unit"> {tile.unit}</span> : null}
      </span>
      {tile.note ? <span className="nn-tile__note">{tile.note}</span> : null}
      {tile.link && tile.link.screen ? (
        <Link className="nn-btn nn-btn--plain nn-tile__link" to={href(tile.link.screen)}>
          {tile.link.label}
        </Link>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- meters

/** The bar of a segment meter: cut into segments, glowing in its colour, filled from the left once (M6). */
export function SegBar({
  percent,
  label,
  dotted,
  thin,
}: {
  percent: number;
  label: string;
  dotted?: boolean | undefined;
  thin?: boolean | undefined;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const v = Math.max(0, Math.min(100, percent));
  if (dotted) {
    const lit = Math.round((v / 100) * 8);
    return (
      <span className="nn-dots" role="img" aria-label={label}>
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} data-on={i < lit ? 'true' : undefined} />
        ))}
      </span>
    );
  }
  return (
    <span
      className="nn-bar"
      data-thin={thin ? 'true' : undefined}
      role="img"
      aria-label={label}
    >
      <span className="nn-bar__seg">
        <span
          className="nn-bar__fill"
          style={{ '--f': on ? v / 100 : 0 } as CSSProperties}
        />
      </span>
    </span>
  );
}

/** A load is a measure: a segment bar and its words. With Graphs set to Dots, a row of eight dots. */
export function Meter({
  meter,
  role,
  short,
}: {
  meter: MeterData;
  role: Role;
  /** The label before the bar and the text after it, on one line (the pool size cells; a setting, so half light). */
  short?: boolean;
}) {
  const { graphs } = usePrefs();
  const p = meter.percent;
  if (p === null)
    return (
      <span className="nn-meter" data-short={short ? 'true' : undefined}>
        <span className="nn-meter__label">{meter.label}</span>
        <span className="nn-meter__text">{meter.text}</span>
      </span>
    );
  return (
    <span className="nn-meter" data-r={role} data-short={short ? 'true' : undefined}>
      <span className="nn-meter__label">{meter.label}</span>
      <SegBar
        percent={p}
        label={`${meter.label} ${meter.text}`}
        dotted={graphs === 'dotted'}
        thin={short}
      />
      <span className="nn-meter__text">{meter.text}</span>
    </span>
  );
}

// ---------------------------------------------------------------------------------------------- controls

export function Toggles({
  label,
  chips,
  cliLabel,
  value,
  onPick,
}: {
  label: string;
  chips: readonly ChipData[];
  cliLabel: string;
  value?: string | undefined;
  onPick?: ((id: string) => void) | undefined;
}) {
  const [own, setOwn] = useState(chips.find((c) => c.current)?.id ?? chips[0]?.id);
  const cur = value ?? own;
  return (
    <div role="group" aria-label={label} className="nn-keys">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="nn-key"
          aria-pressed={cur === c.id}
          title={c.cli ? `${cliLabel}: ${c.cli}` : undefined}
          onClick={() => {
            setOwn(c.id);
            onPick?.(c.id);
          }}
        >
          {c.label}
          {c.count === null ? null : <span className="nn-key__n">{c.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** A two or three key switch. */
export function Segment({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly { id: string; label: string }[];
  value: string;
  onPick: (id: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="nn-keys">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className="nn-key"
          aria-pressed={value === o.id}
          onClick={() => onPick(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SearchPill({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="nn-search">
      <span aria-hidden="true">/</span>
      <span className="nn-sr">{label}</span>
      <input
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

// ---------------------------------------------------------------------------------------------- table of rows

/** A real table drawn as rounded rows. Each cell carries its column label, so a phone can stack it. */
export function Rows({
  caption,
  columns,
  rows,
  className,
}: {
  caption: string;
  columns: readonly Column[];
  rows: readonly {
    key: string;
    role?: Role | undefined;
    /** A row that needs you: its fill takes a tint of the waiting colour. */
    need?: boolean | undefined;
    cells: readonly ReactNode[];
    /** A line under the cells, across the row (the Why sentence). */
    extra?: ReactNode;
  }[];
  className?: string;
}) {
  return (
    <div className={`nn-rows${className ? ` ${className}` : ''}`}>
      <table>
        <caption className="nn-sr">{caption}</caption>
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
          {rows.flatMap((r) => [
            <tr
              key={r.key}
              data-r={r.role}
              data-need={r.need ? 'true' : undefined}
              data-open={r.extra ? 'true' : undefined}
            >
              {r.cells.map((cell, j) =>
                j === 0 ? (
                  <th
                    key={columns[j]?.id ?? j}
                    scope="row"
                    data-label={columns[j]?.label}
                  >
                    {cell}
                  </th>
                ) : (
                  <td key={columns[j]?.id ?? j} data-label={columns[j]?.label}>
                    {cell}
                  </td>
                ),
              )}
            </tr>,
            ...(r.extra
              ? [
                  <tr
                    key={`${r.key}-x`}
                    className="nn-rows__extra"
                    data-r={r.role}
                    data-need={r.need ? 'true' : undefined}
                  >
                    <td colSpan={columns.length}>{r.extra}</td>
                  </tr>,
                ]
              : []),
          ])}
        </tbody>
      </table>
    </div>
  );
}
