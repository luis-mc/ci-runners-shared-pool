// LOOK120: the layout's own picture of the pool, fed by the simulated clock. LOOK198 (D303): it is a view of Runs and Jobs
// (View: List, Timeline, <the layout's visual>), the same data as the lists, no longer a page of its own.
import { useMemo } from 'react';
import { Freshness } from './parts';
import { jobPath, machinePath, overviewOf, poolAt, runPath } from './pool';
import { useSim } from './sim';
import type { LayoutVisual } from './visuals';

export function VisualBody({ visual }: { visual: LayoutVisual }) {
  const { t } = useSim();
  const pool = useMemo(() => poolAt(t), [t]);
  const data = useMemo(() => overviewOf(pool), [pool]);
  const V = visual.Component;
  return (
    <>
      <p className="p-fold-line">{visual.lead}</p>
      <Freshness at={pool.clock} by="runner" />
      <V
        pool={pool}
        data={data}
        jobPath={jobPath}
        runPath={runPath}
        machinePath={machinePath}
      />
    </>
  );
}
