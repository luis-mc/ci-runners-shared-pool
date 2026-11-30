// Small shared pieces of Greenhouse: the tag, the plant drawn in characters, the block meter, the stake and the tray.
// Words come from the callers (data.ts); this file holds glyphs only.
import type { ReactNode } from 'react';
import type { JobState, Tone } from '../../data.ts';

/** The colour role of a tag or a plant. */
export type Role = 'ok' | 'info' | 'waiting' | 'problem' | 'off' | 'note' | 'plain';

export const roleOfTone = (t: Tone): Role =>
  t === 'warn'
    ? 'waiting'
    : t === 'time'
      ? 'note'
      : t === 'money'
        ? 'ok'
        : t === 'off'
          ? 'off'
          : t;

export const glyphOfTone = (t: Tone): string =>
  t === 'ok' || t === 'money'
    ? '✓'
    : t === 'warn'
      ? '◷'
      : t === 'problem'
        ? '✗'
        : t === 'off'
          ? '○'
          : t === 'time'
            ? '●'
            : '▶';

export const JOB_GLYPH: Record<JobState, string> = {
  queued: '◷',
  reserved: '◷',
  starting: '◔',
  running: '▶',
  succeeded: '✓',
  failed: '✗',
  timed_out: '✗',
  lost: '?',
  cancelled: '⊘',
};

export const JOB_ROLE: Record<JobState, Role> = {
  queued: 'waiting',
  reserved: 'waiting',
  starting: 'info',
  running: 'ok',
  succeeded: 'ok',
  failed: 'problem',
  timed_out: 'problem',
  lost: 'off',
  cancelled: 'off',
};

/** A small pill: the state glyph and the real state word, a hole dot at its left. */
export function Tag({
  role = 'plain',
  glyph,
  children,
  as: Tagname = 'span',
}: {
  role?: Role;
  glyph?: string | undefined;
  children: ReactNode;
  as?: 'span' | 'li';
}) {
  return (
    <Tagname className="gh-tag" data-role={role}>
      {glyph ? (
        <span className="gh-tag__g" aria-hidden="true">
          {glyph}
        </span>
      ) : null}
      {children}
    </Tagname>
  );
}

// ---------------------------------------------------------------------------------------------- the plant alphabet

export type PlantKind =
  | 'free'
  | 'idle'
  | 'starting'
  | 'running'
  | 'success'
  | 'failure'
  | 'timed_out'
  | 'cancelled'
  | 'lost'
  | 'offline'
  | 'seed'
  | 'reserved'
  | 'empty';

type Tint = 'ok' | 'info' | 'problem' | 'dim' | 'seed' | 'stem' | 'text3';
interface Row {
  t: string;
  c: Tint;
}

/** Stem rows from progress: 0 to 24 one, 25 to 49 two, 50 to 74 three, 75 and up four. */
export const stemRows = (progress: number | null): number =>
  Math.min(4, Math.floor(Math.max(0, progress ?? 0) / 25) + 1);

const mid = (s: string): string => {
  const pad = 5 - s.length;
  const left = Math.floor(pad / 2);
  return ' '.repeat(left) + s + ' '.repeat(pad - left);
};

const stems = (n: number, c: Tint = 'stem'): Row[] =>
  Array.from({ length: n }, () => ({ t: mid('│'), c }));

/** The rows of a plant, top first. The cell is 5 characters wide; the caller bottom-aligns them. */
export function plantRows(kind: PlantKind, progress: number | null = null): Row[] {
  switch (kind) {
    case 'free':
      return [{ t: mid('◡'), c: 'text3' }];
    case 'idle':
      return [{ t: mid('·'), c: 'text3' }];
    case 'offline':
      return [{ t: mid('×'), c: 'text3' }];
    case 'empty':
      return [{ t: mid('◡'), c: 'text3' }];
    case 'starting':
      return [
        { t: mid(','), c: 'ok' },
        { t: mid('╵'), c: 'stem' },
      ];
    case 'running':
      return [{ t: mid('\\│/'), c: 'ok' }, ...stems(stemRows(progress))];
    case 'success':
      return [{ t: mid('✿'), c: 'info' }, ...stems(4)];
    case 'failure':
      return [
        { t: mid('✗'), c: 'problem' },
        { t: mid('│/'), c: 'stem' },
        { t: mid('_│'), c: 'stem' },
        { t: mid('│'), c: 'stem' },
      ];
    case 'timed_out':
      return [{ t: mid('◷'), c: 'problem' }, ...stems(4)];
    case 'cancelled':
      return [
        { t: mid('⊘'), c: 'dim' },
        { t: mid('╵'), c: 'stem' },
      ];
    case 'lost':
      return [
        { t: mid('?'), c: 'dim' },
        { t: mid('╵'), c: 'stem' },
      ];
    case 'seed':
      return [{ t: mid('•'), c: 'seed' }];
    case 'reserved':
      return [{ t: mid('◉'), c: 'seed' }];
  }
}

