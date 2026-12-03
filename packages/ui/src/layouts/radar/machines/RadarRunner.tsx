// The Radar arrangement of a runner page (CRSP508, D162: ported from the approved prototype, not redesigned): the way
// back, then the board of the jobs this machine holds, a lane for each runner (wave 4, as the prototype's machine board),
// beside the console's own health, stats and timeline sections.
import { useMemo } from 'react';
import { Page } from '../../../components/layout';
import type { RunnerTemplateProps } from '../../registry';
import { Board } from '../Board';
import { buildOrbit, type OrbitModel } from '../orbitData';
import { WORDS as MACHINES_WORDS } from './machinesWords';

/** The pool cut down to the jobs of one machine and the repositories those jobs belong to. */
export function machineJobs(model: OrbitModel, rawId: string): OrbitModel {
  const jobs = model.jobs.filter((j) => j.machineId === `machine:${rawId}`);
  const repos = new Set(jobs.map((j) => j.repoId));
  return { ...model, jobs, repos: model.repos.filter((r) => repos.has(r.id)) };
}

/** The jobs of one machine in a lane for each runner, as the prototype's machine board draws them, then the jobs that
 * are not on a runner yet. */
export function runnerLanes(model: OrbitModel, unassigned: string): OrbitModel {
  const names = [
    ...new Set(model.jobs.map((j) => j.runnerName).filter((n): n is string => !!n)),
  ].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const laneOf = (name: string | undefined) => (name ? `runner:${name}` : 'runner:');
  const jobs = model.jobs.map((j) => ({ ...j, repoId: laneOf(j.runnerName) }));
  const lane = (id: string, name: string) => ({
    id,
    name,
    waiting: jobs.filter((j) => j.repoId === id && !j.running).map((j) => j.id),
    running: jobs.filter((j) => j.repoId === id && j.running).length,
    finished: 0,
  });
  const repos = names.map((n) => lane(laneOf(n), n));
  if (jobs.some((j) => !j.runnerName)) repos.push(lane('runner:', unassigned));
  return { ...model, jobs, repos };
}

export function RadarRunner({ data, slots }: RunnerTemplateProps) {
  const model = useMemo(
    () =>
      data?.pool
        ? runnerLanes(
            machineJobs(buildOrbit(data.pool), data.machineId),
            MACHINES_WORDS.notOnRunner,
          )
        : undefined,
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
