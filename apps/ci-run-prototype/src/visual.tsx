// LOOK120: Pool > <visual>: the layout's own picture of the pool, fed by the simulated clock, one click from Now and
// never on it. The page head says what it shows; the visual comes from `visuals/<layout>.tsx`.
import { useMemo } from 'react';
import { Page, PageHeader } from '@crsp/ui';
import { Freshness } from './parts';
import { jobPath, machinePath, overviewOf, poolAt, runPath } from './pool';
import { useSim } from './sim';
import type { LayoutVisual } from './visuals';

export function VisualScreen({ visual }: { visual: LayoutVisual }) {
  const { t } = useSim();
  const pool = useMemo(() => poolAt(t), [t]);
  const data = useMemo(() => overviewOf(pool), [pool]);
  const V = visual.Component;
  return (
    <Page>
      <PageHeader title={visual.name} lead={visual.lead} />
      <Freshness at={pool.clock} by="runner" />
      <V
        pool={pool}
        data={data}
        jobPath={jobPath}
        runPath={runPath}
        machinePath={machinePath}
      />
    </Page>
  );
}
