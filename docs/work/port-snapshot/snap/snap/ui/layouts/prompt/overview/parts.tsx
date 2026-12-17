// LOOK101: the small parts the Prompt pages share (Overview and Pool): a tag, a link, a block that reads as the output of
// a command, and the count tiles.
import { useId, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { OverviewTone } from '../../registry';
import { GLYPH, PROMPT_OVERVIEW_WORDS as P } from './words';

export function Tag({
  tone,
  children,
}: {
  tone: OverviewTone | 'money';
  children: ReactNode;
}) {
  return (
    <span className="pov-tag" data-tone={tone}>
      <span aria-hidden="true">{GLYPH[tone]}</span> {children}
    </span>
  );
}

export function Lnk({
  to,
  primary,
  arrow = true,
  dim,
  children,
}: {
  to: string;
  primary?: boolean;
  arrow?: boolean;
  dim?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      className={
        primary ? 'pov-btn pov-btn--primary' : dim ? 'pov-link pov-link--dim' : 'pov-link'
      }
      to={to}
    >
      {primary || !arrow ? null : <span aria-hidden="true">↳ </span>}
      {children}
    </Link>
  );
}

/** One block: the command that made it (dim), its title with the exit status, then the output. */
export function Out({
  title,
  count,
  cli,
  bad = false,
  tone,
  className = '',
  children,
}: {
  title: string;
  count?: number | null;
  cli?: string | null;
  bad?: boolean;
  tone?: OverviewTone;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      className={`pov-out ${className}`}
      aria-labelledby={id}
      data-bad={bad ? 'true' : 'false'}
      data-tone={tone}
    >
      <div className="pov-out__head">
        {cli ? (
          <p className="pov-echo">
            <span aria-hidden="true">❯</span> <code>{cli}</code>
          </p>
        ) : null}
        <h2 id={id}>
          <span className="pov-exit" data-bad={bad ? 'true' : 'false'} aria-hidden="true">
            {bad ? P.exitBad : P.exitOk}
          </span>
          <span>{title}</span>
          {count === undefined || count === null ? null : (
            <span className="pov-count">{count}</span>
          )}
        </h2>
      </div>
      <div className="pov-out__body">{children}</div>
    </section>
  );
}

export interface TileSpec {
  id: string;
  tone: OverviewTone | 'money';
  label: string;
  value: string;
  unit?: string;
  note?: string;
  link: { label: string; to: string };
}

export function Tiles({ tiles, big }: { tiles: readonly TileSpec[]; big?: boolean }) {
  return (
    <dl className="pov-tiles" data-big={big ? 'true' : 'false'}>
      {tiles.map((t) => (
        <div key={t.id} className="pov-tile" data-tone={t.tone}>
          <dt>
            <span aria-hidden="true">{GLYPH[t.tone]}</span> {t.label}
          </dt>
          <dd className="pov-tile__v">
            <strong>{t.value}</strong>
            {t.unit ? <span>{t.unit}</span> : null}
          </dd>
          {t.note ? <dd className="pov-tile__n">{t.note}</dd> : null}
          <dd className="pov-tile__l">
            <Lnk to={t.link.to}>{t.link.label}</Lnk>
          </dd>
        </div>
      ))}
    </dl>
  );
}
