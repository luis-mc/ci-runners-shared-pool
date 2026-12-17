// Component 107: fact grid (CRSP518). The key-value pane of a thing's own page: each fact a small-caps label above
// its value with a thin accent bar at its left, two facts to a row, one on a narrow pane (container width, UX-16).
// Same item shape as component 8 Facts, so a screen moves over without changing a word, a link or a value.
import type { ReactNode } from 'react';

/** The value of a fact the system did not report: a mark, never a row of its own words (LOOK149). */
export const FACT_UNKNOWN = '*';

export function FactGrid({
  items,
  unknownOn,
  dense = false,
}: {
  /** The compact strip: as many facts to a row as fit (about 11rem each), tight gaps; the facts of a small section share one row. */
  dense?: boolean | undefined;
  /** `help` is a term help (component 66, UX-93) that takes the place of the plain name. */
  items: readonly { name: string; value: ReactNode; help?: ReactNode }[];
  /** The system that does not report some facts (`Windows`): a fact whose value is `*` is unknown there, and the
   * footnote `* Unknown on {system}: {system} does not report it to crsp.` follows the grid (LOOK149). */
  unknownOn?: string | undefined;
}) {
  const hasUnknown =
    unknownOn !== undefined && items.some((f) => f.value === FACT_UNKNOWN);
  return (
    <div className="ds-fact-grid__frame">
      <dl className="ds-fact-grid" data-dense={dense || undefined}>
        {items.map((f) => (
          <div className="ds-fact-grid__item" key={f.name}>
            <dt className="ds-fact-grid__label">{f.help ?? f.name}</dt>
            <dd className="ds-fact-grid__value">{f.value}</dd>
          </div>
        ))}
      </dl>
      {hasUnknown ? (
        <p className="ds-fact-grid__note">
          {FACT_UNKNOWN} Unknown on {unknownOn}: {unknownOn} does not report it to crsp.
        </p>
      ) : null}
    </div>
  );
}
