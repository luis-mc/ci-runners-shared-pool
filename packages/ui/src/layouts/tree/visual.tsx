// LOOK120: Tree's visual: the two outlines of the shared `PoolTree` (the work that waits and the pool that runs it),
// opened on its Tree view, from the console's pool-map model (`layouts/bulletin/pool/mapModel`, the one Bulletin and
// Gate Board read). A picked job or machine gets one Open action to its screen.
import { useMemo, useState } from 'react';
import { LinkButton } from '../../components/Button';
import { LiveProvider } from '../../components/Live';
import {
  POOL_TREE_WORDS,
  PoolTree,
  type PoolView,
} from '../../components/PoolTree/PoolTree';
import { poolMap, poolTreeData } from '../bulletin/pool/mapModel';
import { MAP_WORDS as W } from '../bulletin/pool/mapWords';
import type { VisualProps } from '../visuals';

export function Visual({ data, jobPath, machinePath }: VisualProps) {
  const [view, setView] = useState<PoolView>('tree');
  const [sel, setSel] = useState<string | null>(null);
  const { data: tree, gates } = useMemo(
    () =>
      poolTreeData(poolMap(data), {
        reason: (w) => W.reasons[w] ?? w,
        slot: W.slot,
        free: W.free,
        kind: (k) => W.kind[k] ?? k,
        machines: W.machines,
        os: (o) => W.os[o] ?? o,
      }),
    [data],
  );
  return (
    <LiveProvider>
      <PoolTree
        data={tree}
        words={{ ...POOL_TREE_WORDS, title: W.title, work: W.demand, pool: W.supply }}
        gates={gates}
        view={view}
        onViewChange={setView}
        selected={sel}
        onSelect={setSel}
        action={(n) =>
          n.id.startsWith('j:') ? (
            <LinkButton to={jobPath(Number(n.id.slice(2)))}>Open {n.label}</LinkButton>
          ) : n.id.startsWith('m:') ? (
            <LinkButton to={machinePath(n.id.slice(2))}>Open {n.label}</LinkButton>
          ) : null
        }
      />
    </LiveProvider>
  );
}
