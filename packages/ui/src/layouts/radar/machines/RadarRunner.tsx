// The Radar arrangement of a runner page (CRSP508, D162: ported from the approved prototype, not redesigned): the way
// back, then the board of the jobs this machine holds beside the console's own health, stats and timeline sections.
import { useMemo } from 'react';
import { Page } from '../../../components/layout';
import type { RunnerTemplateProps } from '../../registry';
import { Board } from '../Board';
import { buildOrbit, type OrbitModel } from '../orbitData';

/** The pool cut down to the jobs of one machine and the repositories those jobs belong to. */
export function machineJobs(model: OrbitModel, rawId: string): OrbitModel {
  const jobs = model.jobs.filter((j) => j.machineId === `machine:${rawId}`);
  const repos = new Set(jobs.map((j) => j.repoId));
  return { ...model, jobs, repos: model.repos.filter((r) => repos.has(r.id)) };
}

export function RadarRunner({ data, slots }: RunnerTemplateProps) {
  const model = useMemo(
    () => (data?.pool ? machineJobs(buildOrbit(data.pool), data.machineId) : undefined),
    [data],
  );
  return (
    <Page>
      {slots.crumbs}
      <div className="rdr-split rdr-split--runner">
        <div className="rdr-split__main">{slots.content}</div>
        {model ? (
          <div className="rdr-ws rdr-runner-board">
            <Board model={model} />
          </div>
        ) : null}
      </div>
    </Page>
  );
}
