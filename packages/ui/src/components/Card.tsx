// Component 8: card (a pane: the title is cut into the top border), card grid and facts list (UX-10, UX-51).
import type { ReactNode } from 'react';
import { Pane } from './Pane';

/** `columns={4}` is the Help grid: 4 columns on a wide screen, 2 on a tablet, 1 on a phone (LOOK48).
 * `columns={2}` and `columns={3}` are equal columns and `columns="split"` a wide main pane with a narrower one beside it (3 to 2), all one column under 1100 px (LOOK199). `columns={1}` is one card per row, the full width of the page: a card whose title is a long name (CRSP405). */
export function CardGrid({
  children,
  columns,
}: {
  children: ReactNode;
  columns?: 1 | 2 | 3 | 4 | 'split' | undefined;
}) {
  return (
    <div className="ds-card-grid" data-columns={columns} data-layout-group>
      {children}
    </div>
  );
}

/** A pane inside a card grid: its title is a level-3 heading and may open a screen. */
export function Card({
  title,
  count,
  to,
  children,
  footer,
  id,
  machine,
}: {
  title: string;
  count?: number | undefined;
  to?: string | undefined;
  /** The title is a machine name (bold and coloured in the Terminal theme). */
  machine?: boolean | undefined;
  children: ReactNode;
  footer?: ReactNode | undefined;
  id?: string | undefined;
}) {
  return (
    <Pane
      title={title}
      count={count}
      to={to}
      level={3}
      footer={footer}
      id={id}
      machine={machine}
    >
      {children}
    </Pane>
  );
}

export function Facts({
  items,
}: {
  /** `help` is a term help (component 66, UX-93) that takes the place of the plain name. */
  items: readonly { name: string; value: ReactNode; help?: ReactNode }[];
}) {
  return (
    <dl className="ds-facts">
      {items.map((f) => (
        <div className="ds-facts__row" key={f.name}>
          <dt>{f.help ?? f.name}</dt>
          <dd>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
