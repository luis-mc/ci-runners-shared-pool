// The Radar arrangement of Pool (CRSP508, D162: ported from the approved review prototype, not redesigned). The page
// head, one row of count tiles and, on the Overview tab, the pool as a map, a tree or a table with the seven
// gates under it (the same workspace as the Overview); then the open tab (queue plan, running jobs and routing
// labels as sections with a bar before the title). The numbers come from the console's own parts, drawn by the
// console as slots; the map reads the same live data through the orbit model.
import { useMemo } from 'react';
import { Page, PageHeader } from '../../../components/layout';
import type { PoolTemplateProps } from '../../registry';
import { buildOrbit } from '../orbitData';
import { WORDS } from '../overviewWords';
import { Workspace } from '../Workspace';

export function RadarPool({ title, lead, data, slots }: PoolTemplateProps) {
  const overview = data?.overview;
  const model = useMemo(() => (overview ? buildOrbit(overview) : undefined), [overview]);
  return (
    <Page>
      <PageHeader title={title} lead={lead} />
      {slots.tiles ? (
        <div className="rdr-readout rdr-readout--wide">{slots.tiles}</div>
      ) : null}
      {data?.tab === 'overview' && model ? (
        <Workspace
          model={model}
          product="crsp"
          centre={`${model.machines.length} ${WORDS.facts.machines.toLowerCase()}`}
        />
      ) : null}
      <div className="rdr-sections">{slots.outlet}</div>
    </Page>
  );
}
