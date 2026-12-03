// CRSP552: the jobs of one machine in their steps, a lane per runner: what a layout's Runner body draws as boards.
// Each job is a card with its name and one line saying where it is. Read from the same job list as the Overview board.
import {
  formatDuration,
  type OverviewChip,
  type OverviewLane,
  type OverviewStep,
  type RunnerScreenData,
} from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../api/api';
import { useLoad } from '../../api/hooks';
import { useVersion } from '../../live/LiveProvider';
import { stepOfWaiting } from '../overview/overviewView';

type Job = Schemas['Job'];

/** The one line under a job's name: why it waits, how long it has run, or how it ended. */
export function updateLine(j: Job, step: OverviewStep): string {
  if (step === 'finished') {
    const how =
      j.result === 'success'
        ? 'succeeded'
        : j.result === 'cancelled'
          ? 'cancelled'
          : j.result === 'timed_out'
            ? 'timed out'
            : 'failed';
    return j.run_seconds === undefined
      ? how
      : `${how} after ${formatDuration(j.run_seconds)}`;
  }
  if (step === 'running' || step === 'starting')
    return j.run_seconds === undefined
      ? 'starting'
      : `running ${formatDuration(j.run_seconds)}`;
  return j.wait_text ?? j.job_name;
}

const NO_RUNNER = 'Not on a runner yet';

/** The lanes of the jobs of one machine, one per runner (the runner of the page first), and the page's own lane. */
export function runnerLanes(
  jobs: readonly Job[],
  machineId: string,
  runnerId?: string,
): NonNullable<RunnerScreenData['boards']> {
  const mine = jobs.filter((j) => j.machine_id === machineId);
  const names: string[] = [];
  for (const j of mine)
    if (j.runner_name && !names.includes(j.runner_name)) names.push(j.runner_name);
  names.sort();
  const lane = (name: string, list: readonly Job[]): OverviewLane => {
    const chips: OverviewChip[] = [];
    for (const j of list) {
      if (j.state === 'done') {
        chips.push({
          id: j.id,
          name: j.job_name,
          step: 'finished',
          tone:
            j.result === 'success' ? 'ok' : j.result === 'cancelled' ? 'off' : 'problem',
          title: j.job_name,
          to: `/pool/jobs/${j.id}`,
          update: updateLine(j, 'finished'),
        });
        continue;
      }
      const step: OverviewStep =
        j.state === 'running'
          ? j.started_at
            ? 'running'
            : 'starting'
          : stepOfWaiting(j);
      chips.push({
        id: j.id,
        name: j.job_name,
        step,
        tone:
          j.wait_reason === 'no_runner_with_labels'
            ? 'problem'
            : step === 'running' || step === 'starting'
              ? 'info'
              : 'warn',
        title: j.job_name,
        to: `/pool/jobs/${j.id}`,
        update: updateLine(j, step),
      });
    }
    return { name, chips, finished: 0, to: undefined };
  };
  const lanes = names.map((n) =>
    lane(
      n,
      mine.filter((j) => j.runner_name === n),
    ),
  );
  const loose = mine.filter((j) => !j.runner_name);
  if (loose.length > 0) lanes.push(lane(NO_RUNNER, loose));
  const own =
    lanes.find((l) => l.name === runnerId) ??
    lanes.find((l) => l.chips.some((c) => c.step === 'running')) ??
    lanes[0];
  return { runner: own, machine: lanes };
}

/** The boards of a machine, from its jobs (the live ones and the finished ones); undefined while they load. */
export function useRunnerBoards(machineId: string): RunnerScreenData['boards'] {
  const client = useClient();
  const version = useVersion('jobs');
  const { result } = useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/jobs', {
          params: { query: { machine_id: machineId, limit: 200 } },
        }),
      ),
    [client, machineId],
    [version],
  );
  if (result.state !== 'ready') return undefined;
  return runnerLanes(result.data.items, machineId);
}
