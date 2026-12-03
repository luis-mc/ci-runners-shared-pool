// LOOK99: the small parts of the Pixel prototype that the Overview and Pool arrange: the panel with its one-line head,
// the plate link, the block meter, the state cell and the score tile. Layout-local; the look is `parts.css`. No word
// lives here: the caller passes every word (from the console's own data or `overview/words.ts`).
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bot, PixelText, Sprite, type Pose } from '../Sprite';

export type Role = 'ok' | 'note' | 'waiting' | 'problem' | 'info' | 'muted' | 'off';
export type Edge = 'waiting' | 'problem' | 'info' | 'note' | 'ok';

export interface Look {
  pose: Pose;
  glyph: string;
  role: Role;
}

/** The look of a console tone (the prototype's `toneLook`). */
export function toneLook(tone: string): Look {
  switch (tone) {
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
    default:
      return { pose: 'idle', glyph: '·', role: 'muted' };
  }
}

const TILE_ROLE: Record<string, Role> = {
  ok: 'ok',
  info: 'note',
  warn: 'waiting',
  problem: 'problem',
  off: 'off',
  time: 'info',
  money: 'ok',
};
export const tileRole = (tone: string): Role => TILE_ROLE[tone] ?? 'muted';

/** A command as a chip: `> crsp machine list`. */
export function Cli({ cli }: { cli: string | null | undefined }) {
  if (!cli) return null;
  return (
    <span className="px-cli">
      <code>
        <span aria-hidden="true">{'> '}</span>
        {cli}
      </code>
    </span>
  );
}

/** A panel: stepped corners, a 2 px edge, a hard shadow, a one-line head (title, count, command chip, actions). */
export function Panel({
  id,
  title,
  count,
  cli,
  edge,
  actions,
  hint,
  lead,
  className,
  children,
}: {
  id: string;
  title: string;
  count?: number | null | undefined;
  cli?: string | null | undefined;
  edge?: Edge | undefined;
  actions?: ReactNode;
  hint?: string | null | undefined;
  lead?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`px-panel px-cut ${className ?? ''}`}
      data-edge={edge}
      aria-labelledby={id}
    >
      <header className="px-panel__head">
        {lead}
        <h2 id={id} className="px-panel__title">
          <PixelText text={title} scale={2} />
          {count === null || count === undefined ? null : (
            <span className="px-panel__count">
              <PixelText text={String(count)} scale={2} />
            </span>
          )}
        </h2>
        <Cli cli={cli} />
        {actions ? <div className="px-panel__actions">{actions}</div> : null}
      </header>
      {hint ? <p className="px-hint">{hint}</p> : null}
      <div className="px-panel__body">{children}</div>
    </section>
  );
}

/** A panel without a head: the frame around a part that has its own title. */
export function Frame({ children, edge }: { children: ReactNode; edge?: Edge }) {
  return (
    <div className="px-panel px-cut px-frame" data-edge={edge}>
      <div className="px-panel__body">{children}</div>
    </div>
  );
}

/** A pressable plate that links. */
export function PlateLink({
  to,
  children,
  small,
  primary,
}: {
  to: string;
  children: ReactNode;
  small?: boolean;
  primary?: boolean;
}) {
  return (
    <Link
      className="px-plate px-cut"
      to={to}
      data-small={small ? 'true' : undefined}
      data-primary={primary ? 'true' : undefined}
    >
      {children}
    </Link>
  );
}

/** A plate-less text link. */
export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="px-link" to={to}>
      {children}
    </Link>
  );
}

/** A block meter: ten cells of `█` and `░`, a budget mark, then the words. */
export function BlockMeter({
  label,
  text,
  percent,
  budget,
  over,
}: {
  label: string;
  text: string;
  percent: number | null;
  /** The budget in percent: a `▏` mark at its cell. */
  budget?: number | undefined;
  over?: boolean | undefined;
}) {
  const filled = percent === null ? 0 : Math.round(percent / 10);
  const mark = budget === undefined ? -1 : Math.min(9, Math.round(budget / 10));
  return (
    <div className="px-meter" data-over={over ? 'true' : undefined}>
      <span className="px-meter__label">{label}</span>
      <span className="px-meter__cells" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} data-mark={i === mark ? 'true' : undefined}>
            {i < filled ? '█' : '░'}
          </i>
        ))}
      </span>
      <span className="px-meter__text">
        {over ? <span aria-hidden="true">✗ </span> : null}
        {text}
      </span>
    </div>
  );
}

/** A state: the pose, a text glyph and the word, in that order. The word is always shown; colour is the fourth. */
export function StateCell({
  look,
  word,
  chip = false,
  tint = false,
  size = 2,
}: {
  look: Look;
  word: ReactNode;
  chip?: boolean;
  tint?: boolean;
  size?: 2 | 3 | 4;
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

/** A score tile: the label, the value in the 5 by 7 face, the unit, the note and the link under it. */
export function ScoreTile({
  label,
  value,
  unit,
  note,
  role,
  link,
}: {
  label: string;
  value: string;
  unit?: string | undefined;
  note?: string | undefined;
  role: Role;
  link: { label: string; to: string };
}) {
  return (
    <div className="px-tile px-cut" data-role={role}>
      <span className="px-tile__label">{label}</span>
      <span className="px-tile__value">
        <PixelText text={value} scale={4} />
        {unit ? <span className="px-tile__unit">{unit}</span> : null}
      </span>
      {note ? <span className="px-tile__note">{note}</span> : null}
      <Link className="px-link px-tile__link" to={link.to}>
        {link.label}
      </Link>
    </div>
  );
}

export { Bot, PixelText, Sprite };
