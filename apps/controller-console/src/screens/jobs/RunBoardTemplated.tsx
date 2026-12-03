// The run as a board of its jobs, arranged by a layout that has its own run screen (LOOK96, Gate Board): the board is the
// console's own part; the pool is read here, so the layout can draw its machines beside the board. Mounted only when the
// layout has an arrangement for the route, so every other layout reads nothing extra.
import type { RunScreenData, RunTemplateProps } from '@crsp/ui';
import type { ComponentType } from 'react';
import type { Schemas } from '../../api/api';
import { useMachines } from '../../api/machines';
import { useLiveState } from '../../live/LiveProvider';
import { overviewData } from '../overview/Overview';
import { RunBoard } from './RunBoard';

export function RunBoardTemplated({
  Template,
  run,
  data,
}: {
  Template: ComponentType<RunTemplateProps>;
  run: Schemas['RunItem'];
  data: RunScreenData;
}) {
  const live = useLiveState();
  const machines = useMachines();
  const now = Date.now();
  const board = <RunBoard run={run} now={now} />;
  const overview = overviewData(live.overview, machines.result, live.lastEventAt);
  return (
    <Template
      title="Run"
      lead="Every job of one run, each in its step. Nothing to configure here."
      data={{ ...data, machines: overview?.machines }}
      slots={{ details: board }}
    >
      {board}
    </Template>
  );
}
