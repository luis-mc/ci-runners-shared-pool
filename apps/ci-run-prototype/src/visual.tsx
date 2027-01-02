// LOOK120: the layout's own picture of the pool, fed by the simulated clock. LOOK198 (D303): it is a view of Runs and Jobs
// (View: List, Timeline, <the layout's visual>), the same data as the lists, no longer a page of its own.
import { useMemo } from 'react';
import { jobPath, machinePath, overviewOf, poolAt, runPath } from './pool';
import { useSim } from './sim';
import type { LayoutVisual } from './visuals/types';

export function VisualBody({
  visual,
  view,
}: {
  visual: LayoutVisual;
  view?: string | undefined;
}) {
  const { t } = useSim();
  const pool = useMemo(() => poolAt(t), [t]);
  const data = useMemo(() => overviewOf(pool), [pool]);
  const V = visual.Component;
  return (
    <>
      <V
        pool={pool}
        data={data}
        jobPath={jobPath}
        runPath={runPath}
        machinePath={machinePath}
        view={view}
      />
    </>
  );
}
