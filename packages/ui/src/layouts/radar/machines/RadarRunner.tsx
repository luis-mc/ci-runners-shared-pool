// The Radar arrangement of a runner page (CRSP508, D162: ported from the approved prototype, not redesigned): the way
// back, then the board of the jobs this machine holds, a lane for each runner (wave 4, as the prototype's machine board),
// under the console's own health, stats and timeline sections, folded (AC wave 5: board first, full width).
import { useMemo } from 'react';
import { Page, PageHeader } from '../../../components/layout';
import { Disclosure } from '../../../components/Rows';
import type { RunnerTemplateProps } from '../../registry';
import { Board } from '../Board';
import { buildOrbit, type OrbitModel } from '../orbitData';
import { WORDS as MACHINES_WORDS } from './machinesWords';

/** The pool cut down to the jobs of one machine and the repositories those jobs belong to. */
export function machineJobs(model: OrbitModel, rawId: string): OrbitModel {
  const jobs = model.jobs.filter((j) => j.machineId === `machine:${rawId}`);
  const done = (model.done ?? []).filter((j) => j.machineId === `machine:${rawId}`);
  const repos = new Set([...jobs, ...done].map((j) => j.repoId));
  return { ...model, jobs, done, repos: model.repos.filter((r) => repos.has(r.id)) };
}

/** The jobs of one machine in a lane for each runner, as the prototype's machine board draws them, then the jobs that
 * are not on a runner yet. */
export function runnerLanes(model: OrbitModel, unassigned: string): OrbitModel {
  const names = [
    ...new Set(
      [...model.jobs, ...(model.done ?? [])]
        .map((j) => j.runnerName)
        .filter((n): n is string => !!n),
    ),
  ].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  const laneOf = (name: string | undefined) => (name ? `runner:${name}` : 'runner:');
  const jobs = model.jobs.map((j) => ({ ...j, repoId: laneOf(j.runnerName) }));
  const done = (model.done ?? []).map((j) => ({ ...j, repoId: laneOf(j.runnerName) }));
  const lane = (id: string, name: string) => ({
    id,
    name,
    waiting: jobs.filter((j) => j.repoId === id && !j.running).map((j) => j.id),
    running: jobs.filter((j) => j.repoId === id && j.running).length,
    finished: 0,
  });
  const repos = names.map((n) => lane(laneOf(n), n));
  if ([...jobs, ...done].some((j) => !j.runnerName))
    repos.push(lane('runner:', unassigned));
  return { ...model, jobs, done, repos };
}

/** The jobs of one runner: the lane of the runner that holds the most jobs (ties by name), as the prototype's first
 * board draws its runner. */
export function busiestRunner(lanes: OrbitModel): OrbitModel | undefined {
  const named = lanes.repos.filter((r) => r.id !== 'runner:');
  const count = (id: string) =>
    [...lanes.jobs, ...(lanes.done ?? [])].filter((j) => j.repoId === id).length;
  const best = [...named].sort((a, b) => count(b.id) - count(a.id))[0];
  if (!best) return undefined;
  const jobs = lanes.jobs.filter((j) => j.repoId === best.id);
  const done = (lanes.done ?? []).filter((j) => j.repoId === best.id);
  return { ...lanes, jobs, done, repos: [best] };
}

export function RadarRunner({ data, slots }: RunnerTemplateProps) {
  const lanes = useMemo(
    () =>
      data?.pool
        ? runnerLanes(
            machineJobs(buildOrbit(data.pool), data.machineId),
            MACHINES_WORDS.notOnRunner,
          )
        : undefined,
    [data],
  );
  const one = useMemo(() => (lanes ? busiestRunner(lanes) : undefined), [lanes]);
  return (
    <Page>
      {slots.crumbs}
      <PageHeader title={MACHINES_WORDS.runner.title} lead={MACHINES_WORDS.runner.lead} />
      {one ? (
        <div className="rdr-ws rdr-runner-board">
          <Board model={one} cards />
        </div>
      ) : null}
      {lanes ? (
        <div className="rdr-ws rdr-runner-board">
          <Board model={lanes} cards />
        </div>
      ) : null}
      <Disclosure summary={MACHINES_WORDS.runner.health}>{slots.content}</Disclosure>
    </Page>
  );
}
