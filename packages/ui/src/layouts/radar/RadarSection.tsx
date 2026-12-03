// A section of a Radar page as the review prototype draws it (CRSP508 wave 3, D162): a tonal surface with a hairline
// on top, the title after a short accent bar, an optional count box and `❯ crsp ...` command, then the helper line.
import { useId, type ReactNode } from 'react';

export function RadarSection({
  title,
  count,
  cli,
  hint,
  aside,
  className,
  children,
}: {
  title: string;
  count?: number | undefined;
  cli?: string | undefined;
  hint?: string | undefined;
  aside?: ReactNode;
  className?: string | undefined;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      className={className ? `rdr-sec ${className}` : 'rdr-sec'}
      aria-labelledby={`${id}-h`}
    >
      <header className="rdr-sec__head">
        <h2 id={`${id}-h`}>
          {title}
          {count !== undefined ? <span className="rdr-count">{count}</span> : null}
        </h2>
        {cli ? (
          <code className="rdr-cli">
            <span aria-hidden="true">❯ </span>
            {cli}
          </code>
        ) : null}
        {aside}
      </header>
      {hint ? <p className="rdr-hint">{hint}</p> : null}
      {children}
    </section>
  );
}
