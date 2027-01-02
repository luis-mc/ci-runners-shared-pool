// LOOK281 (D521): the ONE board of Runs and Jobs: three columns (Waiting, Running, Done), one card per job or run. A card
// is a link to its page: the state icon and name, then up to two short lines. A failed card is red. Pages pass data only.
import { Link } from 'react-router-dom';
import {
  Status,
  Tag,
  type StatusKind,
} from '../../../../../../../packages/ui/src/components/Status';

export interface BoardCardData {
  id: string;
  to: string;
  title: string;
  status: StatusKind;
  word: string;
  lines: readonly string[];
  /** CRSP957: where it runs. */
  tag?: string | undefined;
}

export interface BoardColumnData {
  id: string;
  title: string;
  /** The count in the heading (all that match, even when fewer cards are drawn). */
  count: number;
  cards: readonly BoardCardData[];
  emptyText: string;
}

export function StateBoard({
  label,
  columns,
}: {
  label: string;
  columns: readonly BoardColumnData[];
}) {
  return (
    <div className="ds-state-board" role="group" aria-label={label} data-layout-group>
      {columns.map((c) => (
        <section key={c.id} className="ds-state-board__column" aria-label={c.title}>
          <h3 className="ds-state-board__head">
            {c.title} <b className="ds-chip__count">{c.count}</b>
          </h3>
          {c.cards.length === 0 ? (
            <p className="ds-state-board__empty">{c.emptyText}</p>
          ) : (
            <ul className="ds-state-board__cards">
              {c.cards.map((k) => (
                <li key={k.id} className="ds-state-board__card" data-status={k.status}>
                  <Link
                    className="ds-link ds-state-board__link"
                    to={k.to}
                    title={k.title}
                  >
                    <Status kind={k.status} word={k.word} iconOnly /> {k.title}
                  </Link>
                  {k.tag ? <Tag>{k.tag}</Tag> : null}
                  {k.lines.map((l, i) => (
                    <span key={i} className="ds-state-board__line">
                      {l}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
