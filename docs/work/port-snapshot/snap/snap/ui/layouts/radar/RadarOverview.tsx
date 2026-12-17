// The Radar arrangement of the Overview (CRSP508, D162: ported from the approved review prototype, not redesigned).
// The page head, the notices, one row of tiles, the workspace (the pool as a map, a tree or a table, with the seven
// gates under it), "Where the jobs are", the three panels in one row, the machine cards and the jobs over time (both
// drawn here from the same data, as the prototype draws them; the console's chart while the timeline loads). The numbers
// come from the console's own parts, drawn by the console as slots; the map and the board read the same live data
// through the orbit model.
import { useMemo } from 'react';
import { Page, PageHeader } from '../../components/layout';
import type { OverviewTemplateProps } from '../registry';
import { Board } from './Board';
import { MachineCards } from './MachineCards';
import { RadarTimeline } from './Timeline';
import { buildOrbit } from './orbitData';
import { WORDS } from './overviewWords';
import { Workspace } from './Workspace';

export function RadarOverview({ title, lead, data, slots }: OverviewTemplateProps) {
  const model = useMemo(() => (data ? buildOrbit(data) : undefined), [data]);
  const centre = model
    ? `${model.machines.length} ${WORDS.facts.machines.toLowerCase()}`
    : '';
  return (
    <Page>
      <PageHeader title={title} lead={lead} />
      {slots.notices}
      {model && data ? (
        <>
          <div className="rdr-readout">
            {slots.tiles}
            {slots.savings}
          </div>
          {slots.alert}
          <Workspace
            model={model}
            product="crsp"
            centre={centre}
            savedMinutes={data.savedMinutes}
          />
          <Board model={model} />
          <div className="rdr-trio">
            {slots.bestNext}
            {slots.nextToStart}
            {slots.labels}
          </div>
          <MachineCards machines={data.machines} running={data.running} model={model} />
          {data.timeline ? <RadarTimeline timeline={data.timeline} /> : slots.timeline}
        </>
      ) : null}
    </Page>
  );
}
