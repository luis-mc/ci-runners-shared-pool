// The map view of Pool Map (layout-local): the pool node on top, a box-drawing rail under it and one node per machine
// on the rail. A glyph and a word carry the tone, never colour alone. No words of its own: the page passes them.
import type { ReactNode } from 'react';

export type PoolRailTone = 'done' | 'note' | 'needs' | 'problem' | 'quiet';

const GLYPH: Record<PoolRailTone, string> = {
  done: '●',
  note: '◆',
  needs: '▲',
  problem: '✕',
  quiet: '○',
};

export interface PoolRailNode {
  key: string;
  name: ReactNode;
  /** The state in words (the glyph is decoration). */
  state: string;
  tone: PoolRailTone;
  /** A line under the state: the slots, the load. */
  detail?: ReactNode | undefined;
}

export function PoolRail({
  label,
  pool,
  nodes,
}: {
  /** The accessible name of the map. */
  label: string;
  /** The pool node: its name and a line. */
  pool: ReactNode;
  nodes: readonly PoolRailNode[];
}) {
  return (
    <section className="pm-map" aria-label={label} data-pool-rail>
      <div className="pm-map__pool">{pool}</div>
      <span className="pm-map__stem" aria-hidden="true">
        ┬
      </span>
      <ul className="pm-map__nodes">
        {nodes.map((n) => (
          <li key={n.key} className="pm-node" data-tone={n.tone}>
            <span className="pm-node__conn" aria-hidden="true">
              ┬
            </span>
            <p className="pm-node__name">{n.name}</p>
            <p className="pm-node__state">
              <span aria-hidden="true">{GLYPH[n.tone]} </span>
              {n.state}
            </p>
            {n.detail ? <p className="pm-node__detail">{n.detail}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