export const plantOfJob = (s: JobState): PlantKind =>
  s === 'queued'
    ? 'seed'
    : s === 'reserved'
      ? 'reserved'
      : s === 'starting'
        ? 'starting'
        : s === 'running'
          ? 'running'
          : s === 'succeeded'
            ? 'success'
            : s === 'failed'
              ? 'failure'
              : s === 'timed_out'
                ? 'timed_out'
                : s === 'cancelled'
                  ? 'cancelled'
                  : 'lost';

/** A plant of characters. It is always decoration: the tag beside it is the name. */
export function Plant({
  kind,
  progress = null,
  big = false,
  dim = false,
  rows = 5,
}: {
  kind: PlantKind;
  progress?: number | null;
  big?: boolean;
  dim?: boolean;
  rows?: number;
}) {
  return (
    <span
      className="gh-plant"
      aria-hidden="true"
      data-big={big ? 'true' : undefined}
      data-dim={dim ? 'true' : undefined}
      data-kind={kind}
      style={{ '--rows': rows } as React.CSSProperties}
    >
      {plantRows(kind, progress).map((r, i) => (
        <span key={i} className="gh-plant__row" data-tint={r.c}>
          {r.t}
        </span>
      ))}
    </span>
  );
}

/** The head glyph of a job at one row high: the Status cell of Jobs and the Running list. */
export function PlantHead({
  state,
  progress,
}: {
  state: JobState;
  progress: number | null;
}) {
  const head =
    state === 'queued'
      ? '•'
      : state === 'reserved'
        ? '◉'
        : state === 'starting'
          ? ','
          : state === 'running'
            ? progress !== null && progress >= 75
              ? '\\│/'
              : '\\│/'
            : state === 'succeeded'
              ? '✿'
              : state === 'failed'
                ? '✗'
                : state === 'timed_out'
                  ? '◷'
                  : state === 'cancelled'
                    ? '⊘'
                    : '?';
  const tint =
    state === 'succeeded'
      ? 'info'
      : state === 'failed' || state === 'timed_out'
        ? 'problem'
        : state === 'queued' || state === 'reserved'
          ? 'seed'
          : state === 'cancelled' || state === 'lost'
            ? 'dim'
            : 'ok';
  return (
    <span className="gh-head" aria-hidden="true" data-tint={tint}>
      {head}
    </span>
  );
}

/** An empty hole on a short ground line, with the data's empty sentence under it. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="gh-empty">
      <span className="gh-empty__hole" aria-hidden="true">
        <span>{'  ◡  '}</span>
        <span>{'──┴──'}</span>
      </span>
      <p>{children}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------- meters

/** A block meter: `▓` filled, `░` empty, an optional budget mark `│`. The numbers are printed by the caller. */
export function BlockMeter({
  percent,
  budget = null,
  cells = 10,
  over = false,
}: {
  percent: number;
  budget?: number | null;
  cells?: number;
  over?: boolean;
}) {
  const filled = Math.round((Math.max(0, Math.min(100, percent)) / 100) * cells);
  const mark = budget === null ? -1 : Math.round((budget / 100) * cells);
  const parts: string[] = [];
  for (let i = 0; i < cells; i += 1) {
    if (i === mark) parts.push('│');
    parts.push(i < filled ? '▓' : '░');
  }
  return (
    <span className="gh-meter" aria-hidden="true" data-over={over ? 'true' : undefined}>
      {parts.join('')}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------- surfaces

/** A tray: a card on `--t-bg-1`. The head holds the title and the actions; the body is the page of it. */
export function Tray({
  id,
  title,
  count,
  cli,
  actions,
  level = 2,
  children,
  className,
  tone,
}: {
  id: string;
  title: string;
  count?: number | null;
  cli?: string | null;
  actions?: ReactNode;
  level?: 2 | 3;
  children: ReactNode;
  className?: string | undefined;
  tone?: 'problem' | undefined;
}) {
  const H = level === 2 ? 'h2' : 'h3';
  return (
    <section
      className={`gh-tray${className ? ` ${className}` : ''}`}
      aria-labelledby={`${id}-h`}
      data-tone={tone}
    >
      <header className="gh-tray__head">
        <H id={`${id}-h`} className="gh-tray__title">
          {title}
          {count !== null && count !== undefined ? (
            <span className="gh-tray__count"> {count}</span>
          ) : null}
        </H>
        {cli ? <code className="gh-tray__cli">{cli}</code> : null}
        {actions ? <div className="gh-tray__actions">{actions}</div> : null}
      </header>
      <div className="gh-tray__body">{children}</div>
    </section>
  );
}

/** A stake: a tag with a point, for an item that asks for an action. */
export function Stake({
  role,
  glyph,
  word,
  children,
  action,
}: {
  role: Role;
  glyph: string;
  word: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <li className="gh-stake" data-role={role}>
      <span className="gh-stake__hole" aria-hidden="true">
        ○
      </span>
      <span className="gh-stake__word">
        <span aria-hidden="true">{glyph}</span> {word}
      </span>
      <span className="gh-stake__text">{children}</span>
      {action ? <span className="gh-stake__action">{action}</span> : null}
    </li>
  );
}
