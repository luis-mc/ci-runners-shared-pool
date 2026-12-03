// LOOK89: the small parts of the Classic Overview: a double-line box with its title set into the top line, a tag,
// a link drawn as a button, and a meter in shaded blocks.
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { OverviewMeter, OverviewTone } from '../../registry';
import { blocks, meterLevel } from './model';
import { GLYPH } from './words';

export type BoxTone = 'cyan' | 'yellow' | 'red' | 'green' | 'magenta' | 'grey';

export function Box({
  id,
  title,
  count,
  tone = 'cyan',
  cli,
  wide,
  children,
}: {
  id: string;
  title: string;
  count?: number | undefined;
  tone?: BoxTone;
  cli?: string | undefined;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="clv-box" data-tone={tone} data-wide={wide} aria-labelledby={id}>
      <h2 id={id}>
        <span aria-hidden="true">╡ </span>
        {title}
        {count === undefined ? null : <span className="clv-count"> {count}</span>}
        <span aria-hidden="true"> ╞</span>
      </h2>
      {cli ? (
        <p className="clv-cli">
          <span aria-hidden="true">❯</span> <code>{cli}</code>
        </p>
      ) : null}
      {children}
    </section>
  );
}

export function Tag({ tone, children }: { tone: OverviewTone; children: ReactNode }) {
  return (
    <span className="clv-tag" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

/** A link drawn as a button: `quiet` (a thin rule), `primary` (lit), `hot` (the one action of a line). */
export function LinkButton({
  to,
  kind = 'quiet',
  arrow = true,
  children,
}: {
  to: string;
  kind?: 'quiet' | 'primary' | 'hot';
  /** The ► after the word; a Doctor fix has none, as in the prototype. */
  arrow?: boolean;
  children: ReactNode;
}) {
  return (
    <Link className={`clv-btn clv-btn--${kind}`} to={to}>
      {children}
      {arrow ? <span aria-hidden="true"> ►</span> : null}
    </Link>
  );
}

export function Meter16({
  label,
  m,
  over,
}: {
  label: string;
  m: OverviewMeter;
  over?: string | undefined;
}) {
  return (
    <div
      className="clv-meter"
      data-level={meterLevel(m.percent)}
      role="group"
      aria-label={label}
    >
      <span className="clv-meter__label">{label}</span>
      <span className="clv-meter__blocks" aria-hidden="true">
        {blocks(m.percent, 10)}
      </span>
      <span className="clv-meter__text">
        {m.text}
        {over ? (
          <>
            {' '}
            <Tag tone="problem">{over}</Tag>
          </>
        ) : null}
      </span>
    </div>
  );
}
