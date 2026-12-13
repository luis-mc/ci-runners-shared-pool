// LOOK177: "Running here" and "Waiting for this machine": the jobs of this machine as the shared job rows.
import { runPath } from '../../crsp/common/paths';
import { JobList, Pane, Text, formatDuration, type JobRowData } from '@crsp/ui';
import { unwrap, useClient, type Schemas } from '../../../api/api';
import { useLoad } from '../../../api/hooks';
import { useRefreshTick } from '../../../api/machines';
import { waitWords } from '../../jobs/words';

type Job = Schemas['Job'];

export function jobRow(j: Job): JobRowData {
  const running = j.state === 'running';
  return {
    state: running ? 'running' : 'waiting',
    name: j.job_name,
    to: runPath(j.run_id, j.id),
    inRun: `#${j.run_id}`,
    line: running
      ? `${j.repository}${j.step_current ? `, ${j.step_current.name}` : ''}`
      : waitWords(j),
    where: j.runner_name ?? undefined,
    time:
      running && j.run_seconds !== undefined
        ? `running ${formatDuration(j.run_seconds)}`
        : undefined,
  };
}

function useMachineJobs(machineId: string, state: 'running' | 'queued') {
  const client = useClient();
  const tick = useRefreshTick();
  return useLoad(
    () =>
      unwrap(
        client.GET('/api/v1/jobs', {
          params: { query: { machine_id: machineId, state } },
        }),
      ),
    [client, machineId, state, tick],
  );
}

export function RunningHere({
  m,
  idle,
}: {
  m: Schemas['Machine'];
  /** Runners with no job. */
  idle: number;
}) {
  const jobs = useMachineJobs(m.id, 'running');
  const items = jobs.result.state === 'ready' ? jobs.result.data.items : [];
  return (
    <Pane title="Running here" count={items.length}>
      {items.length ? (
        <JobList jobs={items.map(jobRow)} />
      ) : (
        <Text tone="muted">
          {m.online ? 'Nothing runs here now.' : 'The machine is offline.'}
        </Text>
      )}
      {m.online ? (
        <Text tone="muted">
          {idle} idle {idle === 1 ? 'runner' : 'runners'}.
        </Text>
      ) : null}
    </Pane>
  );
}

export function WaitingForMachine({ m }: { m: Schemas['Machine'] }) {
  const jobs = useMachineJobs(m.id, 'queued');
  const items = jobs.result.state === 'ready' ? jobs.result.data.items : [];
  if (items.length === 0) return null;
  return (
    <Pane title="Waiting for this machine" count={items.length}>
      <JobList jobs={items.map(jobRow)} />
    </Pane>
  );
}
