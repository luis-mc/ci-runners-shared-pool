// LOOK95: "The pool as a map" of the Gate Board Pool, drawn by the shared PoolTree part (the gates with the jobs
// stopped at each, wires from the running jobs to their slots, Map / Tree / Table, Details). The model and the words
// are the ones the Bulletin map reads (`bulletin/pool/mapModel`, `mapWords`): plain data and words, no look.
import { useState } from 'react';
import { LiveProvider } from '../../../components/Live';
import {
  POOL_TREE_WORDS,
  PoolTree,
  type PoolTreeWords,
  type PoolView,
} from '../../../components/PoolTree';
import type { OverviewScreenData } from '../../registry';
import { poolMap, poolTreeData } from '../../bulletin/pool/mapModel';
import { MAP_WORDS as W } from '../../bulletin/pool/mapWords';

const TREE_WORDS: PoolTreeWords = {
  ...POOL_TREE_WORDS,
  title: W.title,
  work: W.demand,
  pool: W.supply,
};

export function GatesPoolMap({ data }: { data: OverviewScreenData }) {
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
    <div className="gb-map">
      <LiveProvider>
        <PoolTree
          data={tree}
          words={TREE_WORDS}
          wires="all"
          gates={gates}
          view={view}
          onViewChange={setView}
        />
      </LiveProvider>
    </div>
  );
}
