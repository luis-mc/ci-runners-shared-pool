// CRSP536: the Bulletin pool map, drawn by the shared PoolTree part (component 98): the gates with the number of jobs
// stopped at each, the two trees with a wire from each running job to its slot and the gate chip of each waiting job,
// the Map / Tree / Table switch, Pause (the shared live mark) and the Details pane for a picked node. The model and the
// words are this layout's; the arrangement of rows, wires, switch and pane is the shared part's.
import { useState } from 'react';
import { LiveProvider } from '../../../components/Live';
import {
  POOL_TREE_WORDS,
  PoolTree,
  type PoolTreeWords,
  type PoolView,
} from '../../../components/PoolTree';
import type { OverviewScreenData } from '../../registry';
import { poolMap, poolTreeData } from './mapModel';
import { MAP_WORDS as W } from './mapWords';

const TREE_WORDS: PoolTreeWords = {
  ...POOL_TREE_WORDS,
  title: W.title,
  work: W.demand,
  pool: W.supply,
};

export function BulletinPoolMap({
  data,
  fixedMap = false,
}: {
  data: OverviewScreenData;
  /** The page picked the Map (Runs > Pool map, owner D507): the Map / Tree / Table switch is not drawn. */
  fixedMap?: boolean | undefined;
}) {
  const [view, setView] = useState<PoolView>('map');
  const map = poolMap(data);
  const { data: tree, gates } = poolTreeData(map, {
    reason: (w) => W.reasons[w] ?? w,
    slot: W.slot,
    free: W.free,
    kind: (k) => W.kind[k] ?? k,
    machines: W.machines,
    os: (o) => W.os[o] ?? o,
  });
  return (
    <div className="bulletin-map">
      <ol className="bulletin-map__gates" aria-label={W.gatesLabel}>
        {map.gates.map((g) => (
          <li key={g.key} data-zero={g.count === 0}>
            <span className="bulletin-map__no" aria-hidden="true">
              {g.n}
            </span>{' '}
            {W.gates[g.key].name} <strong>{g.count}</strong>
          </li>
        ))}
      </ol>
      <div className="bulletin-map__body">
        <LiveProvider>
          <PoolTree
            data={tree}
            words={TREE_WORDS}
            wires="all"
            gates={gates}
            view={fixedMap ? 'map' : view}
            {...(fixedMap ? {} : { onViewChange: setView })}
          />
        </LiveProvider>
        <ol className="bulletin-map__legend" aria-label={W.details}>
          {map.gates.map((g) => (
            <li key={g.key}>
              <span className="bulletin-map__no" aria-hidden="true">
                {g.n}
              </span>{' '}
              <strong>{W.gates[g.key].name}</strong> {W.gates[g.key].passes}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
