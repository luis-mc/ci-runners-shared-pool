// The Radar arrangement of Pool (CRSP508, D162: ported from the approved review prototype, not redesigned). The page
// head, one row of count tiles and, on the Overview tab, one switch between the radar (the workspace of the Overview) and
// the Supply and Demand trees (the shared `PoolTree`, drawn from the live pool); then the open tab (queue plan, running
// jobs and routing labels as sections with a bar before the title). The numbers come from the console's own parts,
// drawn by the console as slots; the map reads the same live data through the orbit model.
import { useMemo, useState } from 'react';
import { Segmented } from '../../../components/Controls';
import { Page, PageHeader } from '../../../components/layout';
import { PoolTree } from '../../../components/PoolTree';
import type { PoolTemplateProps } from '../../registry';
import { buildOrbit } from '../orbitData';
import { poolTreeData } from '../poolTreeData';
import { WORDS } from '../overviewWords';
import { Workspace } from '../Workspace';

type PoolView = 'radar' | 'tree';

const first = (s: string): string => s.split(':')[0] ?? s;

export function RadarPool({ title, lead, data, slots }: PoolTemplateProps) {
  const overview = data?.overview;
  const model = useMemo(() => (overview ? buildOrbit(overview) : undefined), [overview]);
  const tree = useMemo(() => (model ? poolTreeData(model) : undefined), [model]);
  const [view, setView] = useState<PoolView>('radar');
  return (
    <Page>
      <PageHeader title={title} lead={lead} />
      {slots.tiles ? (
        <div className="rdr-readout rdr-readout--wide">{slots.tiles}</div>
      ) : null}
      {data?.tab === 'overview' && model && tree ? (
        <>
          <Segmented<PoolView>
            label={WORDS.view.label}
            options={[
              {
                value: 'radar',
                label: (
                  <>
                    <span aria-hidden="true">◎</span> {WORDS.view.map}
                  </>
                ),
              },
              {
                value: 'tree',
                label: (
                  <>
                    <span aria-hidden="true">├</span> {first(WORDS.supply)} ·{' '}
                    {first(WORDS.demand)}
                  </>
                ),
              },
            ]}
            value={view}
            allLabel={null}
            onChange={(v) => {
              if (v !== '') setView(v);
            }}
          />
          {view === 'radar' ? (
            <Workspace
              model={model}
              product="crsp"
              centre={`${model.machines.length} ${WORDS.facts.machines.toLowerCase()}`}
            />
          ) : (
            <div className="rdr-board">
              <PoolTree data={tree} id="rdr-pooltree" />
            </div>
          )}
        </>
      ) : null}
      <div className="rdr-sections">{slots.outlet}</div>
    </Page>
  );
}
