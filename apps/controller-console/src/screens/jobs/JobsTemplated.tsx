// Pool > Jobs as a layout's own arrangement draws it (CRSP508): the list and the export are the console's own parts;
// the live pool is read here, so the layout can draw the seven gates over the list. Mounted only when the layout has
// an arrangement for the route, so every other layout reads nothing extra.
import type { JobsTemplateProps } from '@crsp/ui';
import type { ComponentType, ReactNode } from 'react';
import { useMachines } from '../../api/machines';
import { useLiveState } from '../../live/LiveProvider';
import { overviewData } from '../overview/Overview';

export function JobsTemplated({
  Template,
  list,
  actions,
  page,
}: {
  Template: ComponentType<JobsTemplateProps>;
  list: ReactNode;
  actions: ReactNode;
  page: ReactNode;
}) {
  const live = useLiveState();
  const machines = useMachines();
  return (
    <Template
      title="Jobs"
      lead="Waiting jobs first, then running, then the latest finished."
      data={{ overview: overviewData(live.overview, machines.result, live.lastEventAt) }}
      slots={{ list, actions }}
    >
      {page}
    </Template>
  );
}
